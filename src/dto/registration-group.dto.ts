import type { RegistrationDto } from "@/dto/event.dto";

/** 1 người trong nhóm — gửi lên POST /event/{eventId}/registration-groups. */
export interface GroupMemberInputDto {
  distanceId: string;
  /** true = chính chủ tài khoản cũng chạy (tối đa 1 người / nhóm). */
  isSelf: boolean;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth?: string;
  gender: string;
  idNumber: string;
  heightCm?: number;
  weightKg?: number;
  bloodType?: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelation?: string;
  shirtType?: string;
  shirtSize?: string;
  shirtColor?: string;
  /** Tên in trên BIB (khác số BIB); bỏ trống thì BIB dùng họ tên. */
  bibName?: string;
  medicalCodes: string[];
  medication?: string;
  healthCertFileName?: string;
  healthCertUrl?: string;
}

export interface CreateRegistrationGroupDto {
  members: GroupMemberInputDto[];
  liabilityAccepted: boolean;
}

/** pending_payment | paid | cancelled */
/** partially_refunded: đã trả tiền nhưng có người không giữ được chỗ (thanh toán muộn) → chờ hoàn phần đó. */
export type RegistrationGroupStatus =
  | "pending_payment"
  | "paid"
  | "partially_refunded"
  | "cancelled"
  | string;

export interface RegistrationGroupDto {
  id: string;
  eventId: string;
  eventName?: string | null;
  status: RegistrationGroupStatus;
  memberCount: number;
  totalAmount: number;
  currency: string;
  slotHeldUntilUtc?: string | null;
  createdAtUtc: string;
  members: RegistrationDto[];
}

export interface GroupMemberCheckDto {
  ok: boolean;
  message?: string | null;
}

/**
 * Kết quả tra email của người được đăng ký hộ.
 * API đã che số điện thoại, số giấy tờ và ngày sinh; giá trị thật chỉ được lấy ở BE khi tạo đơn.
 */
export interface GroupMemberLookupDto {
  status: "found" | "no_account" | "already_registered" | "self" | "unavailable";
  fullName?: string | null;
  /** Male | Female */
  gender?: string | null;
  /** Dạng xx/xx/1998, không phải ngày để tính toán. */
  dateOfBirth?: string | null;
  phone?: string | null;
  idNumber?: string | null;
  /** Ô hồ sơ của thành viên còn thiếu: trưởng nhóm phải nhập. */
  missingFields?: string[] | null;
}

/** Kế hoạch chọn ở modal «Đăng ký nhóm» (lưu sessionStorage). */
export interface GroupPlan {
  /** distanceId → số người */
  counts: Record<string, number>;
  /** Chủ tài khoản cũng tham gia? */
  includeSelf: boolean;
  /** Cự ly của chủ tài khoản (phải là 1 trong các cự ly có số người ≥ 1). */
  selfDistanceId: string | null;
}
