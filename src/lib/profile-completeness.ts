import type { ProfileField } from "@/dto/auth.dto";

/** Mã lỗi BE trả khi hồ sơ chưa đủ để đăng ký giải hoặc lấy mã QR check-in. */
export const PROFILE_INCOMPLETE = "PROFILE_INCOMPLETE";

const FIELD_LABELS: Record<ProfileField, string> = {
  fullName: "Họ tên",
  phone: "Số điện thoại",
  dateOfBirth: "Ngày sinh",
  gender: "Giới tính",
  idNumber: "Số CCCD hoặc hộ chiếu",
  identityPhoto: "Ảnh CCCD hoặc hộ chiếu",
};

export function missingProfileLabels(fields?: readonly string[] | null): string[] {
  return (fields ?? []).map((field) => FIELD_LABELS[field as ProfileField] ?? field);
}

export function isProfileIncompleteError(err: unknown): boolean {
  const response = (err as { response?: { data?: { code?: unknown } } } | null)?.response;
  return response?.data?.code === PROFILE_INCOMPLETE;
}

/** Chỉ nhận đường dẫn trong RaceDay, để tham số `from` không đưa người dùng sang trang khác. */
export function internalPath(value?: string | null): string | null {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return null;
  const base = "http://raceday.internal";
  try {
    const url = new URL(value, base);
    return url.origin === base ? url.pathname + url.search + url.hash : null;
  } catch {
    return null;
  }
}

/** Trang sửa hồ sơ; lưu đủ hồ sơ thì quay lại `from`. */
export function profileEditHref(from: string): string {
  return `/profile/edit?from=${encodeURIComponent(from)}`;
}
