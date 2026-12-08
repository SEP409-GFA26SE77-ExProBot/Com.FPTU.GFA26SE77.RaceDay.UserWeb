import type {
  ComplaintCategory,
  ComplaintStatus,
  CreateComplaintDto,
} from "@/dto/complaint.dto";

export interface ComplaintExtraField {
  key: string;
  label: string;
  placeholder: string;
  maxLength?: number;
}

export interface ComplaintCategoryConfig {
  value: ComplaintCategory;
  label: string;
  shortLabel: string;
  description: string;
  titlePlaceholder: string;
  contentPlaceholder: string;
  extraFields: ComplaintExtraField[];
}

export const COMPLAINT_CATEGORY_OPTIONS: readonly ComplaintCategoryConfig[] = [
  {
    value: "timing_result",
    label: "Kết quả & Thành tích",
    shortLabel: "Kết quả / Timing",
    description:
      "Sai giờ về đích, thiếu mốc checkpoint, nhầm trạng thái DNF/DQ hoặc sai thứ hạng BXH.",
    titlePlaceholder: "Ví dụ: Thiếu ghi nhận mốc CP2 / Sai chip time về đích",
    contentPlaceholder:
      "Mô tả rõ thời gian xuất phát, thời điểm qua các mốc và thành tích thực tế từ đồng hồ/Strava để BTC đối chiếu.",
    extraFields: [
      {
        key: "bibNumber",
        label: "Số BIB",
        placeholder: "Ví dụ: 50001",
        maxLength: 20,
      },
      {
        key: "checkpoint",
        label: "Mốc checkpoint / Hạng mục bị lệch",
        placeholder: "Ví dụ: CP2 (10km) hoặc Vạch đích",
        maxLength: 100,
      },
      {
        key: "expectedTime",
        label: "Thành tích đối chiếu (đồng hồ / Strava)",
        placeholder: "Ví dụ: 01:42:15",
        maxLength: 60,
      },
    ],
  },
  {
    value: "bib_checkin",
    label: "BIB, Check-in & Race-kit",
    shortLabel: "BIB / Race-kit",
    description:
      "Sai thông tin in trên BIB, lỗi quét QR check-in, thiếu vật phẩm hoặc sai size áo trong bộ kit.",
    titlePlaceholder: "Ví dụ: Sai thông tin cự ly trên BIB / Thiếu áo finisher",
    contentPlaceholder:
      "Nêu rõ hạng mục bị thiếu/sai và thời điểm bạn nhận race-kit hoặc làm thủ tục check-in.",
    extraFields: [
      {
        key: "bibNumber",
        label: "Số BIB",
        placeholder: "Ví dụ: 50001",
        maxLength: 20,
      },
      {
        key: "issueType",
        label: "Vấn đề cụ thể",
        placeholder: "Ví dụ: Thiếu vật phẩm kit / Sai size áo / Lỗi QR check-in",
        maxLength: 120,
      },
    ],
  },
  {
    value: "course_organization",
    label: "Đường chạy & Tổ chức",
    shortLabel: "Đường chạy / Tổ chức",
    description:
      "Thiếu trạm nước/tiếp tế, biển chỉ dẫn sai, vấn đề an toàn giao thông, y tế hoặc trọng tài.",
    titlePlaceholder: "Ví dụ: Trạm nước Km 15 hết nước sớm / Biển rẽ chưa rõ",
    contentPlaceholder:
      "Mô tả vị trí, thời điểm xảy ra sự việc và ảnh hưởng tới quá trình thi đấu của bạn.",
    extraFields: [
      {
        key: "locationKm",
        label: "Vị trí / Km xảy ra sự việc",
        placeholder: "Ví dụ: Km 12.5 gần ngã tư Trần Phú",
        maxLength: 120,
      },
      {
        key: "issueType",
        label: "Hạng mục phản ánh",
        placeholder: "Ví dụ: Tiếp tế nước / Chỉ dẫn đường / An toàn y tế",
        maxLength: 120,
      },
    ],
  },
  {
    value: "prize_award",
    label: "Giải thưởng & Tiền thưởng",
    shortLabel: "Giải thưởng",
    description:
      "Sai hạng nhận giải, chưa nhận được tiền/quà thưởng sau thời hạn hoặc sai số tiền chuyển khoản.",
    titlePlaceholder: "Ví dụ: Chưa nhận được tiền thưởng Giải Nhất 21K Nam",
    contentPlaceholder:
      "Nêu rõ hạng giải đạt được, thông tin tài khoản nhận thưởng và đính kèm ảnh sao kê / thông báo trao giải.",
    extraFields: [
      {
        key: "bibNumber",
        label: "Số BIB",
        placeholder: "Ví dụ: 50001",
        maxLength: 20,
      },
      {
        key: "prizeTitle",
        label: "Giải thưởng / Hạng liên quan",
        placeholder: "Ví dụ: Giải Nhất 21K Nam",
        maxLength: 120,
      },
      {
        key: "expectedAmount",
        label: "Số tiền thưởng theo thông báo",
        placeholder: "Ví dụ: 5.000.000 VND",
        maxLength: 60,
      },
    ],
  },
  {
    value: "other",
    label: "Khiếu nại khác",
    shortLabel: "Khác",
    description:
      "Các vấn đề khác liên quan đến giải chạy cần Ban tổ chức xem xét và phản hồi.",
    titlePlaceholder: "Ví dụ: Đề nghị kiểm tra thông tin đăng ký",
    contentPlaceholder: "Mô tả chi tiết vấn đề và thông tin cần ban tổ chức kiểm tra.",
    extraFields: [],
  },
] as const;

const DETAIL_FIELD_LABELS: Record<string, string> = {
  bibNumber: "Số BIB",
  checkpoint: "Mốc checkpoint / Hạng mục",
  expectedTime: "Thành tích đối chiếu",
  issueType: "Vấn đề cụ thể",
  locationKm: "Vị trí / Km",
  prizeTitle: "Giải thưởng liên quan",
  expectedAmount: "Số tiền thưởng theo thông báo",
};

export function normalizeComplaintCategory(
  value?: string | null,
): ComplaintCategory {
  const v = (value ?? "").trim().toLowerCase();
  const match = COMPLAINT_CATEGORY_OPTIONS.find((item) => item.value === v);
  return match ? match.value : "other";
}

export function getComplaintCategoryConfig(
  value?: string | null,
): ComplaintCategoryConfig {
  const normalized = normalizeComplaintCategory(value);
  return (
    COMPLAINT_CATEGORY_OPTIONS.find((item) => item.value === normalized) ??
    COMPLAINT_CATEGORY_OPTIONS[COMPLAINT_CATEGORY_OPTIONS.length - 1]
  );
}

export function getComplaintCategoryLabel(value?: string | null): string {
  return getComplaintCategoryConfig(value).label;
}

export function getComplaintDetailFieldLabel(key: string): string {
  return DETAIL_FIELD_LABELS[key] ?? key;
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
  input: Pick<CreateComplaintDto, "title" | "content" | "evidenceLinks">,
): string | null {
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
