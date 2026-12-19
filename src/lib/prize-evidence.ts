import type { PrizeEvidenceLinks } from "@/dto/prize.dto";
import { getApiErrorMessage } from "@/lib/error";

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxFiles = 5;
export type EvidenceTarget =
  | { purpose: "prize-payment"; awardId: string }
  | { purpose: "prize-receipt" | "prize-dispute"; registrationId: string };

export function fileError(file: File) {
  if (!file.size) return "Tệp ảnh trống.";
  if (file.size > 5 * 1024 * 1024) return "Dung lượng mỗi ảnh không được vượt quá 5 MB.";
  if (!imageTypes.includes(file.type) || !/\.(jpe?g|png|webp)$/i.test(file.name)) {
    return "Chỉ hỗ trợ ảnh JPG, JPEG, PNG hoặc WEBP.";
  }
}

const evidencePath = /^\/api\/v1\/event\/prize-evidence\/[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

// Only relative paths from the API contract may pass through the authenticated BFF.
export function imageId(link: string) {
  if (typeof link !== "string") return null;
  const [path, query, extra] = link.split("?");
  if (extra !== undefined || !evidencePath.test(path) || !/^ticket=[^&#\s]+$/.test(query)) return null;
  return path.toLowerCase();
}

export function isUploadPath(value: string) {
  return evidencePath.test(value);
}

export type RefreshEvidence = (signal: AbortSignal) => Promise<PrizeEvidenceLinks | null | undefined>;

const messages: Record<string, string> = {
  PAYMENT_EVIDENCE_REQUIRED: "Vui lòng đính kèm ảnh chuyển khoản.",
  RECEIPT_EVIDENCE_REQUIRED: "Vui lòng đính kèm ảnh nhận tiền.",
  INVALID_EVIDENCE: "Ảnh minh chứng không hợp lệ hoặc đã được sử dụng. Vui lòng chọn ảnh khác.",
  EVIDENCE_LIMIT_EXCEEDED: "Chỉ được đính kèm tối đa 5 ảnh minh chứng.",
  INVALID_FILE_FORMAT: "Định dạng ảnh không được hỗ trợ.",
  FILE_SIZE_EXCEEDED: "Dung lượng mỗi ảnh không được vượt quá 5 MB.",
  EVIDENCE_ACCESS_DENIED: "Bạn không có quyền sử dụng ảnh minh chứng này.",
  PRIZE_ACCESS_DENIED: "Bạn không có quyền thao tác giải thưởng này.",
  PRIZE_AWARD_NOT_FOUND: "Không tìm thấy thông tin giải thưởng.",
  INVALID_PRIZE_STATUS: "Trạng thái giải thưởng đã thay đổi.",
  CONCURRENT_PRIZE_UPDATE: "Dữ liệu vừa được cập nhật. Vui lòng kiểm tra lại.",
};

export function evidenceError(error: unknown) {
  const response = (error as { response?: { status?: number; data?: { code?: string } } })?.response;
  const status = response?.status;
  const code = response?.data?.code ?? "";
  const fallback = status === 403 ? messages.PRIZE_ACCESS_DENIED
    : status === 404 ? messages.PRIZE_AWARD_NOT_FOUND
    : status === 409 ? messages.CONCURRENT_PRIZE_UPDATE
    : "Không thể gửi minh chứng. Vui lòng kiểm tra kết nối và thử lại.";
  return {
    message: Object.hasOwn(messages, code) ? messages[code] :
      response && status === 400 ? getApiErrorMessage(error, "Vui lòng kiểm tra lại thông tin.") : fallback,
    refresh: status === 404 || status === 409 || code === "INVALID_PRIZE_STATUS",
    replace: code === "INVALID_EVIDENCE" || code === "EVIDENCE_ACCESS_DENIED",
  };
}
