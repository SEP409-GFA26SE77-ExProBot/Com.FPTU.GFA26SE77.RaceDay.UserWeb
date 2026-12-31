/**
 * Organizer race simulation — REST qua BFF `/api/backend`.
 * Realtime vị trí: SignalR hub (xem `useSimulationHub`).
 */
import { notifyEventStatusChanged } from "@/api/events";
import api from "@/config/axios";

const SIM = "api/v1/simulation";
export const ORGANIZER_SIMULATION_MODE = "CheckInAtCreation";
export type OrganizerSimulationMode = typeof ORGANIZER_SIMULATION_MODE | "Standard";

export type SimulationPhase = "Ready" | "Running" | "Paused" | "Finished";
export type SimulationCommitState =
  | "Idle"
  | "Committing"
  | "Partial"
  | "Committed";
export type AthleteMotion = "Racing" | "Finished" | "Dnf" | "Dns" | "Dq";

export type SimulationLatLng = { lat: number; lng: number };

export type SimulationCheckpointDto = {
  id: string;
  name: string;
  km: number;
  lat: number;
  lng: number;
  type: string;
};

export type SimulationAthleteSplitDto = {
  checkpointId: string;
  name: string;
  km: number;
  simSeconds: number;
};

export type SimulationAthleteDto = {
  automaticDns?: boolean;
  exclusionReason?: string | null;
  registrationId: string;
  bib: string;
  fullName: string;
  chipId: string;
  baseKmh: number;
  speedKmh: number;
  courseKm: number;
  motion: AthleteMotion;
  sos: boolean;
  validFinish: boolean;
  resultSeconds: number | null;
  finishSimSeconds: number | null;
  splits: SimulationAthleteSplitDto[];
};

export type SimulationRankingRowDto = {
  rank: number;
  registrationId: string;
  bib: string;
  fullName: string;
  resultSeconds: number;
  finishSimSeconds: number;
};

export type SimulationCheckpointLeaderDto = {
  checkpointId: string;
  registrationId: string;
  bib: string;
  simSeconds: number;
};

export type SimulationLogLineDto = {
  sequence: number;
  simSeconds: number;
  kind: string;
  subject: string;
};

export type SimulationSnapshotDto = {
  mode?: string;
  excludedCount?: number;
  runId: string;
  generation: number;
  version: number;
  eventId: string;
  distanceId: string;
  phase: SimulationPhase;
  commitState: SimulationCommitState;
  seed: number;
  playbackRate: number;
  simulatedSeconds: number;
  distanceKm: number;
  title: string;
  discardRequired: boolean;
  committedRegistrationIds: string[];
  polyline: SimulationLatLng[];
  checkpoints: SimulationCheckpointDto[];
  athletes: SimulationAthleteDto[];
  ranking: SimulationRankingRowDto[];
  checkpointLeaders: SimulationCheckpointLeaderDto[];
  log: SimulationLogLineDto[];
  decisions?: SimulationDecisionDto[] | null;
  decisionsEditable?: boolean;
};

export type SimulationDecisionDto = {
  id: string;
  registrationId: string;
  bib: string;
  previousStatus: string;
  status: string;
  reason: string;
  evidence: string | null;
  actorId: string;
  actorName?: string | null;
  checkpointId: string;
  createdAtUtc: string;
  createdAtSimSeconds?: number | null;
  resolution: "Pending" | "Approved" | "Rejected";
  reviewedBy?: string | null;
  reviewedByName?: string | null;
  reviewedAtUtc?: string | null;
  reviewedAtSimSeconds?: number | null;
  reviewReason?: string | null;
};

export type SimulationPreviewDto = {
  mode?: string;
  eligibleRunnerCount?: number;
  automaticDnsCount?: number;
  excludedCount?: number;
  eventId: string;
  distanceId: string;
  title: string;
  distanceKm: number;
  eligibleCount: number;
  courseReady: boolean;
  courseError: string | null;
  polyline: SimulationLatLng[];
  checkpoints: SimulationCheckpointDto[];
  activeRunId: string | null;
};

export type SimulationRunReplacedDto = {
  previousRunId: string;
  previousGeneration: number;
  runId: string;
  generation: number;
  version: number;
};

export type SimulationCommitItemDto = {
  registrationId: string;
  outcome: string;
  reason: string | null;
  resultSeconds: number | null;
};

export type SimulationCommitResponseDto = {
  accepted: boolean;
  refusalReason: string | null;
  items: SimulationCommitItemDto[];
  snapshot: SimulationSnapshotDto;
};

function simError(e: unknown, fallback: string): Error {
  const data = (e as { response?: { data?: { error?: string } } })?.response
    ?.data;
  return new Error(data?.error || fallback);
}

export async function getSimulationPreview(
  eventId: string,
  distanceId: string,
  mode?: string
): Promise<SimulationPreviewDto> {
  try {
    return (await api.get(
      `${SIM}/events/${eventId}/distances/${distanceId}`,
      { params: { mode } }
    )) as SimulationPreviewDto;
  } catch (e) {
    throw simError(e, "Không tải preview giả lập.");
  }
}

export async function createSimulationRun(
  eventId: string,
  distanceId: string,
  body?: { runnerCount?: number | null; seed?: number | null; mode?: string }
): Promise<SimulationSnapshotDto> {
  try {
    return (await api.post(
      `${SIM}/events/${eventId}/distances/${distanceId}/runs`,
      body ?? {}
    )) as SimulationSnapshotDto;
  } catch (e) {
    throw simError(e, "Không tạo lượt giả lập.");
  }
}

export async function getSimulationSnapshot(
  runId: string
): Promise<SimulationSnapshotDto> {
  try {
    return (await api.get(`${SIM}/runs/${runId}`)) as SimulationSnapshotDto;
  } catch (e) {
    throw simError(e, "Không tải snapshot giả lập.");
  }
}

async function postRun(
  runId: string,
  action: string,
  body?: unknown
): Promise<SimulationSnapshotDto> {
  try {
    return (await api.post(
      `${SIM}/runs/${runId}/${action}`,
      body ?? undefined
    )) as SimulationSnapshotDto;
  } catch (e) {
    throw simError(e, `Thao tác ${action} thất bại.`);
  }
}

export type SimulationStartNowDto = {
  eventId: string;
  distanceId: string;
  /** yyyy-MM-dd, giờ Việt Nam */
  eventDate: string;
  /** HH:mm, giờ Việt Nam */
  startAt: string;
  /** Cut-off mới của cự ly, HH:mm */
  endAt?: string | null;
  /** Ngày của cut-off, yyyy-MM-dd (có thể là hôm sau) */
  endDate?: string;
  /** Số VĐV chưa check-in vừa bị chuyển DNS */
  dnsCount?: number;
};

/** Đặt ngày giải = hôm nay và giờ xuất phát cự ly = bây giờ (Asia/Ho_Chi_Minh). */
export async function setSimulationStartNow(
  eventId: string,
  distanceId: string
): Promise<SimulationStartNowDto> {
  try {
    const result = (await api.post(
      `api/v1/event/organizer/${encodeURIComponent(eventId)}/distances/${encodeURIComponent(distanceId)}/simulation/start-now`
    )) as SimulationStartNowDto;
    notifyEventStatusChanged(eventId);
    return result;
  } catch (e) {
    throw simError(e, "Không đặt được giờ xuất phát.");
  }
}

/**
 * Mở check-in nhân sự ngay: ngày giải = hôm nay, giờ xuất phát cự ly = bây giờ + 1 giờ (Asia/Ho_Chi_Minh).
 * Check-in nhân sự mở từ 3 ngày trước giờ xuất phát.
 */
export async function openSimulationCheckIn(
  eventId: string,
  distanceId: string
): Promise<SimulationStartNowDto> {
  try {
    return (await api.post(
      `api/v1/event/organizer/${encodeURIComponent(eventId)}/distances/${encodeURIComponent(distanceId)}/simulation/open-check-in`
    )) as SimulationStartNowDto;
  } catch (e) {
    throw simError(e, "Không mở được check-in.");
  }
}

/** Xuất phát lượt chạy: BE đồng thời đóng đăng ký của giải. */
export async function startSimulationRun(runId: string): Promise<SimulationSnapshotDto> {
  const snapshot = await postRun(runId, "start");
  notifyEventStatusChanged();
  return snapshot;
}
export const pauseSimulationRun = (runId: string) => postRun(runId, "pause");
export const resumeSimulationRun = (runId: string) => postRun(runId, "resume");

export const reviewSimulationDecision = (
  runId: string,
  decisionId: string,
  body: { approve: boolean; reason: string; operationId: string }
) => postRun(runId, `decisions/${decisionId}/review`, body);

export const setSimulationPlayback = (runId: string, rate: number) =>
  postRun(runId, "playback", { rate });

export const resetSimulationRun = (
  runId: string,
  confirmDiscard = false
) => postRun(runId, "reset", { confirmDiscard });

export const newSimulationRun = (
  runId: string,
  body?: {
    confirmDiscard?: boolean;
    seed?: number | null;
    runnerCount?: number | null;
    mode?: string;
  }
) => postRun(runId, "new", body ?? { confirmDiscard: true });

export async function getExcludedSimulationParticipants(runId: string, page: number, pageSize: number) {
  return (await api.get(`${SIM}/runs/${runId}/participants`, {
    params: { page, pageSize, excludedOnly: true },
  })) as {
    total: number;
    items: { registrationId: string; bib: string; name: string; exclusionReason: string | null }[];
  };
}

export async function commitSimulationRun(
  runId: string
): Promise<SimulationCommitResponseDto> {
  try {
    const result = (await api.post(
      `${SIM}/runs/${runId}/commit`
    )) as SimulationCommitResponseDto;
    notifyEventStatusChanged();
    return result;
  } catch (e) {
    throw simError(e, "Ghi kết quả giả lập thất bại.");
  }
}

export const setAthleteSpeed = (
  runId: string,
  registrationId: string,
  kmh: number
) =>
  postRun(runId, `athletes/${registrationId}/speed`, { kmh });

export const markAthleteSos = (runId: string, registrationId: string) =>
  postRun(runId, `athletes/${registrationId}/sos`);

export const markAthleteDnf = (runId: string, registrationId: string) =>
  postRun(runId, `athletes/${registrationId}/dnf`);

export function simulationHubUrl(): string {
  const origin = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
  if (!origin) {
    throw new Error(
      "Thiếu NEXT_PUBLIC_API_URL — hub SignalR cần gọi thẳng host API (vd http://localhost:5080)."
    );
  }
  return `${origin}/api/v1/simulation/hub`;
}

export async function fetchHubAccessToken(): Promise<string> {
  const res = await fetch("/api/auth/hub-token", {
    credentials: "same-origin",
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error("Không lấy được token cho SignalR (đăng nhập lại).");
  }
  const body = (await res.json()) as { accessToken?: string };
  if (!body.accessToken) {
    throw new Error("Token hub trống.");
  }
  return body.accessToken;
}

export function formatSimClock(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return "—";
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  return [h, m, r].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Kết quả tới phần trăm giây (HH:mm:ss.ff), giống bảng xếp hạng. */
export function formatResultTime(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return "—";
  const hundredths = Math.max(0, Math.round(sec * 100));
  return `${formatSimClock(Math.floor(hundredths / 100))}.${String(hundredths % 100).padStart(2, "0")}`;
}

/** Map BIB string → số ổn định cho MapView (marker key). */
export function bibMapKey(bib: string, fallback: number): number {
  const digits = parseInt(bib.replace(/\D/g, ""), 10);
  if (Number.isFinite(digits) && digits > 0) return digits;
  let h = 0;
  for (let i = 0; i < bib.length; i++) h = (h * 31 + bib.charCodeAt(i)) >>> 0;
  return (h % 900000) + fallback + 1;
}
