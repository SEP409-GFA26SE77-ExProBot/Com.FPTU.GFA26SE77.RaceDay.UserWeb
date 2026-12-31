import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";

function load(filePath, dependencies = {}, globals = {}) {
  const code = ts.transpileModule(fs.readFileSync(filePath, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const exports = {};
  vm.runInNewContext(code, { ...globals, exports, require(id) {
    assert.ok(id in dependencies, `Unexpected dependency: ${id}`);
    return dependencies[id];
  } });
  return exports;
}
function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}
function text(node) {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(text).join("");
  return node && typeof node === "object" ? text(node.props?.children) : "";
}

/** Chạy component với hook giả: effect chạy một lần, setState chỉ cần gọi render() lại. */
function mount(filePath, dependencies, props) {
  const values = [];
  const effects = new Set();
  let cursor = 0;
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!(i in values)) values[i] = initial;
      return [values[i], (next) => { values[i] = typeof next === "function" ? next(values[i]) : next; }];
    },
    useMemo: (f) => f(),
    useCallback: (f) => f,
    useEffect(effect) {
      const i = cursor++;
      if (!effects.has(i)) { effects.add(i); effect(); }
    },
  };
  const { default: Component } = load(filePath, {
    react,
    "react/jsx-runtime": jsxRuntime,
    "lucide-react": new Proxy({}, { get: () => () => null }),
    "@/lib/error": { getApiErrorMessage: (e) => e.message },
    ...dependencies,
  });
  return () => { cursor = 0; return Component(props); };
}
const settle = () => new Promise(setImmediate);

const distanceTypes = load("src/lib/distance-types.ts");
const PROFILE = "src/app/(organizer)/organizer/events/[id]/profile/";
const shared = load(PROFILE + "_shared.ts", { "@/lib/event-profile-docs": {} });

function bibPage(event) {
  const saved = [];
  const errors = [];
  const render = mount(PROFILE + "bib/ProfileBibClient.tsx", {
    "next/link": () => null,
    "next/navigation": { useParams: () => ({ id: "race" }) },
    "@/api/events": { getEventById: async () => event },
    "@/api/event-packages": { replaceEventBibConfigs: async (_, rows) => { saved.push(...rows); } },
    "@/components/organizer/EventProfileSectionHeader": () => null,
    "@/components/organizer/KitPickupSettings": () => null,
    "@/lib/distance-types": distanceTypes,
    "@/lib/toast": { toastError: (e) => errors.push(e), toastSuccess() {} },
    "../_shared": shared,
  });
  const inputs = () => nodes(render()).filter((n) => n.type === "input");
  const save = () => nodes(render()).find((n) => n.props?.title === "Cấu hình BIB").props.actions;
  return { render, inputs, save, saved, errors };
}
const distance = (id, capacity, start, end) => ({
  id, name: id, type: "5KM", distanceKm: 5, capacity, bibPrefix: "5", bibRangeStart: start, bibRangeEnd: end,
});

test("BIB page fits a stale range to the new capacity and recomputes it when the first number changes", async () => {
  // Sức chứa đã tăng lên 120 nhưng dải lưu trước đó chỉ có 100 số.
  const page = bibPage({ status: "draft", totalRunners: 500, distances: [distance("a", 120, 1, 100)] });
  page.render();
  await settle();
  const [, start, end] = page.inputs();
  assert.equal(end.props.value, "120");
  assert.equal(end.props.disabled, true);
  start.props.onChange({ target: { value: "0201" } });
  assert.equal(page.inputs()[2].props.value, "320");
  page.save().props.onClick();
  await settle();
  assert.deepEqual(page.errors, []);
  assert.deepEqual({ ...page.saved[0] }, { distanceId: "a", bibPrefix: "5", bibRangeStart: 201, bibRangeEnd: 320 });
});

test("BIB page refuses a range past 9999 and names the largest first number", async () => {
  const page = bibPage({ status: "rejected", totalRunners: 500, distances: [distance("a", 120, 9900, 9999)] });
  page.render();
  await settle();
  page.save().props.onClick();
  await settle();
  assert.match(page.errors[0], /vượt 9999.*tối đa là 9880/);
  assert.equal(page.saved.length, 0);
});

const NOTICE = /Chỉ có thể chỉnh sửa khi giải ở trạng thái nháp hoặc bị từ chối/;

function suppliesPage(status, stored, server = {}) {
  const errors = [];
  const render = mount(PROFILE + "supplies/ProfileSuppliesClient.tsx", {
    "next/link": () => null,
    "next/navigation": { useParams: () => ({ id: "race" }) },
    "@/api/events": { getEventById: async () => ({ status }) },
    "@/api/supplies": {
      getEventSupplies: async () => stored,
      updateEventSupplies: async (_, rows) => { if (server.refuse) throw new Error(server.refuse); server.saved = rows; },
    },
    "@/lib/toast": { toastError: (e) => errors.push(e.message), toastSuccess() {} },
    "@/lib/use-organizer-error-state": { useOrganizerErrorState: () => [null, (message) => errors.push(message)] },
    "@/lib/use-organizer-toast-state": { useOrganizerToastState: () => [null, () => {}] },
    "../_shared": shared,
  });
  const button = (label) => nodes(render()).find((n) => n.type === "button" && text(n).includes(label));
  const names = () => nodes(render()).filter((n) => n.props?.placeholder?.startsWith("VD: Nước")).map((n) => n.props.value);
  return { render, button, names, errors };
}

function raceKitPage(status) {
  const page = mount(PROFILE + "race-kit/page.tsx", {
    "next/image": () => null,
    "next/navigation": { useParams: () => ({ id: "race" }) },
    "@/api/events": { getEventById: async () => ({ status }) },
    "@/api/race-kit": { RACE_KIT_IMAGE_TYPES: [], getRaceKit: async () => ({ shirt: { name: "Áo", imageUrl: "a.png" }, bib: null, shirtSizes: ["M"] }) },
    "@/components/organizer/EventProfileSectionHeader": () => null,
    "@/components/organizer/ShirtSizePicker": () => null,
    "@/components/ui/button": { Button: "button" },
    "@/components/ui/input": { Input: "input" },
    "@/components/ui/PageLoading": () => null,
    "@/components/ui/textarea": { Textarea: "textarea" },
    "@/lib/media-url": { mediaDisplayUrl: (url) => url },
    "@/lib/shirt-size-options": { DEFAULT_SHIRT_SIZES: [] },
    "@/lib/toast": { toastSuccess() {} },
    "../_shared": shared,
  });
  // Form nằm trong hai component con cùng file: đi vào tới cái trong cùng.
  const inner = (tree) => {
    const child = nodes(tree).find((n) => ["LoadRaceKit", "Editor"].includes(n.type?.name));
    return child ? inner(child.type(child.props)) : tree;
  };
  return () => inner(page());
}

const courseLib = load("src/lib/race-map/course.ts", { "@/api/race-map.mock-data": {}, "@/lib/race-map/geo": { polylineLengthKm: () => 5 } });
const route = (km) => ({ distanceKm: km, polyline: [{}, {}], waypoints: [], checkpoints: [{ id: "a", name: "CP 1", km: 1, type: "cp" }] });

async function submitPage(courses) {
  const sent = [];
  const docs = load("src/lib/event-profile-docs.ts");
  const event = {
    status: "draft", name: "Giải", location: "Đà Nẵng", date: "2027-04-10", registrationOpensAtUtc: "2027-02-01T00:00:00Z",
    documents: docs.PROFILE_DOC_TYPES.map((doc) => ({ documentKey: doc.id, fileUrl: "a.pdf" })),
    distances: [["5K", 5], ["10K", 10], ["21K", 21]].map(([id, distanceKm]) => ({ ...distance(id, 100, 1, 100), distanceKm, basePrice: 1 })),
  };
  const render = mount(PROFILE + "open-registration/ProfileOpenRegClient.tsx", {
    "next/link": () => null,
    "next/navigation": { useParams: () => ({ id: "race" }) },
    "@/api/events": { getEventById: async () => event },
    "@/api/organizer": { submitRaceEvent: async (id) => { sent.push(id); } },
    "@/api/event-staff": { listEventStaff: async () => [] },
    "@/api/race-map": { getEventCourse: async (_, id) => courses[id] },
    "@/components/events/OrganizerEventStatusModal": () => null,
    "@/components/organizer/CancelEventDialog": () => null,
    "@/lib/event-staff-stations": { memberDistanceId: () => null },
    "@/lib/format": { getOrganizerStatusLabel: () => "", getStatusColor: () => "" },
    "@/lib/organizer-staff": { staffCoverageGaps: () => [], staffCoverageGapText: () => "" },
    "@/lib/race-map/course": courseLib,
    "@/lib/toast": { toastError() {}, toastSuccess() {} },
    "@/lib/use-organizer-error-state": { useOrganizerErrorState: () => [null, () => {}] },
    "@/lib/use-organizer-toast-state": { useOrganizerToastState: () => [null, () => {}] },
    "../_shared": load(PROFILE + "_shared.ts", { "@/lib/event-profile-docs": docs }),
  });
  render();
  await settle();
  await settle();
  return {
    sent,
    mapItem: () => text(nodes(render()).find((n) => n.type === "li" && text(n).includes("vẽ xong bản đồ"))),
    button: () => nodes(render()).find((n) => n.type === "button" && text(n).includes("Gửi admin duyệt giải")),
  };
}

test("an event can be sent for approval only when every distance has a finished map", async () => {
  const unfinished = await submitPage({ "5K": route(5.2), "10K": { distanceKm: 0, polyline: [], checkpoints: [] }, "21K": route(21.3) });
  assert.equal(unfinished.button().props.disabled, true);
  assert.equal(unfinished.mapItem(),
    "Mỗi cự ly đã vẽ xong bản đồ10K: chưa có lộ trình; 21K: lộ trình dài 21.30 km, lệch quá 200 m so với cự ly 21 kmBổ sung");

  const finished = await submitPage({ "5K": route(5.2), "10K": route(9.8), "21K": route(21) });
  assert.equal(finished.button().props.disabled, false);
  assert.equal(finished.mapItem(), "Mỗi cự ly đã vẽ xong bản đồ");
  finished.button().props.onClick();
  await settle();
  assert.deepEqual(finished.sent, ["race"]);
});

test("map page shows the saved map without any editing control once the event is submitted", () => {
  const page = (locked) => {
    const tree = mount("src/components/organizer/race-map/OrganizerSetupMap.tsx", {
      "next/dynamic": () => "canvas",
      "react-dom": { createPortal: (node) => node },
      "@/components/organizer/race-map/CourseContext": { useCourse: () => ({ draft: route(5), tool: locked ? "view" : "checkpoint", locked, eventLocation: "" }) },
      "@/components/organizer/race-map/PlaceSearch": () => null,
      "@/lib/race-map/course": courseLib,
      "@/lib/race-map/map-colors": { MAP_COLORS: {}, checkpointDotClass: () => "" },
      "@/lib/vn-provinces": { provinceCenterOf: () => null },
    })();
    const all = nodes(tree);
    return {
      text: text(tree),
      inputs: all.filter((n) => n.type === "input").length,
      remove: all.filter((n) => n.props?.title === "Xóa điểm").length,
      toolbarHidden: all.find((n) => String(n.props?.className).startsWith("pointer-events-none")).props.hidden,
    };
  };
  const draft = page(false);
  assert.deepEqual([draft.inputs, draft.remove, draft.toolbarHidden], [1, 1, false]);
  assert.match(draft.text, /Áp dụng/);
  assert.doesNotMatch(draft.text, NOTICE);
  const submitted = page(true);
  assert.deepEqual([submitted.inputs, submitted.remove, submitted.toolbarHidden], [0, 0, true]);
  assert.match(submitted.text, /CP 1/);
  assert.match(submitted.text, NOTICE);
  assert.doesNotMatch(submitted.text, /Áp dụng/);
});

test("supplies page says the suggested list is not saved until the server accepts it", async () => {
  const server = { refuse: "Máy chủ từ chối." };
  const page = suppliesPage("draft", [], server);
  page.render();
  await settle();
  assert.equal(page.names().length, 5);
  page.button("Lưu tiếp tế").props.onClick();
  await settle();
  assert.deepEqual(page.errors, ["Máy chủ từ chối."]);
  assert.match(text(page.render()), /danh sách gợi ý, chưa được lưu/);
  server.refuse = "";
  page.button("Lưu tiếp tế").props.onClick();
  await settle();
  assert.equal(server.saved.length, 5);
  assert.doesNotMatch(text(page.render()), /chưa được lưu/);
});

test("supplies page of a locked event with nothing saved stays empty instead of showing suggestions", async () => {
  const page = suppliesPage("approved", []);
  page.render();
  await settle();
  assert.deepEqual(page.names(), []);
  assert.match(text(page.render()), /Giải chưa lưu vật phẩm tiếp tế nào/);
});

test("supplies API passes on a refused save and trusts an empty list over the browser copy", async () => {
  const store = {};
  const { updateEventSupplies, getEventSupplies } = load("src/api/supplies.ts", {
    "@/config/axios": { get: async () => [], put: async () => { throw new Error("Giải đã khoá."); } },
    "@/lib/error": { getApiErrorMessage: (e) => e.message },
  }, { window: {}, localStorage: { getItem: (key) => store[key] ?? null, setItem: (key, value) => { store[key] = value; } } });
  await assert.rejects(updateEventSupplies("race", [{ id: "a" }]), /Giải đã khoá/);
  assert.deepEqual(store, {});
  store.raceday_event_supplies_race = JSON.stringify([{ id: "a" }]);
  assert.equal((await getEventSupplies("race")).length, 0);
});

test("race-kit page can be edited and saved while the event is a draft", async () => {
  const render = raceKitPage("draft");
  render();
  await settle();
  assert.equal(nodes(render()).find((n) => n.type === "fieldset").props.disabled, false);
  assert.match(text(render()), /Đổi ảnh.*Lưu cấu hình/);
});

for (const status of ["pending-approval", "approved", "registration-open", "closed", "in-progress"]) {
  test(`supplies page is read-only once the event is submitted (${status})`, async () => {
    const page = suppliesPage(status, [{ id: "a", name: "Nước", quantity: 3 }]);
    page.render();
    await settle();
    assert.deepEqual(page.names(), ["Nước"]);
    assert.equal(nodes(page.render()).find((n) => n.type === "fieldset").props.disabled, true);
    for (const label of ["Lưu tiếp tế", "Thêm thẻ", "+60 thùng"]) assert.equal(page.button(label), undefined);
    assert.match(text(page.render()), NOTICE);
  });

  test(`race-kit page is read-only once the event is submitted (${status})`, async () => {
    const render = raceKitPage(status);
    render();
    await settle();
    assert.equal(nodes(render()).find((n) => n.type === "fieldset").props.disabled, true);
    assert.match(text(render()), NOTICE);
    assert.doesNotMatch(text(render()), /Đổi ảnh|Lưu cấu hình/);
  });

  test(`BIB page is read-only once the event is submitted (${status})`, async () => {
    const page = bibPage({ status, totalRunners: 500, distances: [distance("a", 120, 1, 100)] });
    page.render();
    await settle();
    assert.equal(page.save(), undefined);
    assert.ok(page.inputs().every((input) => input.props.disabled));
    // Chỉ xem thì hiện đúng dải đã lưu, không tính lại.
    assert.equal(page.inputs()[2].props.value, "100");
    assert.match(text(page.render()), NOTICE);
  });
}

function kitSettings() {
  const bodies = [];
  const info = {
    opensAtLocal: "2027-04-10T02:00", closesAtLocal: "2027-04-10T05:00", location: null, isDefault: true,
    configuredOpensAt: null, configuredClosesAt: null,
    distances: [
      { distanceId: "a", name: "5K", opensAtLocal: "2027-04-10T02:00", closesAtLocal: "2027-04-10T05:00", configuredOpensAt: null, configuredClosesAt: null, startedAtUtc: null },
      { distanceId: "b", name: "10K", opensAtLocal: "2027-04-10T17:00", closesAtLocal: "2027-04-10T19:00", configuredOpensAt: "2027-04-10T17:00", configuredClosesAt: "2027-04-10T19:00", startedAtUtc: null },
    ],
  };
  const render = mount("src/components/organizer/KitPickupSettings.tsx", {
    "@/api/kit-pickup": { getKitPickup: async () => info, updateKitPickup: async (_, body) => { bodies.push(body); return info; } },
    "@/lib/toast": { toastError() {}, toastSuccess() {} },
  }, { eventId: "race", editable: true });
  const times = () => nodes(render()).filter((n) => n.type === "input" && n.props.type === "datetime-local");
  const press = async (label) => {
    nodes(render()).find((n) => n.type === "button" && text(n).includes(label)).props.onClick();
    await settle();
  };
  return { render, times, press, bodies };
}
const plain = (value) => JSON.parse(JSON.stringify(value));

test("check-in settings save an own window per distance and leave blank ones on the common window", async () => {
  const page = kitSettings();
  page.render();
  await settle();
  assert.match(text(page.render()), /10K.*Đang áp dụng: 17:00 10\/04\/2027 → 19:00 10\/04\/2027/);
  await page.press("Lưu giờ nhận kit");
  assert.deepEqual(plain(page.bodies[0].distances), [
    { distanceId: "a", opensAt: null, closesAt: null },
    { distanceId: "b", opensAt: "2027-04-10T17:00", closesAt: "2027-04-10T19:00" },
  ]);
});

test("check-in settings refuse half a window of a distance and name that distance", async () => {
  const page = kitSettings();
  page.render();
  await settle();
  // Hai ô đầu là khung chung, tiếp theo là cự ly 5K.
  page.times()[2].props.onChange({ target: { value: "2027-04-10T01:00" } });
  await page.press("Lưu giờ nhận kit");
  assert.equal(page.bodies.length, 0);
  assert.match(text(page.render()), /Cự ly «5K»: Nhập cả giờ mở và giờ đóng/);
});

test("«Dùng mặc định» also clears the own windows", async () => {
  const page = kitSettings();
  page.render();
  await settle();
  await page.press("Dùng mặc định");
  assert.deepEqual(plain(page.bodies[0]), {
    opensAt: null, closesAt: null, location: null,
    distances: [{ distanceId: "a", opensAt: null, closesAt: null }, { distanceId: "b", opensAt: null, closesAt: null }],
  });
});
