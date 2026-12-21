import api from "@/config/axios";
import { getApiErrorMessage } from "@/lib/error";
import type { PresignedUpload, RaceKit, RaceKitImageKind } from "@/dto/race-kit.dto";

export const RACE_KIT_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const RACE_KIT_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

function path(eventId: string) {
  return `api/v1/event/organizer/${encodeURIComponent(eventId)}/apparel`;
}

export function getRaceKit(eventId: string) {
  return api.get<RaceKit, RaceKit>(path(eventId));
}

export function getPublicRaceKit(eventId: string, signal: AbortSignal) {
  return api.get<RaceKit, RaceKit>(
    `api/v1/event/${encodeURIComponent(eventId)}/apparel`,
    { signal }
  );
}

export function saveRaceKit(eventId: string, data: RaceKit) {
  return api.put<RaceKit, RaceKit>(path(eventId), data);
}

/** Lỗi khi xin URL tải ảnh: đổi mã HTTP trống thành câu dễ hiểu thay cho "Request failed with status code …". */
function uploadTicketErrorMessage(err: unknown): string {
  const status = (err as { response?: { status?: number } })?.response?.status;
  switch (status) {
    case 404:
      return "Máy chủ chưa hỗ trợ tải ảnh áo và BIB. Vui lòng cập nhật máy chủ (API) rồi thử lại.";
    case 401:
      return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại rồi tải ảnh.";
    case 403:
      return "Bạn không có quyền tải ảnh cho giải này.";
    case 413:
      return "Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn hoặc bằng 10 MB.";
    case 429:
      return "Bạn thao tác quá nhanh. Vui lòng đợi một chút rồi thử lại.";
  }
  if (!status) return "Không kết nối được máy chủ. Vui lòng kiểm tra mạng rồi thử lại.";
  if (status >= 500) return "Máy chủ đang gặp sự cố khi chuẩn bị tải ảnh. Vui lòng thử lại sau.";
  const message = getApiErrorMessage(err, "");
  return message && !/^Request failed with status code/i.test(message)
    ? message
    : "Không thể chuẩn bị tải ảnh. Vui lòng thử lại.";
}

/**
 * Tải ảnh race-kit thẳng lên Cloudflare R2: API chỉ cấp presigned URL,
 * file đi từ trình duyệt tới R2 và chỉ fileUrl được lưu vào DB.
 */
export async function uploadRaceKitImage(
  eventId: string,
  kind: RaceKitImageKind,
  file: File
): Promise<string> {
  if (!RACE_KIT_IMAGE_TYPES.includes(file.type)) {
    throw new Error("Chỉ nhận ảnh JPG, PNG hoặc WEBP.");
  }
  if (file.size > RACE_KIT_IMAGE_MAX_BYTES) {
    throw new Error("Ảnh phải nhỏ hơn hoặc bằng 10 MB.");
  }
  let ticket: PresignedUpload;
  try {
    ticket = await api.post<PresignedUpload, PresignedUpload>(
      `${path(eventId)}/upload-url`,
      { kind, fileName: file.name, contentType: file.type, sizeBytes: file.size }
    );
  } catch (err) {
    throw new Error(uploadTicketErrorMessage(err));
  }
  let response: Response;
  try {
    response = await fetch(ticket.uploadUrl, {
      method: "PUT",
      headers: { "Content-Type": ticket.contentType },
      body: file,
    });
  } catch {
    throw new Error("Không tải được ảnh lên kho lưu trữ. Vui lòng kiểm tra mạng rồi thử lại.");
  }
  if (!response.ok) {
    throw new Error(response.status === 403
      ? "Liên kết tải ảnh đã hết hạn hoặc không hợp lệ. Vui lòng chọn lại ảnh."
      : "Kho lưu trữ ảnh từ chối tải lên. Vui lòng thử lại.");
  }
  return ticket.fileUrl;
}
