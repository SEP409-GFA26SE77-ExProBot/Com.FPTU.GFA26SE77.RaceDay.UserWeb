import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

function load(file) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, {
    exports,
    Intl,
    require(id) {
      throw new Error(`Unexpected dependency: ${id}`);
    },
  });
  return exports;
}

const prizes = load("src/lib/prizes.ts");
/** Mảng tạo trong vm context khác realm — chuyển về mảng thường trước khi deepEqual. */
const plain = (value) => JSON.parse(JSON.stringify(value));

test("default rows are Top 1–3 with default titles", () => {
  const rows = prizes.defaultPrizeRows();
  assert.deepEqual(plain(rows.map((r) => r.rank)), [1, 2, 3]);
  assert.deepEqual(plain(rows.map((r) => r.title)), ["Top 1", "Top 2", "Top 3"]);
});

test("amount input keeps digits only and formats with vi-VN separators", () => {
  assert.equal(prizes.amountDigits("3.000.000đ"), "3000000");
  assert.equal(prizes.amountDigits("007"), "7");
  assert.equal(prizes.formatAmountInput("3000000"), "3.000.000");
  assert.equal(prizes.formatAmountInput(""), "");
});

test("a row needs a title and either money or a reward", () => {
  const ok = { rank: 1, title: "Vô địch", amount: "", reward: "Cúp" };
  assert.equal(prizes.hasPrizeRowErrors(prizes.validatePrizeRow(ok)), false);
  assert.ok(prizes.validatePrizeRow({ ...ok, title: "  " }).title);
  assert.ok(prizes.validatePrizeRow({ ...ok, reward: "" }).reward);
  assert.equal(prizes.hasPrizeRowErrors(prizes.validatePrizeRow({ ...ok, reward: "", amount: "1000" })), false);
  assert.ok(prizes.validatePrizeRow({ ...ok, amount: "20000000000" }).amount);
});

test("drafts round-trip to the API body with ranks renumbered per group", () => {
  const drafts = prizes.draftsFromPrizes([
    { id: "b", distanceId: "d1", gender: "male", rank: 2, title: "Top 2", amount: 2000000, reward: null },
    { id: "a", distanceId: "d1", gender: "male", rank: 1, title: "Vô địch", amount: 3000000, reward: "Cúp" },
    { id: "c", distanceId: "d1", gender: "female", rank: 1, title: "Top 1", amount: 0, reward: "Huy chương" },
  ]);
  assert.deepEqual(plain(drafts["d1:male"].map((r) => r.title)), ["Vô địch", "Top 2"]);
  assert.equal(drafts["d1:female"][0].amount, "");

  drafts["d1:male"] = [drafts["d1:male"][1]];
  const body = prizes.prizesFromDrafts(drafts);
  const male = body.find((p) => p.gender === "male");
  assert.equal(male.rank, 1);
  assert.equal(male.amount, 2000000);
  const female = body.find((p) => p.gender === "female");
  assert.equal(female.amount, 0);
  assert.equal(female.reward, "Huy chương");
});

test("board groups by distance order, then Nam before Nữ, and skips empty distances", () => {
  const board = prizes.groupPrizesForBoard(
    [
      { id: "1", distanceId: "d2", gender: "female", rank: 1, title: "Top 1", amount: 1, reward: null },
      { id: "2", distanceId: "d2", gender: "male", rank: 2, title: "Top 2", amount: 1, reward: null },
      { id: "3", distanceId: "d2", gender: "male", rank: 1, title: "Top 1", amount: 1, reward: null },
    ],
    [
      { id: "d1", name: "5K", distanceKm: 5 },
      { id: "d2", name: "10K", distanceKm: 10 },
    ]
  );
  assert.equal(board.length, 1);
  assert.equal(board[0].distanceName, "10K");
  assert.deepEqual(plain(board[0].genders.map((g) => g.label)), ["Nam", "Nữ"]);
  assert.deepEqual(plain(board[0].genders[0].prizes.map((p) => p.rank)), [1, 2]);
});

test("account numbers are masked to the last four digits", () => {
  assert.equal(prizes.maskAccountNumber("0123456789"), "•••• 6789");
  assert.equal(prizes.maskAccountNumber("123"), "123");
});

test("leaderboard rows get the prize of their gender rank, ties share it", () => {
  const list = [
    { id: "m1", distanceId: "d1", gender: "male", rank: 1, title: "Top 1", amount: 3000000, reward: "Cúp" },
    { id: "m2", distanceId: "d1", gender: "male", rank: 2, title: "Top 2", amount: 2000000, reward: null },
    { id: "m3", distanceId: "d1", gender: "male", rank: 3, title: "Top 3", amount: 1000000, reward: null },
    { id: "f1", distanceId: "d1", gender: "female", rank: 1, title: "Top 1", amount: 0, reward: "Cúp" },
    { id: "x1", distanceId: "d2", gender: "male", rank: 1, title: "Top 1", amount: 9, reward: null },
  ];
  const rows = [
    { gender: "Male", totalTime: "00:20:00" },
    { gender: "Nam", totalTime: "00:21:00" },
    { gender: "Nữ", totalTime: "00:21:00" },
    { gender: "M", totalTime: "00:21:00" },
    { gender: "Male", totalTime: "00:22:00" },
    { gender: "Female", totalTime: "00:23:00" },
    { gender: null, totalTime: "00:24:00" },
  ];
  const ids = (r, d) => plain(prizes.prizesForLeaderboard(r, list, d).map((p) => p?.id ?? null));
  // Hai nam đồng hạng 2 cùng nhận giải Top 2, người kế tiếp là hạng 4 nên không có giải.
  assert.deepEqual(ids(rows, "d1"), ["m1", "m2", "f1", "m2", null, null, null]);
  // Chênh một phần trăm giây là khác hạng.
  const close = ["00:20:00.10", "00:20:00.11", "00:20:00.11"].map((totalTime) => ({ gender: "Male", totalTime }));
  assert.deepEqual(ids(close, "d1"), ["m1", "m2", "m2"]);
  assert.deepEqual(ids(rows, "d3"), Array(7).fill(null));
  assert.deepEqual(plain(prizes.prizesForLeaderboard(rows.slice(0, 1), null, "d1")), [null]);
});
