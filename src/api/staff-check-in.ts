/** Check-in nhân sự bằng QR — BE Positioning module. */
import api from "@/config/axios";

export type StaffCheckInCode = {
  /** Nội dung mã QR; Staff/Photographer quét bằng app RaceDay Staff. */
  payload: string;
  issuedAtUtc: string;
  expiresAtUtc: string;
  serverNowUtc: string;
};

/** GET mã QR check-in hiện tại của giải (chỉ BTC). Mã đổi mỗi 60 giây. */
export async function getStaffCheckInCode(eventId: string): Promise<StaffCheckInCode> {
  return (await api.get(
    `api/v1/positioning/events/${encodeURIComponent(eventId)}/check-in-code`,
  )) as StaffCheckInCode;
}

/** Một nhân sự đã check-in QR (theo tài khoản). Ai không có trong danh sách là chưa check-in. */
export type StaffCheckInStatus = {
  userId: string;
  checkedInAtUtc: string;
};

/** GET danh sách nhân sự đã check-in của giải (chỉ BTC). Check-in hết hạn sau 24 giờ hoặc khi nhân sự tắt Check-in. */
export async function listStaffCheckIns(eventId: string): Promise<StaffCheckInStatus[]> {
  const data = await api.get(
    `api/v1/positioning/events/${encodeURIComponent(eventId)}/staff-check-ins`,
  );
  return Array.isArray(data) ? (data as StaffCheckInStatus[]) : [];
}
