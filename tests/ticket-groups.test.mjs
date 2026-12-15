import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const exports = {};
vm.runInNewContext(
  ts.transpileModule(fs.readFileSync("src/lib/ticket-groups.ts", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText,
  { exports }
);
const { buildTicketEntries, groupTotalPrice, memberActionNeeded, searchMembers, ticketPrice } = exports;

const reg = (id, extra = {}) => ({ id, status: "confirmed", fullName: id, price: 100, ...extra });
const shape = (entries) =>
  JSON.parse(JSON.stringify(entries.map((e) => (e.kind === "single" ? e.reg.id : e.matches.map((m) => m.id)))));

test("a group is one entry, placed where its first member appears", () => {
  const list = [reg("a"), reg("g1", { groupId: "g" }), reg("b"), reg("g2", { groupId: "g" })];
  assert.deepEqual(shape(buildTicketEntries(list)), ["a", ["g1", "g2"], "b"]);
});

test("a group with only one ticket stays a single ticket", () => {
  assert.deepEqual(shape(buildTicketEntries([reg("g1", { groupId: "g" })])), ["g1"]);
});

test("filtering keeps all members but lists only the matching ones", () => {
  const list = [
    reg("g1", { groupId: "g" }),
    reg("g2", { groupId: "g", status: "rejected" }),
    reg("h1", { groupId: "h" }),
    reg("h2", { groupId: "h" }),
  ];
  const entries = buildTicketEntries(list, (r) => r.status === "rejected");
  assert.deepEqual(shape(entries), [["g2"]]);
  assert.equal(entries[0].members.length, 2);
});

test("a missing price is not treated as free", () => {
  assert.equal(ticketPrice({ price: 0, distancePrice: 50 }), 0);
  assert.equal(ticketPrice({ price: null, distancePrice: 50 }), 50);
  assert.equal(groupTotalPrice([reg("a"), reg("b")]), 200);
  assert.equal(groupTotalPrice([reg("a"), reg("b", { price: null })]), null);
});

test("only tickets the account owner must act on are flagged", () => {
  assert.equal(memberActionNeeded(reg("a")), null);
  assert.ok(memberActionNeeded(reg("a", { status: "rejected" })));
  assert.equal(memberActionNeeded(reg("a", { status: "rejected", eventCancelled: true })), null);
  const prize = { status: "notified", canSubmitBankAccount: true };
  assert.ok(memberActionNeeded(reg("a", { prize })));
  assert.equal(memberActionNeeded(reg("a", { prize: { ...prize, bankAccountNumber: "0123" } })), null);
  assert.ok(memberActionNeeded(reg("a", { prize: { status: "paid", canConfirmReceived: true } })));
});

test("search ignores Vietnamese accents and matches BIB", () => {
  const list = [reg("1", { fullName: "Nguyễn Văn Đức", bibNumber: "0107" }), reg("2", { fullName: "Trần Thị Bình" })];
  const ids = (q) => Array.from(searchMembers(list, q), (m) => m.id).join();
  assert.equal(ids("van duc"), "1");
  assert.equal(ids("BÌNH"), "2");
  assert.equal(ids("010"), "1");
  assert.equal(ids("  "), "1,2");
});
