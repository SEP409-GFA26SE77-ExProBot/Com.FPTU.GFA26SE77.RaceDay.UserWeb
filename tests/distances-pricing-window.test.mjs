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

const distanceTypes = loadTsModule("src/lib/distance-types.ts");
const form = loadTsModule(
  "src/app/(organizer)/organizer/events/[id]/profile/distances/distances-form.ts",
  {
    "@/lib/distance-types": distanceTypes,
    "@/lib/event-lifecycle": { todayYmdLocal: () => "2027-01-15" },
    "../_shared": { timeOnlyToInput: (t) => (t ? t.slice(0, 5) : "") },
  }
);

const {
  buildDistancesPayload,
  createDistanceRows,
  describeBibRangeChanges,
  extractEventDays,
  extractRegistrationDateWindow,
  getPriceTypeDateError,
  pickDistanceEndDate,
  pickDistanceStartDate,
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
  assert.ok(err && err.includes("ngày mở đăng ký"));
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

  assert.ok(validateDistanceRows(rows, 200, null, "2027-01-15")?.includes("ngày mở đăng ký"));
  assert.equal(validateDistanceRows(rows, 200, windowFebMar, "2027-01-15"), null);
});

// Giải hai ngày 10 và 11/04/2027, dữ liệu như BE trả về.
const twoDays = extractEventDays("2027-04-10", "2027-04-11");
const savedDistance = (patch = {}) => ({
  id: "d1", name: "10K", type: "10KM", distanceKm: 10, capacity: 100, registeredCount: 0, basePrice: 500000,
  currency: "VND", startAt: "20:00:00", endAt: "23:00:00", startDate: null, endDate: null, ...patch,
});
const rowOf = (patch) => createDistanceRows({ distances: [savedDistance(patch)] }, "2027-04-10").find((r) => r.selected);
const errorOf = (row, days = twoDays) => validateDistanceRows([row], 200, windowFebMar, "2027-01-15", days);

test("extractEventDays treats a missing or earlier end date as a one-day event", () => {
  assert.deepEqual({ ...twoDays }, { from: "2027-04-10", to: "2027-04-11" });
  assert.equal(extractEventDays("2027-04-10", null).to, "2027-04-10");
  assert.equal(extractEventDays("2027-04-10", "2027-04-09").to, "2027-04-10");
  assert.equal(extractEventDays("", "2027-04-11"), null);
});

test("a distance keeps its own days inside the event days", () => {
  assert.equal(errorOf(rowOf()), null);
  assert.equal(errorOf(rowOf({ startDate: "2027-04-11" })), null);
  assert.match(errorOf(rowOf({ startDate: "2027-04-12" })), /trong ngày của giải \(10\/04\/2027 – 11\/04\/2027\)/);
  assert.match(errorOf(rowOf({ endDate: "2027-04-12" })), /trong ngày của giải/);
  assert.match(errorOf(rowOf({ startDate: "2027-04-11", endDate: "2027-04-10" })), /không được trước ngày xuất phát/);
});

test("a cut-off after midnight needs the next day as its cut-off date", () => {
  const overnight = { startAt: "22:00:00", endAt: "01:00:00" };
  assert.equal(errorOf(rowOf({ ...overnight, endDate: "2027-04-11" })), null);
  assert.match(errorOf({ ...rowOf(overnight), endDate: "" }), /ít nhất 30 phút/);
  // Giả lập lưu cut-off qua nửa đêm mà không có ngày riêng: form điền sẵn hôm sau.
  assert.equal(rowOf(overnight).endDate, "2027-04-11");
  assert.equal(rowOf({ ...overnight, startDate: "2027-04-11" }).endDate, "2027-04-12");
});

test("picking the event day clears the own date, and a later start pushes an earlier cut-off date", () => {
  const row = { startDate: "", endDate: "2027-04-11" };
  assert.deepEqual({ ...pickDistanceStartDate(row, twoDays, "2027-04-11") }, { startDate: "2027-04-11", endDate: "" });
  assert.deepEqual({ ...pickDistanceStartDate(row, twoDays, "2027-04-10") }, { startDate: "", endDate: "2027-04-11" });
  assert.deepEqual({ ...pickDistanceEndDate(row, twoDays, "2027-04-10") }, { endDate: "" });
  assert.deepEqual({ ...pickDistanceEndDate({ startDate: "2027-04-11", endDate: "" }, twoDays, "2027-04-10") }, { endDate: "2027-04-10" });
});

test("the payload sends own days, or null to follow the event", () => {
  const datesOf = (row) => {
    const { startDate, endDate } = buildDistancesPayload([row]).distances[0];
    return { startDate, endDate };
  };
  assert.deepEqual(datesOf(rowOf()), { startDate: null, endDate: null });
  assert.deepEqual(datesOf(rowOf({ startDate: "2027-04-11", endDate: "2027-04-12" })), { startDate: "2027-04-11", endDate: "2027-04-12" });
  assert.deepEqual(datesOf(rowOf({ endAt: null, endDate: "2027-04-11" })), { startDate: null, endDate: null });
});

test("the last BIB number follows the capacity", () => {
  assert.equal(distanceTypes.bibRangeEndFor("1", 100), "100");
  assert.equal(distanceTypes.bibRangeEndFor("0101", 150), "250");
  assert.equal(distanceTypes.bibRangeEndFor("", 100), "");
});

test("saving distances tells which BIB ranges moved or were cleared", () => {
  const range = (id, start, end) => savedDistance({ id, name: id, bibPrefix: "10", bibRangeStart: start, bibRangeEnd: end });
  const before = [range("a", 1, 100), range("b", 101, 200), range("c", 201, 300), savedDistance({ id: "d" })];
  assert.equal(describeBibRangeChanges(before, before), null);
  const message = describeBibRangeChanges(before, [
    range("a", 1, 150), range("b", 151, 250), range("c", null, null), savedDistance({ id: "d" }),
  ]);
  assert.match(message, /«a» 100001 – 100150, «b» 100151 – 100250/);
  assert.match(message, /Dải BIB của «c» không còn đủ số tới 9999/);
  assert.doesNotMatch(message, /«d»/);
});
