import type {
  ComplaintCategory,
  ComplaintStatus,
  CreateComplaintDto,
} from "@/dto/complaint.dto";

export const COMPLAINT_CATEGORY_OPTIONS: ReadonlyArray<{
  value: ComplaintCategory;
  label: string;
  description: string;
  /** "photo": chỉ hệ thống tạo (bản sao khiếu nại ảnh), không hiện trong form VĐV. */
  group: "result" | "operation" | "photo" | "other";
}> = [
  { value: "result-time", group: "result", label: "Sai thời gian thi đấu", description: "Thời gian chip hoặc gun time không khớp thực tế. Nên đính kèm link GPS/Strava, ảnh hoặc video lúc về đích." },
  { value: "ranking", group: "result", label: "Sai thứ hạng / giới tính", description: "Xếp sai hạng tổng hoặc hạng theo giới tính. Nên đính kèm link trang kết quả, ảnh hồ sơ." },
  { value: "missing-checkpoint", group: "result", label: "Thiếu checkpoint / bị ghi DNF sai", description: "Đã chạy qua checkpoint nhưng hệ thống không ghi nhận. Nên đính kèm GPS track, ảnh tại checkpoint." },
  { value: "disqualification", group: "result", label: "Phản đối quyết định DQ", description: "Không đồng ý với quyết định truất quyền thi đấu. Nên đính kèm GPS track, ảnh hoặc video." },
  { value: "certificate", group: "result", label: "Sai giấy chứng nhận", description: "Sai tên, cự ly hoặc thời gian trên giấy chứng nhận." },
  { value: "registration-info", group: "operation", label: "Sai thông tin đăng ký / BIB", description: "Sai họ tên, cự ly, số BIB hoặc size áo." },
  { value: "checkin-kit", group: "operation", label: "Check-in / nhận race kit", description: "Không check-in được, thiếu hoặc sai race kit." },
  { value: "organization", group: "operation", label: "Tổ chức và vận hành giải", description: "Đường chạy, nước uống, y tế, giờ xuất phát khác thông báo. Không dẫn đến hoàn tiền." },
  { value: "photo", group: "photo", label: "Ảnh sự kiện", description: "Khiếu nại ảnh (sai BIB / nhầm ảnh hoặc yêu cầu gỡ ảnh) VĐV gửi photographer, BTC nhận bản sao." },
  { value: "other", group: "other", label: "Khác", description: "Vấn đề khác liên quan đến giải mà BTC cần kiểm tra." },
];

/** Danh mục VĐV được chọn khi tạo khiếu nại ("photo" do hệ thống tạo nên không tính). */
export function isComplaintCategory(value: unknown): value is ComplaintCategory {
  return (
    typeof value === "string" &&
    COMPLAINT_CATEGORY_OPTIONS.some(
      (option) => option.value === value && option.group !== "photo",
    )
  );
}

export function complaintCategoryLabel(value: string | null | undefined): string {
  return (
    COMPLAINT_CATEGORY_OPTIONS.find((option) => option.value === value)?.label ??
    "Khác"
  );
}

export function normalizeComplaintStatus(status: string): ComplaintStatus {
  switch (status.toLowerCase()) {
    case "pending":
      return "Pending";
    case "accepted":
      return "Accepted";
    case "rejected":
      return "Rejected";
    default:
      throw new Error("Trạng thái khiếu nại không hợp lệ.");
  }
}

export function safeEvidenceUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function isComplaintId(value: string): boolean {
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      value,
    ) && value !== "00000000-0000-0000-0000-000000000000"
  );
}

export function complaintFormError(
  input: Pick<CreateComplaintDto, "title" | "content" | "evidenceLinks"> & {
    category?: string | null;
  },
): string | null {
  if (!isComplaintCategory(input.category))
    return "Vui lòng chọn danh mục khiếu nại.";
  if (!input.title.trim() || input.title.trim().length > 200)
    return "Tiêu đề phải có từ 1 đến 200 ký tự.";
  if (!input.content.trim() || input.content.trim().length > 2000)
    return "Nội dung phải có từ 1 đến 2000 ký tự.";
  const links = input.evidenceLinks.map((link) => link.trim()).filter(Boolean);
  if (links.length < 1 || links.length > 5)
    return "Cần từ 1 đến 5 link bằng chứng.";
  if (links.some((link) => !safeEvidenceUrl(link)))
    return "Link bằng chứng phải là URL http hoặc https hợp lệ.";
  return null;
}

export function complaintDetailHref(
  complaintId: string,
  eventId?: string,
  organizer = false,
): string {
  const params = new URLSearchParams({ complaintId });
  if (organizer && eventId) params.set("eventId", eventId);
  return `${organizer ? "/organizer/disputes/resolve" : "/disputes/detail"}?${params}`;
}

export function formatComplaintDate(value: string): string {
  return new Intl.DateTimeFormat("vi-VN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
