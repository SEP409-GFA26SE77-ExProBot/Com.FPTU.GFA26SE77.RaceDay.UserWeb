import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import React from "react";
import * as jsxRuntime from "react/jsx-runtime";
import { renderToStaticMarkup } from "react-dom/server";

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
const plain = (value) => JSON.parse(JSON.stringify(value));

const storage = () => {
  const values = new Map();
  return { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) };
};
const loadForm = (sessionStorage = storage()) => load("src/lib/registration-form.ts", {
  "@/lib/input-rules": load("src/lib/input-rules.ts"),
  "@/lib/registration-medical": load("src/lib/registration-medical.ts"),
}, { sessionStorage });
const form = loadForm();
const group = load("src/lib/registration-group.ts", { "@/lib/registration-form": form });

const PROFILE = {
  status: "found", fullName: "Nguyễn Văn Mẫu", gender: "Male",
  dateOfBirth: "xx/xx/1998", phone: "09xxxx94xx", idNumber: "07xxxxxx43xx", missingFields: [],
};
const done = (result) => ({ state: "done", result });
const complete = {
  ...form.emptyRunnerForm(), email: "mau@example.test", bloodType: "O+", medication: "Không có", medicalCodes: ["none"],
  emergencyName: "Trần Thị B", emergencyPhone: "0912000111", emergencyRelation: "Bạn bè", liabilityAccepted: true,
};

test("the lookup posts the trimmed email", async () => {
  const calls = [];
  const api = load("src/api/registration-groups.ts", {
    "@/config/axios": { post: async (...args) => { calls.push(args); return PROFILE; } },
    "@/api/events": { withResolvedReg: (reg) => reg },
  });
  assert.equal((await api.lookupGroupMember("race 1", " mau@example.test ")).status, "found");
  assert.deepEqual(plain(calls), [["api/v1/event/race%201/registration-groups/lookup-member", { email: "mau@example.test" }]]);
});

test("an existing account fills and locks the five profile fields with masked values", () => {
  const state = group.memberEmailState(done(PROFILE));
  assert.equal(state.ready, true);
  assert.match(state.note, /Đã có tài khoản RaceDay\. Thông tin được lấy từ hồ sơ của thành viên\./);
  assert.deepEqual(plain(state.locked), {
    fullName: "Nguyễn Văn Mẫu", gender: "Nam", dateOfBirth: "xx/xx/1998", phone: "09xxxx94xx", idNumber: "07xxxxxx43xx",
  });
});

test("only the fields missing from the member's profile stay open", () => {
  const state = group.memberEmailState(done({ ...PROFILE, phone: null, missingFields: ["phone"] }));
  assert.deepEqual(Object.keys(state.locked).sort(), ["dateOfBirth", "fullName", "gender", "idNumber"]);
  assert.deepEqual(plain(group.proxyMemberErrors(complete, state)), { phone: "Vui lòng nhập số điện thoại" });
  assert.deepEqual(plain(group.proxyMemberErrors({ ...complete, phone: "0912345678" }, state)), {});
});

test("an email without an account opens every field for the leader", () => {
  const state = group.memberEmailState(done({ status: "no_account" }));
  assert.equal(state.ready, true);
  assert.equal(state.error, null);
  assert.match(state.note, /chưa có tài khoản RaceDay/);
  assert.deepEqual(plain(state.locked), {});
  assert.deepEqual(Object.keys(group.proxyMemberErrors(complete, state)).sort(), ["dateOfBirth", "fullName", "gender", "idNumber", "phone"]);
});

test("emails that cannot take a ticket keep the other fields locked", () => {
  for (const [status, message] of [
    ["already_registered", "Người này đã có suất đăng ký trên giải."],
    ["self", "Đây là email của bạn. Hãy chọn «Tôi cũng tham gia» để đăng ký cho mình."],
    ["unavailable", "Không dùng được email này để nhận vé."],
  ]) {
    const state = group.memberEmailState(done({ status }));
    assert.deepEqual([state.ready, state.error, state.canRetry], [false, message, false]);
    assert.deepEqual(plain(group.proxyMemberErrors(complete, state)), { email: message });
  }
});

test("a failed lookup can be retried and never opens the form", () => {
  const state = group.memberEmailState({ state: "failed", message: "Chưa kiểm tra được email." });
  assert.deepEqual([state.ready, state.canRetry, state.error], [false, true, "Chưa kiểm tra được email."]);
  assert.equal(group.memberEmailState({ state: "checking" }).ready, false);
  assert.deepEqual(plain(group.proxyMemberErrors(complete, group.memberEmailState())), { email: "Chưa kiểm tra được email." });
});

test("the same email twice in a group is reported before asking the server", () => {
  const members = [{ email: "a@example.test" }, { email: "b@example.test" }, { email: " B@Example.test" }, { email: "" }, { email: "" }];
  assert.equal(group.duplicateEmailIndex(members, 2), 1);
  assert.equal(group.duplicateEmailIndex(members, 0), -1);
  assert.equal(group.duplicateEmailIndex(members, 3), -1);
  const state = group.memberEmailState(done(PROFILE), 1);
  assert.deepEqual([state.ready, state.error, plain(state.locked)], [false, "Email trùng với người 2 trong nhóm.", {}]);
});

test("locked fields are sent empty so the server uses the real profile values", () => {
  const { locked } = group.memberEmailState(done({ ...PROFILE, phone: null, missingFields: ["phone"] }));
  const typedBefore = { ...complete, fullName: "Tên cũ", idNumber: "012345678901", phone: "0912345678", gender: "Female", dateOfBirth: "1990-01-01" };
  const body = plain(group.toGroupMemberInput({ distanceId: "d1", isSelf: false }, typedBefore, locked));
  assert.deepEqual(
    [body.fullName, body.idNumber, body.gender, body.dateOfBirth, body.phone, body.email],
    ["", "", "", undefined, "0912345678", "mau@example.test"]
  );
  const own = plain(group.toGroupMemberInput({ distanceId: "d1", isSelf: true }, typedBefore));
  assert.deepEqual([own.fullName, own.idNumber], ["Tên cũ", "012345678901"]);
});

test("a changed profile replaces the name kept in an older draft, once", () => {
  const { profileChangedSinceDraft } = loadForm();
  const profile = { fullName: "An", dateOfBirth: "2000-01-01", gender: 1 };
  assert.equal(profileChangedSinceDraft("draft", profile), false);
  assert.equal(profileChangedSinceDraft("draft", profile), false);
  assert.equal(profileChangedSinceDraft("draft", { ...profile, fullName: "NGUYỄN VĂN AN" }), true);
  assert.equal(profileChangedSinceDraft("draft", { ...profile, fullName: "NGUYỄN VĂN AN" }), false);
  assert.equal(profileChangedSinceDraft("other", profile), false);
});

const Health = (props) => React.createElement("div", { "data-health-disabled": String(Boolean(props.disabled)) });
const { default: RunnerInfoForm } = load("src/components/registration-group/RunnerInfoForm.tsx", {
  react: React, "react/jsx-runtime": jsxRuntime,
  "lucide-react": new Proxy({}, { get: () => () => null }),
  "@/components/events/EventRaceKitLink": () => null,
  "@/components/registration/HealthCommitFields": Health,
});
const render = (props) => renderToStaticMarkup(React.createElement(RunnerInfoForm, {
  eventId: "race", index: 1, total: 2, distanceLabel: "5KM", shirtSizes: ["M"], isSelf: false,
  value: complete, errors: {}, onChange() {}, ...props,
}));
const labels = (html) => [...html.matchAll(/<label[^>]*>([^<]*)/g)].map((match) => match[1].trim());
const controls = (html) => [...html.matchAll(/<(input|select)[^>]*>/g)].map((match) => match[0]);

test("the member form asks for the email first and keeps the rest closed until it is checked", () => {
  const html = render({ memberEmail: group.memberEmailState() });
  assert.equal(labels(html)[0], "Email nhận vé *");
  const [email, ...rest] = controls(html);
  assert.doesNotMatch(email, /disabled=""|readOnly=""/i);
  assert.ok(rest.every((control) => /disabled=""|readOnly=""/i.test(control)), rest.join("\n"));
  assert.match(html, /data-health-disabled="true"/);
});

test("profile fields of an existing member are shown masked and read-only, the rest is open", () => {
  const html = render({ memberEmail: group.memberEmailState(done(PROFILE)) });
  for (const value of ["Nguyễn Văn Mẫu", "Nam", "xx/xx/1998", "09xxxx94xx", "07xxxxxx43xx"])
    assert.match(controls(html).find((control) => control.includes(`value="${value}"`)) ?? "", /readOnly=""/i, value);
  assert.doesNotMatch(html, /disabled=""/);
  assert.match(html, /data-health-disabled="false"/);
  assert.match(html, /<h2[^>]*>Nguyễn Văn Mẫu<\/h2>/);
});

test("the leader's own form keeps its order and has no email lookup", () => {
  const html = render({ isSelf: true, lockedIdNumber: "012345678901" });
  assert.equal(labels(html)[0], "Họ và tên *");
  assert.doesNotMatch(html, /Thử lại|Nhập email trước/);
});
