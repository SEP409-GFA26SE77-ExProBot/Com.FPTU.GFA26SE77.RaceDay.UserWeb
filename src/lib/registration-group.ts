import type { EventDistanceDto } from "@/dto/event.dto";
import type { GroupMemberLookupDto, GroupPlan } from "@/dto/registration-group.dto";
import type { GroupMemberInputDto } from "@/dto/registration-group.dto";
import {
  validateRunnerForm,
  type RunnerFormData,
  type RunnerFormErrors,
} from "@/lib/registration-form";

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

// ── Tra email của người được đăng ký hộ ──────────────────────────────────────

/** Năm ô lấy từ hồ sơ khi email nhận vé đã có tài khoản RaceDay. */
export type MemberProfileField = "fullName" | "gender" | "dateOfBirth" | "phone" | "idNumber";

/** Kết quả tra được lưu theo email: sửa email rồi nhập lại như cũ thì không phải tra lần nữa. */
export type MemberLookup =
  | { state: "checking" }
  | { state: "failed"; message: string }
  | { state: "done"; result: GroupMemberLookupDto };

export interface MemberEmailState {
  /** Email dùng được: các ô bên dưới đã mở. */
  ready: boolean;
  checking: boolean;
  /** Chữ nhỏ dưới ô email. */
  note: string;
  /** Câu báo đỏ dưới ô email. */
  error: string | null;
  /** Chưa tra được vì lỗi mạng hoặc quá nhiều lượt: hiện nút «Thử lại». */
  canRetry: boolean;
  /** Ô lấy từ hồ sơ của thành viên, bị khóa. Giá trị để hiển thị, API đã che. */
  locked: Partial<Record<MemberProfileField, string>>;
}

export const LOOKUP_FAILED_MESSAGE = "Chưa kiểm tra được email.";

export const emailKey = (email: string) => email.trim().toLowerCase();

/** Vị trí của người khác trong nhóm đang dùng cùng email; -1 = không trùng. */
export function duplicateEmailIndex(members: Pick<RunnerFormData, "email">[], index: number): number {
  const key = emailKey(members[index]?.email ?? "");
  return key ? members.findIndex((m, i) => i !== index && emailKey(m.email) === key) : -1;
}

const GENDER_LABELS: Record<string, string> = { male: "Nam", female: "Nữ", other: "Khác" };

function lockedFields(result: GroupMemberLookupDto): MemberEmailState["locked"] {
  const shown: Record<MemberProfileField, string | null | undefined> = {
    fullName: result.fullName,
    gender: GENDER_LABELS[(result.gender ?? "").toLowerCase()],
    dateOfBirth: result.dateOfBirth,
    phone: result.phone,
    idNumber: result.idNumber,
  };
  const locked: MemberEmailState["locked"] = {};
  for (const field of Object.keys(shown) as MemberProfileField[]) {
    const value = shown[field];
    if (value && !result.missingFields?.includes(field)) locked[field] = value;
  }
  return locked;
}

/** Form của người được đăng ký hộ hiện gì và mở ô nào, theo kết quả tra email. */
export function memberEmailState(lookup?: MemberLookup, duplicateIndex = -1): MemberEmailState {
  const state: MemberEmailState = {
    ready: false,
    checking: false,
    note: "",
    error: null,
    canRetry: false,
    locked: {},
  };
  if (duplicateIndex >= 0) {
    return { ...state, error: `Email trùng với người ${duplicateIndex + 1} trong nhóm.` };
  }
  if (!lookup) {
    return { ...state, note: "Nhập email trước. Kiểm tra xong thì các ô bên dưới mở ra." };
  }
  if (lookup.state === "checking") {
    return { ...state, checking: true, note: "Đang kiểm tra email…" };
  }
  if (lookup.state === "failed") return { ...state, error: lookup.message, canRetry: true };

  switch (lookup.result.status) {
    case "no_account":
      return {
        ...state,
        ready: true,
        note: "Email này chưa có tài khoản RaceDay. Bạn nhập thông tin bên dưới, vé sẽ được gửi về email này.",
      };
    case "found":
      return {
        ...state,
        ready: true,
        note: "Đã có tài khoản RaceDay. Thông tin được lấy từ hồ sơ của thành viên.",
        locked: lockedFields(lookup.result),
      };
    case "already_registered":
      return { ...state, error: "Người này đã có suất đăng ký trên giải." };
    case "self":
      return {
        ...state,
        error: "Đây là email của bạn. Hãy chọn «Tôi cũng tham gia» để đăng ký cho mình.",
      };
    default:
      return { ...state, error: "Không dùng được email này để nhận vé." };
  }
}

/** Lỗi form của người được đăng ký hộ. Email chưa dùng được thì các ô khác còn khóa, nên chỉ báo ô email. */
export function proxyMemberErrors(data: RunnerFormData, email: MemberEmailState): RunnerFormErrors {
  const errors = validateRunnerForm(data, Object.keys(email.locked) as MemberProfileField[]);
  return email.ready ? errors : { email: errors.email ?? email.error ?? LOOKUP_FAILED_MESSAGE };
}

const optInt = (v: string) => {
  const n = Number(v.trim());
  return v.trim() && Number.isFinite(n) ? Math.round(n) : undefined;
};

/** Ô đang khóa thì gửi trống: BE lấy giá trị thật từ hồ sơ của thành viên. */
export function toGroupMemberInput(
  slot: GroupSlot,
  f: RunnerFormData,
  locked: MemberEmailState["locked"] = {}
): GroupMemberInputDto {
  const typed = (field: MemberProfileField) => (field in locked ? "" : f[field].trim());
  return {
    distanceId: slot.distanceId,
    isSelf: slot.isSelf,
    fullName: typed("fullName"),
    email: f.email.trim(),
    phone: typed("phone"),
    dateOfBirth: typed("dateOfBirth") || undefined,
    gender: typed("gender"),
    idNumber: typed("idNumber"),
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
