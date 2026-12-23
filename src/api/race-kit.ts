import api from "@/config/axios";
import { getApiErrorMessage } from "@/lib/error";
import { resolveStoredFileUrl } from "@/lib/media-url";
import type { RaceKit, RaceKitImageKind, StoredUpload } from "@/dto/race-kit.dto";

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

/** Đổi lỗi HTTP không có nội dung thành câu dễ hiểu thay cho "Request failed with status code …". */
function uploadErrorMessage(err: unknown): string {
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
  if (status >= 500) return "Máy chủ gặp sự cố khi lưu ảnh. Vui lòng thử lại sau.";
  const message = getApiErrorMessage(err, "");
  return message && !/^Request failed with status code/i.test(message)
    ? message
    : "Không thể tải ảnh. Vui lòng thử lại.";
}

/**
 * Tải ảnh race-kit qua API (giống luồng ảnh Photographer): API nhận file,
 * đẩy lên Cloudflare R2 và trả fileUrl; chỉ URL được lưu vào DB khi bấm Lưu.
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
  const form = new FormData();
  form.append("file", file);
  form.append("kind", kind);
  let stored: StoredUpload;
  try {
    stored = await api.post<StoredUpload, StoredUpload>(
      `${path(eventId)}/images`,
      form,
      { headers: { "Content-Type": "multipart/form-data" }, timeout: 120000 }
    );
  } catch (err) {
    throw new Error(uploadErrorMessage(err));
  }
  if (!stored?.fileUrl) throw new Error("Máy chủ không trả về đường dẫn ảnh. Vui lòng thử lại.");
  return resolveStoredFileUrl(stored.fileUrl);
}
