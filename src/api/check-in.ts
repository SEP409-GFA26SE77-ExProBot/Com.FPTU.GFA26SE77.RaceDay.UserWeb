import api from "@/config/axios";
import { getApiErrorMessage } from "@/lib/error";
import type { RaceStatus } from "@/dto/race-status.dto";

const EVENT_API = "api/v1/event";

export type CheckInRequest = {
  eventId: string;
  bib?: string;
  qrPayload?: string;
  outsideWindowReason?: string;
  capturedAtUtc?: string;
};

export type CheckInResult = {
  registrationId: string;
  eventId: string;
  bibNumber: string;
  fullName: string;
  status: string;
  checkedInAtUtc: string;
  alreadyCheckedIn: boolean;
  distanceLabel?: string | null;
  distanceKm?: number | null;
  requiresTicketClaim?: boolean;
  kitCollectedAtUtc?: string | null;
};

export type CheckInPreview = CheckInListItem & {
  eventId: string;
  idNumber?: string | null;
  canConfirmPresence?: boolean;
  fromCache?: boolean;
};

export const KIT_OUTSIDE_WINDOW = "KIT_OUTSIDE_WINDOW";

export class CheckInError extends Error {
  constructor(message: string, readonly code?: string) {
    super(message);
    this.name = "CheckInError";
  }
}

export async function previewCheckIn(body: CheckInRequest): Promise<CheckInPreview> {
  return (await api.post(`${EVENT_API}/check-in/preview`, body)) as CheckInPreview;
}

export async function confirmKitCollected(eventId: string, registrationId: string, photo: Blob): Promise<{ kitCollectedAtUtc: string }> {
  const form = new FormData();
  form.append("file", photo, "kit-photo.jpg");
  return (await api.post(`${EVENT_API}/check-in/${encodeURIComponent(registrationId)}/kit/photo`, form,
    { params: { eventId }, headers: { "Content-Type": undefined } })) as { kitCollectedAtUtc: string };
}

export type StaffAssignmentDto = {
  eventId: string;
  eventName: string;
  role: string;
  status: string;
  stationId?: string | null;
  stationLabel?: string | null;
  eventDate?: string | null;
};

/** GET /api/v1/event/staff/me — giải staff Active được assign */
export async function listMyStaffAssignments(): Promise<StaffAssignmentDto[]> {
  try {
    const data = await api.get(`${EVENT_API}/staff/me`);
    return Array.isArray(data) ? (data as StaffAssignmentDto[]) : [];
  } catch (e) {
    throw new Error(getApiErrorMessage(e, "Không tải được phân công nhân sự."));
  }
}

/** POST /api/v1/event/check-in — staff / organizer / admin */
export async function checkInRegistration(
  body: CheckInRequest
): Promise<CheckInResult> {
  try {
    return (await api.post(`${EVENT_API}/check-in`, body)) as CheckInResult;
  } catch (e) {
    const code = (e as { response?: { data?: { code?: string } } }).response?.data?.code;
    if (!((e as { response?: unknown }).response)) throw e;
    throw new CheckInError(getApiErrorMessage(e, "Check-in thất bại."), code);
  }
}

export type CheckInListItem = {
  registrationId: string;
  bibNumber: string;
  fullName: string;
  status: string;
  raceStatus?: RaceStatus | null;
  checkedIn: boolean;
  checkedInAtUtc?: string | null;
  kitCollectedAtUtc?: string | null;
  requiresTicketClaim?: boolean;
  distanceLabel?: string | null;
  distanceKm?: number | null;
};

/** GET /api/v1/event/check-ins?eventId= */
export async function listEventCheckIns(
  eventId: string
): Promise<CheckInListItem[]> {
  try {
    const data = await api.get(`${EVENT_API}/check-ins`, {
      params: { eventId },
    });
    return Array.isArray(data) ? (data as CheckInListItem[]) : [];
  } catch (e) {
    throw new Error(
      getApiErrorMessage(e, "Không tải được danh sách check-in.")
    );
  }
}
