import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import * as jsxRuntime from "react/jsx-runtime";

function nodes(node) {
  if (!node || typeof node !== "object") return [];
  if (Array.isArray(node)) return node.flatMap(nodes);
  return [node, ...nodes(node.props?.children)];
}
function text(node) {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(text).join("");
  return node && typeof node === "object" ? text(node.props?.children) : "";
}
test("the opening action opens one distance before creation and never reschedules the race", async () => {
  const values = [];
  let cursor = 0;
  const calls = [];
  const windows = closesAtLocal => ({ closesAtLocal: "2026-12-30T23:00", distances: [
    { distanceId: "other", opensAtLocal: "2026-12-30T20:00", closesAtLocal: "2026-12-30T23:00", startedAtUtc: null },
    { distanceId: "distance", opensAtLocal: "2026-12-30T07:00", closesAtLocal, startedAtUtc: null },
  ] });
  const react = {
    useState(initial) {
      const i = cursor++;
      if (!(i in values)) values[i] = i === 0 ? { eligibleCount: 1, eligibleRunnerCount: 1, courseReady: true } : i === 2 ? false : initial;
      return [values[i], next => { values[i] = typeof next === "function" ? next(values[i]) : next; }];
    },
    useRef(initial) { const i = cursor++; values[i] ??= { current: initial }; return values[i]; },
    useCallback: f => f, useMemo: f => f(), useEffect() {},
  };
  const snapshot = { runId: "run", generation: 1, version: 1, phase: "Ready", mode: "Standard",
    athletes: [], ranking: [], checkpoints: [], checkpointLeaders: [], log: [], polyline: [], decisions: [] };
  const code = ts.transpileModule(fs.readFileSync("src/components/organizer/race-map/RaceSimulator.tsx", "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText;
  const dependencies = {
    react, "react/jsx-runtime": jsxRuntime, "next/dynamic": () => () => null,
    "lucide-react": new Proxy({}, { get: () => () => null }),
    "@/api/simulation": {
      ORGANIZER_SIMULATION_MODE: "CheckInAtCreation", formatSimClock: () => "00:00",
      createSimulationRun: async (...args) => { calls.push(["create", ...args]); return snapshot; },
      openSimulationCheckIn: () => assert.fail("must not reschedule the race"),
      setSimulationStartNow: () => assert.fail("must not change the start time"),
    },
    "@/api/kit-pickup": {
      getKitPickup: async () => windows("2026-12-30T08:00"),
      openSimulationRunnerCheckIn: async (...ids) => { calls.push(["open", ...ids]); return windows("2026-12-30T09:00"); },
    },
    "@/components/organizer/race-map/CourseContext": { useCourse: () => ({ eventId: "race", selectedDistanceId: "distance", applied: { distanceKm: 10, polyline: [], checkpoints: [] } }) },
    "@/components/organizer/race-map/SimulationDqReviews": () => null,
    "@/hooks/useSimulationHub": { useSimulationHub: () => ({ joinRun: async () => {}, leaveRun: async () => {} }) },
    "@/lib/race-map/map-colors": {},
    "@/lib/toast": { toastError: e => assert.fail(e.message), toastInfo() {}, toastSuccess() {} },
    "@/components/ui/dialog": new Proxy({}, { get: () => () => null }),
    "@/components/ui/button": { Button: () => null },
    "./SimulationModeChoice": { default: () => null, simulationModeLabel: () => "Toàn bộ VĐV" },
  };
  let accept = false;
  const confirmations = [];
  const exports = {};
  vm.runInNewContext(code, { exports, require(id) {
    assert.ok(id in dependencies, `Unexpected dependency: ${id}`); return dependencies[id];
  }, window: { confirm: message => { confirmations.push(message); return accept; } } });
  const render = () => { cursor = 0; return exports.default(); };
  const buttons = tree => nodes(tree).filter(node => node.type === "button");
  const open = tree => buttons(tree).find(node => text(node).includes("Mở check-in VĐV & nhân sự"));
  let tree = render();
  open(tree).props.onClick();
  await new Promise(setImmediate);
  assert.equal(calls.length, 0);
  assert.match(confirmations[0], /60 phút/);
  assert.match(confirmations[0], /Không đổi ngày giải hay giờ xuất phát/);
  assert.match(confirmations[0], /Các cự ly khác giữ nguyên khung check-in/);
  assert.match(confirmations[0], /2026-12-30 07:00 đến 2026-12-30 08:00/);
  accept = true;
  open(render()).props.onClick();
  await new Promise(setImmediate);
  assert.deepEqual(calls, [["open", "race", "distance"]]);
  tree = render();
  assert.match(text(tree), /Giờ đóng check-in của cự ly & nhân sự: 2026-12-30 09:00/);
  buttons(tree).find(node => text(node).includes("Tạo lượt theo check-in")).props.onClick();
  await new Promise(setImmediate);
  tree = render();
  assert.equal(open(tree), undefined);
  assert.equal(buttons(tree).some(node => text(node).trim() === "Mở check-in"), false);
  assert.equal(calls[1][0], "create");
});
