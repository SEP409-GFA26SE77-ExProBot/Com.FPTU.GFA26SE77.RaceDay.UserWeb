/** Đình chỉ giải + kháng cáo của BTC — BE `GET/POST /api/v1/event/organizer/{id}/suspension[...]`. */
import api from "@/config/axios";

export type SuspensionAppeal = {
  id: string;
  message: string;
  evidenceLinks: string[];
  submittedAtUtc: string;
  /** pending | approved | declined */
  status: string;
  decidedAtUtc: string | null;
  decisionNote: string | null;
};

export type OrganizerSuspension = {
  eventId: string;
  eventName: string;
  suspended: boolean;
  /** "manager" = Manager đình chỉ (kháng cáo được); "package-expired" = khoá do hết hạn gói; null = không bị đình chỉ. */
  kind: "manager" | "package-expired" | null;
  reason: string | null;
  suspendedAtUtc: string | null;
  canAppeal: boolean;
  hasPendingAppeal: boolean;
  /** Mới nhất trước. */
  appeals: SuspensionAppeal[];
};

const base = (eventId: string) => `api/v1/event/organizer/${encodeURIComponent(eventId)}/suspension`;

export async function getOrganizerSuspension(eventId: string): Promise<OrganizerSuspension> {
  return (await api.get(base(eventId))) as OrganizerSuspension;
}

export async function submitSuspensionAppeal(
  eventId: string,
  body: { message: string; evidenceLinks?: string[] },
): Promise<OrganizerSuspension> {
  return (await api.post(`${base(eventId)}/appeals`, {
    message: body.message.trim(),
    evidenceLinks: (body.evidenceLinks ?? []).map((l) => l.trim()).filter(Boolean),
  })) as OrganizerSuspension;
}
