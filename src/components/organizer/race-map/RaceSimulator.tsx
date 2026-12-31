"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flag,
  Loader2,
  DoorOpen,
  Pause,
  Play,
  RotateCcw,
  Save,
  Siren,
  Trophy,
} from "lucide-react";
import {
  bibMapKey,
  commitSimulationRun,
  createSimulationRun,
  formatResultTime,
  formatSimClock,
  getExcludedSimulationParticipants,
  getSimulationPreview,
  getSimulationSnapshot,
  markAthleteDnf,
  markAthleteSos,
  newSimulationRun,
  ORGANIZER_SIMULATION_MODE,
  pauseSimulationRun,
  resetSimulationRun,
  resumeSimulationRun,
  setAthleteSpeed,
  setSimulationPlayback,
  setSimulationStartNow,
  startSimulationRun,
  type SimulationAthleteDto,
  type SimulationPreviewDto,
  type SimulationSnapshotDto,
  type OrganizerSimulationMode,
} from "@/api/simulation";
import { getKitPickup, openSimulationRunnerCheckIn, type DistanceCheckInWindow, type KitPickupInfo } from "@/api/kit-pickup";
import { useCourse } from "@/components/organizer/race-map/CourseContext";
import SimulationDqReviews from "@/components/organizer/race-map/SimulationDqReviews";
import { useSimulationHub } from "@/hooks/useSimulationHub";
import { checkpointDotClass } from "@/lib/race-map/map-colors";
import type { RunnerLive } from "@/lib/race-map/timing";
import { toastError, toastInfo, toastSuccess } from "@/lib/toast";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import SimulationModeChoice, { simulationModeLabel } from "./SimulationModeChoice";

const MapView = dynamic(() => import("@/components/organizer/race-map/MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center rounded-xl bg-slate-800 text-sm text-slate-400">
      Đang tải bản đồ OSM…
    </div>
  ),
});

function ExcludedParticipants({ runId }: { runId: string }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<Awaited<ReturnType<typeof getExcludedSimulationParticipants>> | null>(null);
  const [error, setError] = useState(false);
  const pageSize = 10;

  useEffect(() => {
    let current = true;
    getExcludedSimulationParticipants(runId, page, pageSize)
      .then((data) => { if (current) setResult(data); })
      .catch(() => { if (current) setError(true); });
    return () => { current = false; };
  }, [runId, page]);

  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-semibold">VĐV không đủ điều kiện</summary>
      {error ? <p>Không tải được danh sách.</p> : result ? (
        <>
          <ul className="space-y-1 py-2">
            {result.items.map((row) => (
              <li key={row.registrationId}>{row.bib} · {row.name} · {row.exclusionReason}</li>
            ))}
          </ul>
          <ListPager page={page - 1} totalPages={Math.ceil(result.total / pageSize)}
            total={result.total} pageSize={pageSize} onPage={(next) => setPage(next + 1)} />
        </>
      ) : <p>Đang tải danh sách…</p>}
    </details>
  );
}

function checkInWindowOf(info: KitPickupInfo, distanceId: string): DistanceCheckInWindow | null {
  return info.distances.find((d) => d.distanceId === distanceId) ?? null;
}

const ATHLETE_PAGE_SIZE = 10;
const RANKING_PAGE_SIZE = 10;
const PLAYBACK_RATES = [1, 5, 20, 60] as const;

function ListPager({
  page,
  totalPages,
  total,
  pageSize,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPage: (p: number) => void;
}) {
  if (total <= pageSize) return null;
  const from = page * pageSize + 1;
  const to = Math.min(total, (page + 1) * pageSize);
  return (
    <div className="flex items-center justify-between gap-2 pt-1 text-[10px] text-muted-foreground">
      <span className="tabular-nums">
        {from}–{to} / {total}
      </span>
      <div className="flex items-center gap-1">
        <button
          type="button"
          disabled={page <= 0}
          onClick={() => onPage(page - 1)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-background disabled:opacity-40"
          aria-label="Trang trước"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
        </button>
        <span className="min-w-[4.5rem] text-center tabular-nums">
          Trang {page + 1}/{totalPages}
        </span>
        <button
          type="button"
          disabled={page >= totalPages - 1}
          onClick={() => onPage(page + 1)}
          className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-border bg-background disabled:opacity-40"
          aria-label="Trang sau"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

function athleteToLive(
  athletes: SimulationAthleteDto[],
  focusRegistrationId: string | null
): RunnerLive[] {
  return athletes.map((a, index) => {
    const bibNum = bibMapKey(a.bib, index);
    let status: RunnerLive["status"] = "waiting";
    if (a.motion === "Finished") status = "finished";
    else if (a.motion === "Dnf" || a.motion === "Dns" || a.motion === "Dq" || a.sos) status = "flagged";
    else if (a.courseKm > 0) status = "running";
    return {
      bib: bibNum,
      chipId: a.chipId,
      name: a.fullName,
      gender: "Nam",
      speedKmh: a.speedKmh,
      startOffsetSec: 0,
      courseKm: a.courseKm,
      status,
      finishSec: a.resultSeconds ?? undefined,
      splits: Object.fromEntries(
        (a.splits ?? []).map((s) => [s.checkpointId, s.simSeconds])
      ),
      // stash for UI selection via focus
      ...(focusRegistrationId === a.registrationId ? {} : {}),
    };
  });
}

export default function RaceSimulator() {
  const { eventId, selectedDistanceId, applied } = useCourse();
  const distanceId = selectedDistanceId;

  const [preview, setPreview] = useState<SimulationPreviewDto | null>(null);
  const [snapshot, setSnapshot] = useState<SimulationSnapshotDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [creationMode, setCreationMode] = useState<OrganizerSimulationMode>(ORGANIZER_SIMULATION_MODE);
  const [newRunOpen, setNewRunOpen] = useState(false);
  const [realtimeReady, setRealtimeReady] = useState(false);
  const [selectedRegistrationId, setSelectedRegistrationId] = useState<
    string | null
  >(null);
  const [athletePage, setAthletePage] = useState(0);
  const [rankingPage, setRankingPage] = useState(0);
  const [runnerCheckIn, setRunnerCheckIn] = useState<DistanceCheckInWindow | null>(null);
  const cursorRef = useRef<{ runId: string; generation: number; version: number } | null>(
    null
  );

  const applySnapshot = useCallback((snap: SimulationSnapshotDto) => {
    const cur = cursorRef.current;
    if (
      cur &&
      cur.runId === snap.runId &&
      (snap.generation < cur.generation ||
        (snap.generation === cur.generation && snap.version <= cur.version))
    ) {
      return;
    }
    cursorRef.current = {
      runId: snap.runId,
      generation: snap.generation,
      version: snap.version,
    };
    setSnapshot(snap);
    setSelectedRegistrationId((prev) => {
      if (prev && snap.athletes.some((a) => a.registrationId === prev)) {
        return prev;
      }
      return snap.athletes[0]?.registrationId ?? null;
    });
  }, []);

  useEffect(() => {
    const offline = () => setRealtimeReady(false);
    const online = async () => {
      const current = cursorRef.current;
      if (!current) return;
      try {
        const fresh = await getSimulationSnapshot(current.runId);
        if (!navigator.onLine || cursorRef.current?.runId !== fresh.runId || cursorRef.current.generation !== fresh.generation) return;
        applySnapshot(fresh);
        setRealtimeReady(true);
      } catch (e) {
        toastError(e, "Chưa nhận được dữ liệu mới sau khi kết nối lại.");
      }
    };
    window.addEventListener("offline", offline);
    window.addEventListener("online", online);
    return () => {
      window.removeEventListener("offline", offline);
      window.removeEventListener("online", online);
    };
  }, [applySnapshot]);

  const { joinRun, leaveRun } = useSimulationHub({
    onSnapshot: (snap) => {
      setRealtimeReady(true);
      applySnapshot(snap);
    },
    onRunReplaced: (notice) => {
      setRealtimeReady(false);
      void (async () => {
        try {
          await leaveRun(notice.previousRunId);
          const next = await getSimulationSnapshot(notice.runId);
          applySnapshot(next);
          await joinRun(notice.runId);
          toastInfo("Lượt giả lập đã được thay (reset/new).");
        } catch (e) {
          toastError(e, "Không chuyển sang lượt mới.");
        }
      })();
    },
    onError: (message) => toastError(message),
    onStatus: (status) => {
      if (status === "Đang kết nối lại hub…" || status === "Hub đã đóng.") setRealtimeReady(false);
    },
  });

  const loadPreview = useCallback(async (mode: OrganizerSimulationMode = creationMode) => {
    if (!eventId || !distanceId) return;
    setLoading(true);
    setRealtimeReady(false);
    try {
      const p = await getSimulationPreview(eventId, distanceId, mode);
      setPreview(p);
      if (p.activeRunId) {
        const snap = await getSimulationSnapshot(p.activeRunId);
        applySnapshot(snap);
        await joinRun(p.activeRunId);
      } else {
        setSnapshot(null);
        cursorRef.current = null;
      }
    } catch (e) {
      setPreview(null);
      setSnapshot(null);
      toastError(e, "Không tải giả lập (cần bật Simulation__Enabled trên API).");
    } finally {
      setLoading(false);
    }
  }, [eventId, distanceId, applySnapshot, joinRun, creationMode]);

  useEffect(() => {
    void loadPreview();
    return () => {
      void leaveRun();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- remount theo cự ly
  }, [eventId, distanceId]);

  const athletes = snapshot?.athletes ?? [];
  const ranking = snapshot?.ranking ?? [];
  const phase = snapshot?.phase ?? null;
  const pendingDqCount = (snapshot?.decisions ?? []).filter((d) => d.status === "DQ" && d.resolution === "Pending").length;
  const selected =
    athletes.find((a) => a.registrationId === selectedRegistrationId) ??
    athletes[0] ??
    null;

  const liveForMap = useMemo(
    () => athleteToLive(athletes.filter((athlete) => !athlete.automaticDns), selectedRegistrationId),
    [athletes, selectedRegistrationId]
  );
  const focusBib = selected
    ? bibMapKey(
        selected.bib,
        athletes.findIndex((a) => a.registrationId === selected.registrationId)
      )
    : undefined;

  const athletePages = Math.max(1, Math.ceil(athletes.length / ATHLETE_PAGE_SIZE));
  const rankingPages = Math.max(1, Math.ceil(ranking.length / RANKING_PAGE_SIZE));
  const pagedAthletes = athletes.slice(
    athletePage * ATHLETE_PAGE_SIZE,
    athletePage * ATHLETE_PAGE_SIZE + ATHLETE_PAGE_SIZE
  );
  const pagedRanking = ranking.slice(
    rankingPage * RANKING_PAGE_SIZE,
    rankingPage * RANKING_PAGE_SIZE + RANKING_PAGE_SIZE
  );

  useEffect(() => {
    setAthletePage((p) => Math.min(p, athletePages - 1));
  }, [athletePages]);
  useEffect(() => {
    setRankingPage((p) => Math.min(p, rankingPages - 1));
  }, [rankingPages]);

  const eligibleCount = preview?.eligibleCount ?? 0;

  const runAction = async (
    label: string,
    fn: () => Promise<SimulationSnapshotDto>
  ) => {
    setBusy(true);
    try {
      const snap = await fn();
      applySnapshot(snap);
      if (snap.runId) await joinRun(snap.runId);
    } catch (e) {
      toastError(e, `${label} thất bại.`);
    } finally {
      setBusy(false);
    }
  };

  const onCreateRun = async () => {
    if (!eventId || !distanceId) return;
    setBusy(true);
    try {
      const snap = snapshot
        ? await newSimulationRun(snapshot.runId, { confirmDiscard: snapshot.discardRequired, mode: creationMode })
        : await createSimulationRun(eventId, distanceId, { mode: creationMode });
      applySnapshot(snap);
      setNewRunOpen(false);
      await joinRun(snap.runId);
      toastSuccess(`Đã tạo lượt · ${simulationModeLabel(snap.mode)} · ${snap.athletes.length} VĐV.`);
    } catch (e) {
      toastError(e, "Tạo lượt thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const onStart = async () => {
    if (!snapshot) return;
    if (phase === "Paused") {
      await runAction("Tiếp tục", () => resumeSimulationRun(snapshot.runId));
      return;
    }
    if (phase === "Ready") {
      await runAction("Xuất phát", () => startSimulationRun(snapshot.runId));
    }
  };

  const onPause = async () => {
    if (!snapshot || phase !== "Running") return;
    await runAction("Tạm dừng", () => pauseSimulationRun(snapshot.runId));
  };

  const onPlayback = async (rate: number) => {
    if (!snapshot) return;
    await runAction("Tốc độ phát", () =>
      setSimulationPlayback(snapshot.runId, rate)
    );
  };

  const onReset = async () => {
    if (!snapshot) return;
    const needConfirm = snapshot.discardRequired;
    if (
      needConfirm &&
      !window.confirm(
        "Lượt đã có kết quả nháp chưa ghi. Reset sẽ bỏ kết quả nháp. Tiếp tục?"
      )
    ) {
      return;
    }
    await runAction("Reset", () =>
      resetSimulationRun(snapshot.runId, needConfirm)
    );
  };

  const onStartNow = async () => {
    if (!eventId || !distanceId) return;
    if (
      !window.confirm(
        "Đặt giờ xuất phát của cự ly này là bây giờ (giờ Việt Nam)? Cut-off tính theo cự ly (5 km: 2 tiếng, 10 km: 3 tiếng, 21 km: 4 tiếng, 42 km: 6 tiếng). Các cự ly khác giữ nguyên ngày giờ và khung check-in; giải chưa duyệt thì ngày của cả giải dời theo. Đăng ký của cả giải sẽ được đóng và giải chuyển sang đang chạy. VĐV của cự ly này chưa check-in sẽ bị ghi DNS ngay và cự ly không nhận check-in nữa, kể cả khi khung giờ check-in còn mở. Không hoàn tác được DNS."
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await setSimulationStartNow(eventId, distanceId);
      toastSuccess(
        `Đã đặt giờ xuất phát ${res.startAt} ngày ${res.eventDate.split("-").reverse().join("/")} (giờ Việt Nam).` +
          (res.endAt
            ? ` Cut-off lúc ${res.endAt}${res.endDate ? ` ngày ${res.endDate.split("-").reverse().join("/")}` : ""}: broom wagon chưa tới đích thì cự ly tự kết thúc lúc đó.`
            : "") +
          (res.dnsCount ? ` Đã ghi DNS ${res.dnsCount} VĐV chưa check-in.` : "")
      );
      // Danh sách đủ điều kiện chạy giả lập vừa đổi.
      if (!snapshot) void loadPreview();
    } catch (e) {
      toastError(e, "Không đặt được giờ xuất phát.");
    } finally {
      setBusy(false);
    }
  };

  const onOpenRunnerCheckIn = async () => {
    if (!eventId || !distanceId) return;
    setBusy(true);
    try {
      const current = checkInWindowOf(await getKitPickup(eventId), distanceId);
      const oldWindow = current?.opensAtLocal && current.closesAtLocal
        ? `\nKhung hiện tại của cự ly: ${current.opensAtLocal.replace("T", " ")} đến ${current.closesAtLocal.replace("T", " ")}.`
        : "";
      const reopened = current?.startedAtUtc ? " Cự ly này đã xuất phát, mở lại thì nhận check-in cho lượt mới." : "";
      if (!window.confirm(`Mở check-in VĐV của cự ly này và điểm danh nhân sự trong 60 phút từ bây giờ (giờ Việt Nam)? Các cự ly khác giữ nguyên khung check-in. Đăng ký của cả giải sẽ được đóng. Không đổi ngày giải hay giờ xuất phát.${reopened}${oldWindow}`)) return;
      const opened = checkInWindowOf(await openSimulationRunnerCheckIn(eventId, distanceId), distanceId);
      setRunnerCheckIn(opened);
      toastSuccess(`Đã đóng đăng ký, mở check-in VĐV của cự ly & nhân sự đến ${opened?.closesAtLocal?.replace("T", " ")} (giờ Việt Nam). Mở QR tại Quản lý nhân sự để staff điểm danh trước.`);
    } catch (e) {
      toastError(e, "Không mở được check-in VĐV và nhân sự.");
    } finally {
      setBusy(false);
    }
  };

  const onNewRun = () => {
    if (!snapshot) return;
    setCreationMode(snapshot.mode === "Standard" ? "Standard" : ORGANIZER_SIMULATION_MODE);
    setNewRunOpen(true);
  };

  const onCommit = async () => {
    if (!snapshot || snapshot.phase !== "Finished" || pendingDqCount > 0 || !realtimeReady) return;
    if (
      !window.confirm(
        "Ghi kết quả của lượt này lên server? Ghi xong thì cự ly kết thúc: VĐV đã xuất phát mà không có kết quả thành DNF, VĐV chưa xuất phát thành DNS. Không hoàn tác được."
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const res = await commitSimulationRun(snapshot.runId);
      applySnapshot(res.snapshot);
      if (!res.accepted) {
        toastError(res.refusalReason || "Commit bị từ chối.");
        return;
      }
      const ok = res.items.filter((i) => i.outcome === "CommittedThisRun").length;
      const skipped = res.items.length - ok;
      // Khớp BE: cự ly chỉ kết thúc khi đã ghi được kết quả và không còn dòng nào cần ghi lại.
      const distanceFinished =
        ok > 0 && !res.items.some((i) => i.outcome === "Retryable" || i.outcome === "Unknown");
      toastSuccess(
        `Đã ghi ${ok} kết quả lên server` +
          (skipped ? ` · ${skipped} bỏ qua/retry` : "") +
          (distanceFinished
            ? ". Cự ly đã kết thúc, VĐV chưa có kết quả đã được ghi DNF hoặc DNS. Giải kết thúc khi mọi cự ly có VĐV đều kết thúc."
            : ". Cự ly chưa kết thúc vì còn kết quả chưa ghi được.")
      );
    } catch (e) {
      toastError(e, "Ghi kết quả thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const onSpeedSelected = async (kmh: number) => {
    if (!snapshot || !selected) return;
    await runAction("Đổi tốc độ", () =>
      setAthleteSpeed(snapshot.runId, selected.registrationId, kmh)
    );
  };

  const onSos = async () => {
    if (!snapshot || !selected) return;
    await runAction("SOS", () =>
      markAthleteSos(snapshot.runId, selected.registrationId)
    );
    toastInfo("SOS chỉ gắn cờ trên lượt giả lập — không tạo SOS thiết bị.");
  };

  const onDnf = async () => {
    if (!snapshot || !selected) return;
    await runAction("DNF", () =>
      markAthleteDnf(snapshot.runId, selected.registrationId)
    );
  };

  const panel = "rounded-xl border border-border/60 bg-card shadow-sm";
  const polyline = snapshot?.polyline?.length
    ? snapshot.polyline
    : preview?.polyline?.length
      ? preview.polyline
      : applied.polyline;
  const checkpoints = snapshot?.checkpoints?.length
    ? snapshot.checkpoints
    : preview?.checkpoints?.length
      ? preview.checkpoints
      : applied.checkpoints;
  const distanceKm =
    snapshot?.distanceKm || preview?.distanceKm || applied.distanceKm;

  if (!distanceId) {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
        Chọn cự ly để giả lập.
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-orange-500" />
        Đang tải preview giả lập…
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col gap-2 text-foreground">
      {!snapshot ? (
        <div className={`${panel} flex flex-wrap items-center gap-3 p-4`}>
          <div className="w-full text-sm">
            <p className="font-bold text-foreground">Chưa có lượt giả lập</p>
            <p className="text-xs text-muted-foreground">
              Chỉ lấy VĐV đã duyệt hồ sơ, đã có BIB và chưa chạy / chưa có kết quả.
              {preview && !preview.courseReady
                ? ` Bản đồ cự ly: ${preview.courseError || "chưa sẵn sàng"}.`
                : ""}
            </p>
            <div className="my-3">
              <SimulationModeChoice value={creationMode} disabled={busy} onChange={(mode) => {
                setCreationMode(mode);
                void loadPreview(mode);
              }} />
            </div>
            <p className="mt-1 text-xs font-medium text-orange-600 tabular-nums">
              {eligibleCount === 0
                ? "Chưa có VĐV phù hợp — duyệt thêm đăng ký hoặc xóa kết quả cũ rồi thử lại."
                : creationMode === "Standard"
                  ? `Dự kiến ${preview?.eligibleRunnerCount ?? eligibleCount} VĐV được chạy, không cần check-in.`
                  : `Dự kiến ${preview?.eligibleRunnerCount ?? 0} được chạy · ${preview?.automaticDnsCount ?? 0} DNS · ${preview?.excludedCount ?? 0} không đủ điều kiện.`}
            </p>
            {runnerCheckIn && runnerCheckIn.distanceId === distanceId && (
              <p className="mt-1 text-xs">Giờ đóng check-in của cự ly & nhân sự: {runnerCheckIn.closesAtLocal?.replace("T", " ")} (giờ Việt Nam). QR điểm danh nằm trong Quản lý nhân sự.</p>
            )}
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void onOpenRunnerCheckIn()}
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-bold hover:bg-muted disabled:opacity-50"
          >
            <DoorOpen className="h-3.5 w-3.5" /> Mở check-in VĐV & nhân sự
          </button>
          <button type="button" disabled={busy} onClick={() => void loadPreview()} className="text-xs underline">
            Cập nhật danh sách
          </button>
          <button
            type="button"
            disabled={busy || false}
            onClick={() => void onStartNow()}
            title="Đặt giờ xuất phát của cự ly = bây giờ (giờ Việt Nam)"
            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            <Clock className="h-3.5 w-3.5" /> Xuất phát = bây giờ
          </button>
          <button
            type="button"
            disabled={
              busy ||
              preview?.courseReady === false ||
              eligibleCount === 0
            }
            onClick={() => void onCreateRun()}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
          >
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Flag className="h-3.5 w-3.5" />
            )}
            {creationMode === "Standard" ? "Tạo lượt toàn bộ VĐV" : "Tạo lượt theo check-in"}
          </button>
        </div>
      ) : null}

      {snapshot ? (
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-auto xl:grid-cols-[240px_1fr_240px]">
          <aside className="space-y-3">
            <div className={`${panel} space-y-3 p-4`}>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Flag className="h-4 w-4 text-orange-500" /> Vận động viên
              </h2>
              <div className="max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-border/50">
                <table className="w-full text-[11px]">
                  <thead className="sticky top-0 z-[1] bg-muted/95 text-muted-foreground backdrop-blur-sm">
                    <tr>
                      <th className="p-2 text-left">BIB</th>
                      <th className="p-2 text-left">Tên</th>
                      <th className="p-2 text-right">km</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedAthletes.map((a) => (
                      <tr
                        key={a.registrationId}
                        onClick={() =>
                          setSelectedRegistrationId(a.registrationId)
                        }
                        className={`cursor-pointer border-t border-border/40 hover:bg-orange-500/5 ${
                          selectedRegistrationId === a.registrationId
                            ? "bg-orange-500/10"
                            : ""
                        }`}
                      >
                        <td className="p-2 font-bold">{a.bib}</td>
                        <td className="p-2">
                          {a.fullName}
                          {a.sos ? " ·SOS" : ""}
                          {a.motion === "Dnf" ? " ·DNF" : ""}
                          {a.motion === "Dns" ? " ·DNS" : ""}
                          {a.motion === "Dq" ? " ·DQ" : ""}
                          {a.automaticDns && a.exclusionReason && (
                            <span className="block text-muted-foreground">{a.exclusionReason}</span>
                          )}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {a.courseKm.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ListPager
                page={athletePage}
                totalPages={athletePages}
                total={athletes.length}
                pageSize={ATHLETE_PAGE_SIZE}
                onPage={setAthletePage}
              />
              {!!snapshot.excludedCount && <ExcludedParticipants key={snapshot.runId} runId={snapshot.runId} />}
              <button type="button" disabled={busy} onClick={() => void onNewRun()} className="text-xs font-bold underline">
                Lượt mới
              </button>
              {selected && !selected.automaticDns ? (
                <label className="block space-y-1 text-xs">
                  <span className="text-muted-foreground">
                    Tốc độ BIB {selected.bib} (km/h) — thả chuột để điều chỉnh tốc độ
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={40}
                    step={0.1}
                    defaultValue={selected.speedKmh}
                    key={`${selected.registrationId}-${selected.speedKmh}`}
                    disabled={busy || phase === "Finished"}
                    onPointerUp={(e) =>
                      void onSpeedSelected(
                        Number((e.target as HTMLInputElement).value)
                      )
                    }
                    className="w-full accent-orange-500"
                  />
                  <span className="font-semibold tabular-nums text-orange-600">
                    {selected.speedKmh.toFixed(1)}
                  </span>
                </label>
              ) : null}
            </div>

            <div className={`${panel} space-y-2 p-4`}>
              <h2 className="flex items-center gap-2 text-sm font-bold">
                <Trophy className="h-4 w-4 text-orange-500" /> Ranking
              </h2>
              <ul className="max-h-56 space-y-1 overflow-y-auto overscroll-contain text-xs">
                {ranking.length === 0 ? (
                  <li className="text-muted-foreground">Chưa có kết quả.</li>
                ) : null}
                {pagedRanking.map((row) => (
                  <li
                    key={row.registrationId}
                    className="flex justify-between gap-2 rounded-lg bg-muted/40 px-2 py-1.5"
                  >
                    <span>
                      <span className="font-bold text-orange-600">
                        #{row.rank}
                      </span>{" "}
                      {row.bib} {row.fullName}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatResultTime(row.resultSeconds)}
                    </span>
                  </li>
                ))}
              </ul>
              <ListPager
                page={rankingPage}
                totalPages={rankingPages}
                total={ranking.length}
                pageSize={RANKING_PAGE_SIZE}
                onPage={setRankingPage}
              />
            </div>
          </aside>

          <main className="flex min-w-0 flex-col gap-3 xl:min-h-[640px]">
            <div className={`${panel} flex flex-wrap items-center gap-2 p-3`}>
              <button
                type="button"
                disabled={
                  busy ||
                  !phase ||
                  (phase !== "Ready" && phase !== "Paused")
                }
                onClick={() => void onStart()}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {phase === "Paused" ? "Tiếp tục" : "Bắt đầu"}
              </button>
              <button
                type="button"
                disabled={busy || phase !== "Running"}
                onClick={() => void onPause()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-muted disabled:opacity-50"
              >
                <Pause className="h-3.5 w-3.5" /> Tạm dừng
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onReset()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-muted disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
              <button
                type="button"
                disabled={busy || phase === "Running"}
                onClick={() => void onStartNow()}
                title="Đặt giờ xuất phát của cự ly = bây giờ (giờ Việt Nam)"
                className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-2 text-xs font-bold text-muted-foreground hover:bg-muted disabled:opacity-50"
              >
                <Clock className="h-3.5 w-3.5" /> Xuất phát = bây giờ
              </button>
              <button
                type="button"
                disabled={
                  busy ||
                  !realtimeReady ||
                  pendingDqCount > 0 ||
                  phase !== "Finished" ||
                  snapshot.commitState === "Committed" ||
                  snapshot.commitState === "Committing"
                }
                onClick={() => void onCommit()}
                className="inline-flex items-center gap-1.5 rounded-full border border-emerald-600/40 bg-emerald-600/10 px-3 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-600/15 disabled:opacity-50"
              >
                {busy && snapshot.commitState === "Committing" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5" />
                )}
                {snapshot.commitState === "Committed"
                  ? "Đã ghi kết quả"
                  : "Ghi kết quả"}
              </button>
              <SimulationDqReviews key={`${snapshot.runId}-${snapshot.generation}`} snapshot={snapshot} busy={busy}
                live={realtimeReady} onBusyChange={setBusy} onSnapshot={applySnapshot} />
              <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                Speed
                <select
                  value={snapshot.playbackRate}
                  disabled={busy}
                  onChange={(e) => void onPlayback(Number(e.target.value))}
                  className="rounded-lg border border-border bg-background px-2 py-1.5 text-foreground"
                >
                  {PLAYBACK_RATES.map((r) => (
                    <option key={r} value={r}>
                      {r}×
                    </option>
                  ))}
                </select>
              </label>
              <span className="font-mono text-sm tabular-nums text-orange-600">
                {formatSimClock(snapshot.simulatedSeconds)}
              </span>
            </div>

            <p className="px-1 text-sm text-muted-foreground">
              <span className="mb-1 block font-semibold text-foreground">Chế độ: {simulationModeLabel(snapshot.mode)}</span>
              {snapshot.commitState === "Committed"
                ? "Đã ghi kết quả chính thức, cự ly đã kết thúc. Reset không hoàn tác kết quả đã ghi."
                : snapshot.commitState === "Committing" || snapshot.commitState === "Partial"
                  ? "Lượt đang ghi hoặc đã ghi một phần kết quả. Quyết định đã khóa; reset không hoàn tác kết quả đã ghi."
                : pendingDqCount > 0
                ? `Còn ${pendingDqCount} báo cáo DQ chờ duyệt. Xử lý hết trước khi ghi kết quả.`
                : "Kết quả chưa được ghi chính thức cho đến khi bạn bấm Ghi kết quả. Có thể reset để thử lại trước khi ghi."}
            </p>

            <div
              className={`${panel} relative min-h-[360px] flex-1 overflow-hidden`}
            >
              <MapView
                key={`${snapshot.runId}-${snapshot.generation}`}
                live={liveForMap}
                focusBib={focusBib}
                polyline={polyline}
                checkpoints={checkpoints.map((c) => ({
                  id: c.id,
                  name: c.name,
                  km: c.km,
                  lat: c.lat,
                  lng: c.lng,
                  type:
                    c.type === "start" || c.type === "finish" || c.type === "aid"
                      ? c.type
                      : "cp",
                }))}
                distanceKm={distanceKm}
              />
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              <div className={`${panel} flex min-h-0 flex-col p-4`}>
                <h3 className="mb-2 shrink-0 text-sm font-bold">
                  Checkpoint leaders
                </h3>
                <div className="max-h-52 overflow-y-auto overscroll-contain">
                  <table className="w-full text-[11px]">
                    <thead className="sticky top-0 z-[1] bg-card text-muted-foreground">
                      <tr>
                        <th className="py-1 text-left">Điểm</th>
                        <th className="py-1 text-left">Leader</th>
                        <th className="py-1 text-right">Split</th>
                      </tr>
                    </thead>
                    <tbody>
                      {checkpoints.map((cp) => {
                        const lead = snapshot.checkpointLeaders.find(
                          (l) => l.checkpointId === cp.id
                        );
                        return (
                          <tr key={cp.id} className="border-t border-border/40">
                            <td className="py-1.5">
                              <span className="inline-flex items-center gap-1.5">
                                <span
                                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${checkpointDotClass(
                                    cp.type === "start" ||
                                      cp.type === "finish" ||
                                      cp.type === "aid"
                                      ? cp.type
                                      : "cp"
                                  )}`}
                                />
                                {cp.name}
                              </span>
                            </td>
                            <td className="py-1.5">
                              {lead ? `BIB ${lead.bib}` : "—"}
                            </td>
                            <td className="py-1.5 text-right tabular-nums">
                              {lead ? formatSimClock(lead.simSeconds) : "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className={`${panel} flex min-h-0 flex-col p-4`}>
                <h3 className="mb-2 shrink-0 text-sm font-bold">Nhật ký server</h3>
                <ul className="max-h-52 space-y-1 overflow-y-auto overscroll-contain font-mono text-[11px] text-muted-foreground">
                  {(snapshot.log ?? []).length === 0 ? (
                    <li>Chưa có log.</li>
                  ) : null}
                  {[...(snapshot.log ?? [])].reverse().map((l) => (
                    <li
                      key={l.sequence}
                      className={
                        l.kind === "FRAUD" || l.kind === "SOS"
                          ? "text-red-600"
                          : undefined
                      }
                    >
                      [{formatSimClock(l.simSeconds)}] {l.kind} · {l.subject}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </main>

          <aside className="space-y-3">
            <div className={`${panel} space-y-3 p-4`}>
              <h2 className="text-sm font-bold">Điều khiển VĐV</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy || !selected || selected.automaticDns || phase === "Finished"}
                  onClick={() => void onSos()}
                  className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2.5 py-1.5 text-[11px] font-bold text-white disabled:opacity-50"
                >
                  <Siren className="h-3.5 w-3.5" /> SOS
                </button>
                <button
                  type="button"
                  disabled={busy || !selected || selected.automaticDns || phase === "Finished"}
                  onClick={() => void onDnf()}
                  className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1.5 text-[11px] font-bold text-muted-foreground hover:bg-muted disabled:opacity-50"
                >
                  DNF
                </button>
              </div>
            </div>

            <div
              className={`${panel} space-y-2 border-red-500/20 bg-red-500/[0.04] p-4`}
            >
              <h2 className="flex items-center gap-2 text-sm font-bold text-red-700">
                <AlertTriangle className="h-4 w-4" /> Fraud / SOS
              </h2>
              <ul className="max-h-56 space-y-2 overflow-y-auto overscroll-contain text-[11px]">
                {athletes.filter((a) => a.sos || a.motion === "Dnf").length ===
                0 ? (
                  <li className="text-muted-foreground">Chưa có cảnh báo.</li>
                ) : null}
                {athletes
                  .filter((a) => a.sos || a.motion === "Dnf")
                  .map((a) => (
                    <li
                      key={a.registrationId}
                      className="rounded-lg border border-red-500/20 bg-card p-2"
                    >
                      <p className="font-bold text-red-700">
                        BIB {a.bib}
                        {a.sos ? " · SOS" : ""}
                        {a.motion === "Dnf" ? " · DNF" : ""}
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        {a.fullName}
                      </p>
                    </li>
                  ))}
                {(snapshot.log ?? [])
                  .filter((l) => l.kind === "FRAUD")
                  .slice(-8)
                  .reverse()
                  .map((l) => (
                    <li
                      key={`fraud-${l.sequence}`}
                      className="rounded-lg border border-red-500/20 bg-card p-2"
                    >
                      <p className="font-bold text-red-700">FRAUD</p>
                      <p className="mt-0.5 text-muted-foreground">{l.subject}</p>
                    </li>
                  ))}
              </ul>
            </div>
          </aside>
        </div>
      ) : null}
      <Dialog open={newRunOpen} onOpenChange={(open) => { if (!busy) setNewRunOpen(open); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl" showCloseButton={!busy}>
          <DialogHeader>
            <DialogTitle>Tạo lượt giả lập mới</DialogTitle>
            <DialogDescription>
              Chọn chế độ cho lượt mới. Chỉ lấy VĐV đã duyệt hồ sơ, có BIB và chưa chạy / chưa có kết quả.
            </DialogDescription>
          </DialogHeader>
          <SimulationModeChoice value={creationMode} onChange={setCreationMode} disabled={busy} />
          {snapshot?.discardRequired ? <p className="text-sm text-destructive">Tạo lượt mới sẽ bỏ kết quả nháp chưa ghi của lượt hiện tại.</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={busy} onClick={() => setNewRunOpen(false)}>Hủy</Button>
            <Button type="button" disabled={busy} onClick={() => void onCreateRun()}>
              {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : null}
              {busy ? "Đang tạo…" : creationMode === "Standard" ? "Tạo lượt toàn bộ VĐV" : "Tạo lượt theo check-in"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
