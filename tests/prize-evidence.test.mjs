import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const base = "https://storage.test/assets/";
const publicLink = base + "prize-evidence/Proof-01.png";

function load(path, imports) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(path, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, { exports, FormData, URL, process: { env: { NEXT_PUBLIC_STORAGE_PUBLIC_BASE_URL: base } }, require: (key) => imports[key] });
  return exports;
}

const lib = load("src/lib/prize-evidence.ts", { "@/lib/error": { getApiErrorMessage: (_, fallback) => fallback } });
function setup(api) {
  const imports = { "@/config/axios": { default: api }, "@/lib/prize-evidence": lib };
  return { ...load("src/api/prize-evidence.ts", imports), ...load("src/api/prizes.ts", imports) };
}

const path = "/api/v1/event/prize-evidence/568f28e0-8936-4ed9-b8fa-565edea5ff8a";
const link = path + "?ticket=old";
const fresh = path + "?ticket=new";
const signal = new AbortController().signal;
const payment = { purpose: "prize-payment", awardId: "award" };
const receipt = { purpose: "prize-receipt", registrationId: "reg" };
const dispute = { purpose: "prize-dispute", registrationId: "reg" };
const image = () => ({ file: new File(["data"], "test.png", { type: "image/png" }) });
const change = (files) => (file, patch) => Object.assign(files.find((entry) => entry.file === file), patch);
const forbidden = { response: { status: 403 } };

test("validate count, note, file size, extension and MIME before any request", async () => {
  const { submitEvidence } = setup({});
  let calls = 0;
  const attempt = (target, files, note = "") =>
    submitEvidence(target, files, note, signal, change(files), () => calls++);
  for (const target of [payment, receipt]) await assert.rejects(attempt(target, []), /Invalid submission/);
  await assert.rejects(attempt(dispute, [], "a".repeat(501)), /Invalid submission/);
  await assert.rejects(attempt(dispute, Array.from({ length: 6 }, image)), /Invalid submission/);
  for (const file of [{ size: 0 }, { size: 5242881 }, { type: "image/svg+xml" }, { name: "test.pdf" }]) {
    await assert.rejects(attempt(receipt, [{ file: { name: "a.jpg", type: "image/jpeg", size: 1, ...file } }]), /Invalid submission/);
  }
  assert.equal(lib.fileError({ size: 5242880, type: "image/webp", name: "test.WEBP" }), undefined);
  assert.equal(calls, 0);
});

test("BTC retries only failed upload and sends raw URLs using award ID, then receives the server DTO", async () => {
  const files = [image(), image()];
  let uploads = 0;
  let confirms = 0;
  const other = publicLink + ".webp";
  const dto = { status: "paid", paymentEvidenceLinks: [fresh] };
  const api = setup({ post(url, body, config) {
    if (body instanceof FormData) {
      assert.equal(url, "api/v1/event/organizer/uploads");
      assert.equal(config.params.purpose, payment.purpose);
      assert.equal(body.get("awardId"), "award");
      assert.equal(body.has("registrationId"), false);
      assert.equal(body.getAll("file").length, 1);
      if (++uploads === 2) throw new Error("network");
      return { fileUrl: uploads === 1 ? publicLink : other };
    }
    confirms++;
    assert.equal(url, "api/v1/event/organizer/event/prize-awards/award/confirm-paid");
    assert.deepEqual([...body.evidenceLinks], [publicLink, other]);
    if (confirms === 1) throw new Error("failed confirmation");
    return dto;
  } });
  const send = () => api.submitEvidence(payment, files, "", signal, change(files), async (evidenceLinks) => {
    assert.equal(await api.confirmPrizePaid("event", "award", { evidenceLinks }), dto);
  });
  await assert.rejects(send(), /network/);
  assert.equal(confirms, 0);
  await assert.rejects(send(), /failed confirmation/);
  assert.equal(confirms, 1);
  await send();
  assert.equal(uploads, 3);
  assert.equal(confirms, 2);
});

test("runner upload uses registration ID and correct purpose, dispute may omit images", async () => {
  for (const [target, files] of [[receipt, [image()]], [dispute, []], [dispute, [image()]]]) {
    let confirmed = false;
    const api = setup({ post(url, body, config) {
      if (body instanceof FormData) {
        assert.equal(url, "api/v1/event/uploads");
        assert.equal(config.params.purpose, target.purpose);
        assert.equal(body.get("registrationId"), "reg");
        assert.equal(body.has("awardId"), false);
        return { fileUrl: publicLink };
      }
      assert.equal(url, "api/v1/event/registrations/reg/prize/" + (target === receipt ? "received" : "not-received"));
      assert.deepEqual([...body.evidenceLinks], files.length ? [publicLink] : []);
      confirmed = true;
    } });
    await api.submitEvidence(target, files, "", signal, change(files), (evidenceLinks) =>
      target === receipt ? api.confirmPrizeReceived("reg", { evidenceLinks }) : api.reportPrizeNotReceived("reg", { evidenceLinks }));
    assert.ok(confirmed);
  }
});

test("reject external, unsigned and unrelated image paths, reject ticketed uploads", async () => {
  let count = 0;
  const api = setup({ get() { count++; }, post() { return { fileUrl: fresh }; } });
  for (const value of [path, "https://example.org" + link, "//example.org" + link, "/results/1", link + "&other=2"]) {
    await assert.rejects(api.readPrizeEvidence(value, "paymentEvidenceLinks", assert.fail, signal));
  }
  assert.equal(count, 0);
  await assert.rejects(api.uploadPrizeEvidence(payment, image().file, signal));
});

test("mixed gallery only sends ticketed relative paths to authenticated Axios", async () => {
  const reads = [];
  const api = setup({ get(url) {
    reads.push(url);
    return new Blob(["test"], { type: "image/png" });
  } });
  const read = (url) => api.readPrizeEvidence(url, "paymentEvidenceLinks", assert.fail, signal);
  assert.equal(await read(publicLink), publicLink);
  assert.ok(await read(link) instanceof Blob);
  for (const url of [
    publicLink.replace("https:", "http:"), publicLink.replace(".test", ".test.evil"),
    publicLink.replace("/assets", ""), publicLink.replace("evidence/", "evidence-other/"),
    publicLink.replace("Proof", "../Proof"), publicLink.replace("storage", "user@storage"),
    publicLink + "?ticket=x", publicLink + "#x", base + "prize-evidence/",
    "javascript:alert(1)", "data:image/png;base64,AA", undefined,
  ]) await assert.rejects(read(url));
  assert.deepEqual(reads, [link.slice(1)]);
});

test("stale upload is cleared, 503 preserves the file and valid sibling for manual retry", async () => {
  const files = [{ ...image(), url: publicLink }, { ...image(), url: path }];
  const original = files[1].file;
  const failure = { response: { status: 503 } };
  let uploads = 0;
  const api = setup({ post(_, body) {
    assert.equal(body.get("file"), original);
    if (++uploads === 1) throw failure;
    return { fileUrl: publicLink + ".jpg" };
  } });
  const send = (confirm) => api.submitEvidence(receipt, files, "", signal, change(files), confirm);
  await assert.rejects(send(assert.fail), (error) => error === failure);
  assert.equal(files[1].url, undefined);
  assert.equal(files[1].file, original);
  assert.equal(lib.evidenceError(failure).message, "Kho lưu trữ ảnh tạm thời không khả dụng. Vui lòng thử lại.");
  await send((links) => assert.deepEqual([...links], [publicLink, publicLink + ".jpg"]));
  assert.equal(uploads, 2);
});

test("403 looks up same image and group, renews once, never retries removed images", async () => {
  for (const mode of ["success", "removed", "denied", "network", "mime"]) {
    let reads = 0;
    let renewals = 0;
    const api = setup({ get(url, config) {
      assert.equal(config.responseType, "blob");
      assert.equal(url, (reads ? fresh : link).slice(1));
      reads++;
      if (mode === "network") throw new Error("offline");
      if (reads === 1 || mode === "denied") throw forbidden;
      return new Blob(["image"], { type: mode === "mime" ? "text/html" : "image/jpeg" });
    } });
    const result = api.readPrizeEvidence(link, "paymentEvidenceLinks", async () => {
      renewals++;
      return { receiptEvidenceLinks: [fresh], paymentEvidenceLinks: mode === "removed" ? [] : [fresh] };
    }, signal);
    if (mode === "success") assert.equal((await result).type, "image/jpeg");
    else await assert.rejects(result);
    assert.equal(reads, ["network", "removed"].includes(mode) ? 1 : 2);
    assert.equal(renewals, mode === "network" ? 0 : 1);
  }
});

test("409 refetches, invalid evidence requires replacement, non-JSON errors are safe", () => {
  assert.ok(lib.evidenceError({ response: { status: 409 } }).refresh);
  assert.ok(lib.evidenceError({ response: { data: { code: "INVALID_EVIDENCE" } } }).replace);
  assert.ok(lib.evidenceError(null).message);
});

test("cancellation and rejected images prevent confirmation", async () => {
  const controller = new AbortController();
  const api = setup({ post() { controller.abort(); return { fileUrl: publicLink }; } });
  const files = [image()];
  let confirmations = 0;
  const confirm = () => { confirmations++; };
  await assert.rejects(api.submitEvidence(payment, files, "", controller.signal, change(files), confirm));
  files[0].replace = true;
  await assert.rejects(api.submitEvidence(payment, files, "", signal, change(files), confirm));
  assert.equal(confirmations, 0);
});

test("updating bank details preserves all evidence from the response", async () => {
  const account = { bankName: "Bank", accountNumber: "0123", accountHolder: "Runner" };
  const dto = { paymentEvidenceLinks: [publicLink, link], receiptEvidenceLinks: [], disputeEvidenceLinks: [fresh] };
  const api = setup({ put(url, body) {
    assert.equal(url, "api/v1/event/registrations/reg/prize/bank-account");
    assert.deepEqual(body, account);
    return dto;
  } });
  assert.equal(await api.submitPrizeBankAccount("reg", account), dto);
});
