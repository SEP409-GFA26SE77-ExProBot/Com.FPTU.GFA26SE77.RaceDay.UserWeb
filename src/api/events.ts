import api from "@/config/axios";
import {
  RaceEventDto,
  RaceEventListItemDto,
  CreateRegistrationDto,
  RegistrationDto,
  EventDocumentDto,
} from "@/dto/event.dto";
import { resolveStoredFileUrl } from "@/lib/media-url";
import type { RunnerCertificateResponse } from "@/dto/certificate.dto";

const EVENT_API = "api/v1/event";

function withResolvedBanner<T extends { bannerImage?: string | null }>(item: T): T {
  if (!item?.bannerImage) return item;
  return { ...item, bannerImage: resolveStoredFileUrl(item.bannerImage) };
}

function withResolvedDocuments(event: RaceEventDto): RaceEventDto {
  const docs = event.documents;
  if (!docs?.length) return withResolvedBanner(event);
  return withResolvedBanner({
    ...event,
    documents: docs.map(
      (d): EventDocumentDto =>
        d.fileUrl ? { ...d, fileUrl: resolveStoredFileUrl(d.fileUrl) } : d
    ),
  });
}

export function withResolvedReg(reg: RegistrationDto): RegistrationDto {
  const raw = reg as RegistrationDto & { distanceLabel?: string | null };
  const distanceName = reg.distanceName || raw.distanceLabel || undefined;
  const next: RegistrationDto = {
    ...reg,
    ...(distanceName ? { distanceName } : {}),
  };
  if (!next.healthCertUrl) return next;
  return {
    ...next,
    healthCertUrl: resolveStoredFileUrl(next.healthCertUrl),
  };
}

// ─── Public ────────────────────────────────────────────

/** List public events (approved / registration-open…) */
/**
 * Cache danh sách giải public trong bộ nhớ (theo tab) — trang chủ, /events,
 * /results, /photos… dùng chung, chuyển trang không gọi lại API.
 * Reload trang (F5) sẽ lấy mới.
 */
const EVENT_LIST_CACHE_TTL_MS = 60_000;
let eventListCache: { at: number; promise: Promise<RaceEventListItemDto[]> } | null =
  null;

export async function getEvents(): Promise<RaceEventListItemDto[]> {
  const now = Date.now();
  if (eventListCache && now - eventListCache.at < EVENT_LIST_CACHE_TTL_MS) {
    return eventListCache.promise;
  }
  const promise = (async () => {
    try {
      const data = (await api.get(EVENT_API)) as RaceEventListItemDto[];
      return (Array.isArray(data) ? data : []).map(withResolvedBanner);
    } catch (e) {
      eventListCache = null;
      throw e;
    }
  })();
  eventListCache = { at: now, promise };
  return promise;
}

/**
 * Giải để khám phá (trang chủ, /events): backend tự bỏ giải do chính người
 * xem tổ chức, dựa vào user_id trong token. Khách chưa đăng nhập nhận đủ
 * danh sách public. Cache theo người xem để đổi tài khoản không dùng nhầm.
 */
let discoverCache: {
  at: number;
  viewerKey: string;
  promise: Promise<RaceEventListItemDto[]>;
} | null = null;

export async function getDiscoverableEvents(
  viewerId?: string | null
): Promise<RaceEventListItemDto[]> {
  const now = Date.now();
  const viewerKey = (viewerId || "").toLowerCase();
  if (
    discoverCache &&
    discoverCache.viewerKey === viewerKey &&
    now - discoverCache.at < EVENT_LIST_CACHE_TTL_MS
  ) {
    return discoverCache.promise;
  }
  const promise = (async () => {
    try {
      const data = (await api.get(`${EVENT_API}/discover`)) as RaceEventListItemDto[];
      return (Array.isArray(data) ? data : []).map(withResolvedBanner);
    } catch (e) {
      discoverCache = null;
      throw e;
    }
  })();
  discoverCache = { at: now, viewerKey, promise };
  return promise;
}

/** Short TTL cache — tránh shell + page gọi đôi → 429 rate limit. */
const eventDetailCache = new Map<
  string,
  { at: number; promise: Promise<RaceEventDto> }
>();
const EVENT_CACHE_TTL_MS = 20_000;

export function invalidateEventCache(eventId?: string) {
  if (eventId) eventDetailCache.delete(eventId);
  else eventDetailCache.clear();
  // Thông tin giải đổi → danh sách public cũng có thể đổi
  eventListCache = null;
  discoverCache = null;
}

export const EVENT_STATUS_CHANGED = "raceday:event-status-changed";

/** Thao tác vừa rồi có thể đổi trạng thái giải ở BE: bỏ cache và báo cho nơi đang hiển thị trạng thái. */
export function notifyEventStatusChanged(eventId?: string) {
  invalidateEventCache(eventId);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(EVENT_STATUS_CHANGED));
  }
}

/** Get event detail by ID (public) */
export async function getEventById(eventId: string): Promise<RaceEventDto> {
  const now = Date.now();
  const hit = eventDetailCache.get(eventId);
  if (hit && now - hit.at < EVENT_CACHE_TTL_MS) {
    return hit.promise;
  }
  const promise = (async () => {
    try {
      const data = (await api.get(`${EVENT_API}/${eventId}`)) as RaceEventDto;
      return withResolvedDocuments(data);
    } catch (e) {
      eventDetailCache.delete(eventId);
      throw e;
    }
  })();
  eventDetailCache.set(eventId, { at: now, promise });
  return promise;
}

// ─── Runner uploads ────────────────────────────────────

/** Upload health certificate (runner), returns fileUrl (đã chuẩn CDN/API) */
export async function uploadHealthCert(
  file: File
): Promise<{ fileUrl: string; fileName: string }> {
  const formData = new FormData();
  formData.append("file", file);
  const data = (await api.post(`${EVENT_API}/uploads`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  })) as { fileUrl?: string; fileName?: string };
  if (!data?.fileUrl) throw new Error("Upload không trả về fileUrl.");
  return {
    fileName: data.fileName || file.name,
    fileUrl: resolveStoredFileUrl(data.fileUrl),
  };
}

// ─── Runner registrations ──────────────────────────────

/** Runner registers for an event – creates pending_payment registration */
export async function createRegistration(
  eventId: string,
  data: CreateRegistrationDto
): Promise<RegistrationDto> {
  const reg = (await api.post(
    `${EVENT_API}/${eventId}/registrations`,
    data
  )) as RegistrationDto;
  return withResolvedReg(reg);
}

/** Get my registrations */
export async function getMyRegistrations(): Promise<RegistrationDto[]> {
  const data = (await api.get(
    `${EVENT_API}/registrations/mine`
  )) as RegistrationDto[];
  return (Array.isArray(data) ? data : []).map(withResolvedReg);
}

/** Get registration detail (BIB when confirmed, QR after the runner activates the ticket) */
export async function getRegistrationById(
  registrationId: string,
  signal?: AbortSignal
): Promise<RegistrationDto> {
  const reg = (await api.get(
    `${EVENT_API}/registrations/${registrationId}`, { signal }
  )) as RegistrationDto;
  return withResolvedReg(reg);
}

/** Returns false until the runner has a recorded finish and race result. */
export async function getRegistrationCertificate(
  registrationId: string
): Promise<RunnerCertificateResponse> {
  return (await api.get(
    `${EVENT_API}/registrations/${registrationId}/certificate`
  )) as RunnerCertificateResponse;
}

/** Cancel a pending_payment registration */
export async function cancelRegistration(registrationId: string): Promise<void> {
  return api.post(`${EVENT_API}/registrations/${registrationId}/cancel`);
}

/** VĐV bấm «Tôi muốn check-in»: server sinh QR check-in, trả lại vé kèm `qrPayload`. Gọi lại không đổi gì. */
export async function activateTicket(registrationId: string): Promise<RegistrationDto> {
  const reg = (await api.post(
    `${EVENT_API}/registrations/${encodeURIComponent(registrationId)}/activate-ticket`
  )) as RegistrationDto;
  return withResolvedReg(reg);
}

/** VĐV báo chưa nhận kit (sau khi staff xác nhận phát kit, trước giờ xuất phát). */
export async function reportKitNotReceived(
  registrationId: string,
  note?: string
): Promise<{ registrationId: string; reportedAtUtc: string }> {
  return api.post(`${EVENT_API}/registrations/${encodeURIComponent(registrationId)}/kit-not-received`, {
    note: note ?? null,
  });
}

/**
 * Rejected + đã paid → sửa hồ sơ & nộp lại pending_approval (không thanh toán lại).
 * Body giống CreateRegistrationDto (không cần distanceId).
 */
export async function resubmitRejectedRegistration(
  registrationId: string,
  data: Omit<CreateRegistrationDto, "distanceId" | "dateOfBirth"> & {
    dateOfBirth?: string;
  }
): Promise<RegistrationDto> {
  const reg = (await api.put(
    `${EVENT_API}/registrations/${registrationId}/resubmit`,
    data
  )) as RegistrationDto;
  return withResolvedReg(reg);
}
