import type { EventDistanceDto } from "@/dto/event.dto";
import type { GroupPlan } from "@/dto/registration-group.dto";
import type { GroupMemberInputDto } from "@/dto/registration-group.dto";
import type { RunnerFormData } from "@/lib/registration-form";

/** Nhãn badge ngắn: «5KM», «21KM»; không có km thì dùng tên cự ly. */
export function distanceBadgeLabel(km?: number | null, name?: string | null): string {
  if (km && km > 0) return `${Number.isInteger(km) ? km : km.toFixed(1).replace(".", ",")}KM`;
  return name || "Cự ly";
}

export const groupPlanKey = (eventId: string) => `group_plan_${eventId}`;
export const groupDraftKey = (eventId: string) => `group_form_draft_${eventId}`;
export const lastGroupKey = (eventId: string) => `last_group_id_${eventId}`;

export interface GroupSlot {
  distanceId: string;
  isSelf: boolean;
}

/** Danh sách người theo kế hoạch: chủ tài khoản (nếu tham gia) đứng đầu, sau đó theo thứ tự cự ly. */
export function buildGroupSlots(plan: GroupPlan, distances: EventDistanceDto[]): GroupSlot[] {
  const slots: GroupSlot[] = [];
  const counts = { ...plan.counts };
  if (plan.includeSelf && plan.selfDistanceId && (counts[plan.selfDistanceId] ?? 0) > 0) {
    slots.push({ distanceId: plan.selfDistanceId, isSelf: true });
    counts[plan.selfDistanceId] -= 1;
  }
  for (const d of distances) {
    for (let i = 0; i < (counts[d.id] ?? 0); i++) slots.push({ distanceId: d.id, isSelf: false });
  }
  return slots;
}

export function loadGroupPlan(eventId: string): GroupPlan | null {
  try {
    const raw = sessionStorage.getItem(groupPlanKey(eventId));
    return raw ? (JSON.parse(raw) as GroupPlan) : null;
  } catch {
    return null;
  }
}

export function saveGroupPlan(eventId: string, plan: GroupPlan) {
  try {
    sessionStorage.setItem(groupPlanKey(eventId), JSON.stringify(plan));
  } catch {
    /* ignore */
  }
}

export function clearGroupDraft(eventId: string) {
  try {
    sessionStorage.removeItem(groupPlanKey(eventId));
    sessionStorage.removeItem(groupDraftKey(eventId));
  } catch {
    /* ignore */
  }
}

const optInt = (v: string) => {
  const n = Number(v.trim());
  return v.trim() && Number.isFinite(n) ? Math.round(n) : undefined;
};

export function toGroupMemberInput(slot: GroupSlot, f: RunnerFormData): GroupMemberInputDto {
  return {
    distanceId: slot.distanceId,
    isSelf: slot.isSelf,
    fullName: f.fullName.trim(),
    email: f.email.trim(),
    phone: f.phone.trim(),
    dateOfBirth: f.dateOfBirth || undefined,
    gender: f.gender,
    idNumber: f.idNumber.trim(),
    heightCm: optInt(f.heightCm),
    weightKg: optInt(f.weightKg),
    bloodType: f.bloodType || undefined,
    emergencyName: f.emergencyName.trim(),
    emergencyPhone: f.emergencyPhone.trim(),
    emergencyRelation: f.emergencyRelation || undefined,
    shirtSize: f.shirtSize || undefined,
    bibName: f.bibName.trim() || undefined,
    medicalCodes: f.medicalCodes,
    medication: f.medication.trim() || undefined,
    healthCertFileName: f.healthCertFileName || undefined,
    healthCertUrl: f.healthCertUrl || undefined,
  };
}
