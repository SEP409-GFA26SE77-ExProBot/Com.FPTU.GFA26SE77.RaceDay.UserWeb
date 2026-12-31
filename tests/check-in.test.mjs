import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";

function load(file, dependencies = {}, globals = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    fileName: file,
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, jsx: ts.JsxEmit.ReactJSX },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    require(id) {
      if (id in dependencies) return dependencies[id];
      throw new Error(`Unexpected dependency: ${id}`);
    },
    ...globals,
  });
  return exports;
}

function offlineStore(row = {}) {
  const values = new Map();
  const localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const offline = load("src/lib/check-in-offline.ts", {}, { localStorage, window: {}, navigator: { onLine: false } });
  offline.cacheCheckInList("race", [{
    registrationId: "runner", bibNumber: "00123", fullName: "Nguyễn An", status: "confirmed", checkedIn: false, ...row,
  }]);
  return offline;
}

test("preview only reads and verification forwards the common check-in request", async () => {
  const calls = [];
  const api = load("src/api/check-in.ts", {
    "@/config/axios": { post: async (...args) => { calls.push(args); return { bibNumber: "00123", requiresTicketClaim: true }; } },
    "@/lib/error": { getApiErrorMessage: (error) => error.message },
  });
  const request = { eventId: "race", bib: "00123" };
  await api.previewCheckIn(request);
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "api/v1/event/check-in/preview");
  await api.checkInRegistration({ ...request, capturedAtUtc: "2026-12-26T01:50:00Z" });
  assert.equal(calls[1][0], "api/v1/event/check-in");
  assert.equal(calls[1][1].capturedAtUtc, "2026-12-26T01:50:00Z");
  assert.equal(calls[1][1].outsideWindowReason, undefined);
  assert.equal(calls[1][1].confirmPresence, undefined);
});

test("outside-window error retains its code and network failures remain identifiable", async () => {
  let failure = { message: "Ngoài giờ", response: { data: { code: "KIT_OUTSIDE_WINDOW" } } };
  const api = load("src/api/check-in.ts", {
    "@/config/axios": { post: async () => { throw failure; } },
    "@/lib/error": { getApiErrorMessage: (error) => error.message },
  });
  await assert.rejects(api.checkInRegistration({ eventId: "race", bib: "00123" }), (error) => error.code === "KIT_OUTSIDE_WINDOW");
  failure = { message: "Network Error", code: "ERR_NETWORK" };
  await assert.rejects(api.checkInRegistration({ eventId: "race", bib: "00123" }), (error) => error === failure);
});

test("offline preview writes nothing and verification queues exactly once", () => {
  const offline = offlineStore();
  const request = { eventId: "race", bib: "00123" };
  assert.equal(offline.previewOfflineCheckIn(request).checkedIn, false);
  assert.equal(offline.readQueue("race").length, 0);
  assert.equal(offline.offlineCheckIn(request).status, "pending_sync");
  assert.equal(offline.offlineCheckIn(request).alreadyCheckedIn, true);
  assert.equal(offline.readQueue("race").length, 1);
});

test("email tickets and unapproved registrations require server validation", () => {
  for (const row of [{ requiresTicketClaim: true }, { status: "pending_approval" }]) {
    const offline = offlineStore(row);
    assert.throws(() => offline.offlineCheckIn({ eventId: "race", bib: "00123" }));
    assert.equal(offline.readQueue("race").length, 0);
  }
});

test("a rejected replay stays visible without reporting a successful check-in", () => {
  const offline = offlineStore();
  offline.offlineCheckIn({ eventId: "race", bib: "00123" });
  const pending = offline.readQueue("race")[0];
  offline.markPendingFailed("race", pending.id, "Đăng ký đã hủy");
  const rows = offline.mergeListWithPending(offline.readCachedCheckInList("race"), "race");
  assert.equal(rows[0].checkedIn, false);
  assert.equal(rows[0].checkedInAtUtc, null);
  assert.equal(offline.readQueue("race")[0].error, "Đăng ký đã hủy");
  assert.throws(() => offline.offlineCheckIn({ eventId: "race", bib: "00123" }), /Máy chủ đã từ chối/);
});

test("kit confirmation uploads its photo through the separate endpoint", async () => {
  const calls = [];
  const api = load("src/api/check-in.ts", {
    "@/config/axios": { post: async (...args) => { calls.push(args); return { kitCollectedAtUtc: "2026-12-22T02:00:00Z" }; } },
    "@/lib/error": { getApiErrorMessage: (error) => error.message },
  }, { FormData });
  await api.confirmKitCollected("race", "runner", new Blob(["photo"], { type: "image/jpeg" }));
  assert.equal(calls[0][0], "api/v1/event/check-in/runner/kit/photo");
  assert.equal(calls[0][1].get("file").type, "image/jpeg");
  assert.equal(calls[0][2].params.eventId, "race");
});

test("identity photo errors keep the server's message, which arrives inside a blob", async () => {
  let failure;
  const api = load("src/api/check-in.ts", {
    "@/config/axios": { get: async () => { throw failure; } },
    "@/lib/error": { getApiErrorMessage: (error, fallback) => error.response?.data?.error ?? fallback },
  });
  const refused = async (response) => {
    failure = response ? { response } : { message: "Network Error" };
    let caught;
    await api.getIdentityPhoto("runner").catch((error) => { caught = error; });
    return { message: caught.message, code: caught.code };
  };
  const closed = new Blob([JSON.stringify({ error: "Chỉ xem được trong giờ check-in.", code: "IDENTITY_PHOTO_CLOSED" })]);
  assert.deepEqual(await refused({ status: 400, data: closed }), { message: "Chỉ xem được trong giờ check-in.", code: "IDENTITY_PHOTO_CLOSED" });
  assert.match((await refused({ status: 404, data: new Blob([]) })).message, /Hãy xem giấy tờ thật/);
  assert.match((await refused({ status: 429, data: new Blob([]) })).message, /Không tải được ảnh/);
  assert.match((await refused(null)).message, /mất kết nối/);
});

/** Trang quét với hook giả: mỗi lần render đọc lại state đã lưu. */
function scanPage(row = {}) {
  const values = [];
  let cursor = 0;
  const calls = [];
  const runner = {
    eventId: "race", registrationId: "runner", bibNumber: "00123", fullName: "Nguyễn An",
    status: "confirmed", checkedIn: false, requiresTicketClaim: true, canConfirmPresence: true, ...row,
  };
  const Scanner = () => null;
  const KitDialog = () => null;
  const PhotoButton = () => null;
  const react = {
    useState(initial) {
      const index = cursor++;
      if (!(index in values)) values[index] = index === 0
        ? { eventId: "race", eventName: "Race", source: "staff" }
        : index === 1 ? false : initial;
      return [values[index], (next) => { values[index] = typeof next === "function" ? next(values[index]) : next; }];
    },
    useRef(initial) {
      const index = cursor++;
      values[index] ??= { current: initial };
      return values[index];
    },
    useEffect() {},
    useCallback: (callback) => callback,
    useMemo: (callback) => callback(),
  };
  const { default: Page } = load("src/app/(main)/(user)/scan-qr/page.tsx", {
    react, "react/jsx-runtime": jsxRuntime,
    "next/link": () => null,
    "@yudiel/react-qr-scanner": { Scanner },
    "lucide-react": new Proxy({}, { get: () => () => null }),
    "@/api/organizer": {},
    "@/api/check-in": {
      getIdentityPhoto: async (id) => { calls.push(`photo ${id}`); return new Blob(["photo"]); },
      previewCheckIn: async () => { calls.push("preview"); return { ...runner }; },
      checkInRegistration: async () => {
        calls.push("check-in");
        runner.checkedIn = true;
        runner.checkedInAtUtc = "2026-12-22T02:00:00Z";
        return { ...runner };
      },
      listEventCheckIns: async () => [{ ...runner }],
      confirmKitCollected: async () => {
        assert.equal(runner.checkedIn, true);
        calls.push("kit");
        runner.kitCollectedAtUtc = "2026-12-22T02:01:00Z";
        return { kitCollectedAtUtc: runner.kitCollectedAtUtc };
      },
    },
    "@/lib/check-in-offline": {
      mergeListWithPending: (rows) => rows,
      readQueue: () => [],
      cacheCheckInList() {},
      isProbablyOffline: () => false,
    },
    "@/lib/error": { getApiErrorMessage: (error) => error.message },
    "@/lib/identity-check": load("src/lib/identity-check.ts"),
    "@/lib/toast": { toastError: (message) => assert.fail(message) },
    "@/lib/format": { formatDateTime: (value) => value },
    "@/lib/page-shell": { PAGE_SHELL: "" },
    "@/lib/registration-qr": { extractBibFromQrPayload: (value) => value },
    "@/hooks/usePositionAlerts": { usePositionAlerts() {} },
    "@/components/organizer/KitPhotoDialog": KitDialog,
    "@/components/runner/IdentityPhotoButton": PhotoButton,
  }, { navigator: { onLine: true }, window: { setTimeout: (callback) => callback() } });
  const render = () => { cursor = 0; return Page(); };
  function nodes(node) {
    if (!node || typeof node !== "object") return [];
    if (Array.isArray(node)) return node.flatMap(nodes);
    return [node, ...nodes(node.props?.children)];
  }
  const button = (text) => nodes(render()).find((node) => node.type === "button" && node.props.children === text);
  const press = async (text) => { button(text).props.onClick(); await new Promise(setImmediate); };
  const scan = async (rawValue) => {
    nodes(render()).find((node) => node.type === Scanner).props.onScan([{ rawValue }]);
    await new Promise(setImmediate);
  };
  const find = (type) => nodes(render()).find((node) => node.type === type);
  const text = () => nodes(render()).flatMap((node) => [node.props?.children].flat()).filter((child) => typeof child === "string").join("|");
  return { calls, button, press, scan, text, photoButton: () => find(PhotoButton), kitDialog: () => find(KitDialog) };
}

const SIGNED_QR = '{"bib":"00123","sig":"x"}';

for (const [name, raw] of [["a signed ticket QR", SIGNED_QR], ["a BIB code", "00123"]]) {
  test(`scanning ${name} only opens the comparison panel; the confirm press sends one check-in`, async () => {
    const page = scanPage();
    await page.scan(raw);
    assert.deepEqual(page.calls, ["preview"]);
    assert.equal(page.button("Xác nhận đã nhận kit"), undefined);
    await page.scan(raw);
    assert.deepEqual(page.calls, ["preview"]);

    await page.press("Xác nhận check-in");
    assert.deepEqual(page.calls, ["preview", "check-in"]);
    assert.equal(page.button("Xác nhận check-in"), undefined);
    // Vé còn trong khung hình khi camera chạy lại.
    await page.scan(raw);
    assert.deepEqual(page.calls, ["preview", "check-in"]);

    await page.press("Xác nhận đã nhận kit");
    await page.kitDialog().props.onConfirm(new Blob(["photo"]));
    assert.deepEqual(page.calls, ["preview", "check-in", "kit"]);
  });
}

test("«Huỷ» closes the panel without sending anything, and the next ticket can be scanned", async () => {
  const page = scanPage();
  await page.scan(SIGNED_QR);
  await page.press("Huỷ");
  assert.equal(page.button("Xác nhận check-in"), undefined);
  await page.scan(SIGNED_QR);
  assert.deepEqual(page.calls, ["preview"]);
  await page.scan('{"bib":"00456","sig":"y"}');
  assert.deepEqual(page.calls, ["preview", "preview"]);
  assert.ok(page.button("Xác nhận check-in"));
});

test("the panel shows the runner's details, the comparison result and the photo button", async () => {
  const page = scanPage({
    dateOfBirth: "2000-01-31", gender: "Male", idNumber: "012345678901",
    hasIdentityPhoto: true, identityDocumentType: "cccd", identityQrRead: true, identityMismatches: ["fullName"],
  });
  await page.scan(SIGNED_QR);
  for (const shown of ["Nguyễn An", "31/01/2000 · Nam", "012345678901", "Họ tên khác với ảnh CCCD"])
    assert.ok(page.text().includes(shown), shown);
  const photo = page.photoButton();
  assert.equal(photo.props.label, "Xem ảnh CCCD");
  assert.deepEqual(page.calls, ["preview"]);
  await photo.props.load(new AbortController().signal);
  assert.deepEqual(page.calls, ["preview", "photo runner"]);
});

test("a runner without a photo has no photo button but can still be checked in", async () => {
  const page = scanPage({ hasIdentityPhoto: false });
  await page.scan("00123");
  assert.ok(page.text().includes("Chưa có ảnh giấy tờ, hãy xem giấy tờ thật"));
  assert.equal(page.photoButton(), undefined);
  await page.press("Xác nhận check-in");
  assert.deepEqual(page.calls, ["preview", "check-in"]);
});
