import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

function loadTsModule(filePath, mocks = {}) {
  const source = fs.readFileSync(filePath, "utf8");
  const code = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const module = { exports: {} };
  const require = (specifier) => {
    if (specifier in mocks) return mocks[specifier];
    throw new Error(`Unexpected import: ${specifier}`);
  };
  vm.runInNewContext(code, { exports: module.exports, module, require, Date, Math, Number, String, Array, Object, Set, Map, JSON });
  return module.exports;
}

const form = loadTsModule(
  "src/app/(organizer)/organizer/events/[id]/profile/distances/distances-form.ts",
  {
    "@/lib/distance-types": { normalizeDistanceType: (t) => t || "OTHER" },
    "@/lib/event-lifecycle": { todayYmdLocal: () => "2027-01-15" },
    "../_shared": { timeOnlyToInput: (t) => (t ? t.slice(0, 5) : "") },
  }
);

const {
  extractRegistrationDateWindow,
  getPriceTypeDateError,
  validateDistanceRows,
} = form;

// VN 2027-02-01 08:00 (+07) → 2027-02-01T01:00:00Z
// VN 2027-03-31 23:00 (+07) → 2027-03-31T16:00:00Z
const windowFebMar = extractRegistrationDateWindow(
  "2027-02-01T01:00:00.000Z",
  "2027-03-31T16:00:00.000Z"
);

test("extractRegistrationDateWindow parses Vietnam calendar dates and rejects incomplete windows", () => {
  assert.deepEqual({ ...windowFebMar }, { from: "2027-02-01", to: "2027-03-31" });
  assert.equal(extractRegistrationDateWindow("2027-02-01T01:00:00.000Z", null), null);
  assert.equal(extractRegistrationDateWindow(null, "2027-03-31T16:00:00.000Z"), null);
  assert.equal(extractRegistrationDateWindow("2027-04-01T01:00:00.000Z", "2027-03-31T16:00:00.000Z"), null);
});

test("getPriceTypeDateError blocks setup when registration window is missing", () => {
  const regular = { key: "regular", name: "Regular", dateFrom: "2027-02-10", dateTo: "2027-03-01", price: "500000" };
  const err = getPriceTypeDateError(regular, regular, false, null, "2027-01-15");
  assert.ok(err && err.includes("thời điểm mở và đóng đăng ký"));
});

test("getPriceTypeDateError rejects dates outside registration window and accepts dates inside", () => {
  const regular = { key: "regular", name: "Regular", dateFrom: "2027-02-16", dateTo: "2027-03-20", price: "500000" };
  const earlyBeforeOpen = { key: "early_bird", name: "Early Bird", dateFrom: "2027-01-31", dateTo: "2027-02-15", price: "350000" };
  const lateAfterClose = { key: "late", name: "Late", dateFrom: "2027-03-21", dateTo: "2027-04-01", price: "650000" };
  const validEarly = { key: "early_bird", name: "Early Bird", dateFrom: "2027-02-01", dateTo: "2027-02-15", price: "350000" };
  const validLate = { key: "late", name: "Late", dateFrom: "2027-03-21", dateTo: "2027-03-31", price: "650000" };

  assert.ok(getPriceTypeDateError(earlyBeforeOpen, regular, true, windowFebMar, "2027-01-15")?.includes("trước ngày mở đăng ký"));
  assert.ok(getPriceTypeDateError(lateAfterClose, regular, true, windowFebMar, "2027-01-15")?.includes("sau ngày đóng đăng ký"));
  assert.equal(getPriceTypeDateError(regular, regular, true, windowFebMar, "2027-01-15"), null);
  assert.equal(getPriceTypeDateError(validEarly, regular, true, windowFebMar, "2027-01-15"), null);
  assert.equal(getPriceTypeDateError(validLate, regular, true, windowFebMar, "2027-01-15"), null);
});

test("validateDistanceRows enforces registration window before saving", () => {
  const rows = [
    {
      rowKey: "slot-10KM",
      type: "10KM",
      distanceKm: "10",
      kmLocked: true,
      selected: true,
      name: "10K",
      capacity: "100",
      registeredCount: 0,
      startAt: "06:00",
      endAt: "09:00",
      types: [
        { key: "regular", name: "Regular", dateFrom: "2027-02-16", dateTo: "2027-03-31", price: "500000" },
        { key: "early_bird", name: "Early Bird", dateFrom: "2027-02-01", dateTo: "2027-02-15", price: "350000" },
      ],
    },
  ];

  assert.ok(validateDistanceRows(rows, 200, null, "2027-01-15")?.includes("thời điểm mở và đóng đăng ký"));
  assert.equal(validateDistanceRows(rows, 200, windowFebMar, "2027-01-15"), null);
});
