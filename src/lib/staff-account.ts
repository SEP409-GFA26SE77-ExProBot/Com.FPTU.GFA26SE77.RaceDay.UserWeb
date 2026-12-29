import { extractRoleFromToken, normalizeRole } from "@/lib/jwt";

/** Tài khoản nhân sự giải chỉ dùng trang vận hành (admin-fe) và app Staff, không dùng UserWeb. */
const STAFF_ROLES = [
  "RACE-STAFF",
  "RACESTAFF",
  "RACE_STAFF",
  "PHOTOGRAPHER",
  // Tên cũ của Race-staff
  "COORDINATOR",
  "VOLUNTEER",
];

export const STAFF_BLOCKED_CODE = "STAFF_ACCOUNT_BLOCKED";
export const STAFF_BLOCKED_MESSAGE =
  "Tài khoản nhân sự (Race-staff, Photographer) không dùng được trên trang này. Vui lòng đăng nhập tại trang vận hành hoặc app RaceDay Staff.";

export function isStaffRole(role: unknown): boolean {
  return STAFF_ROLES.includes(normalizeRole(role) ?? "");
}

/**
 * Đọc role trong JWT mà không kiểm tra chữ ký: chỉ dùng để từ chối,
 * không bao giờ dùng để cấp quyền (token giả vẫn bị backend chặn).
 */
export function isStaffToken(token?: string): boolean {
  return isStaffRole(extractRoleFromToken(token));
}
