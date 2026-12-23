export const COMPLAINT_STATUSES = ["Pending", "Accepted", "Rejected"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

/** Danh mục khiếu nại gửi BTC (khớp ComplaintCategories ở WebAPI). */
export const COMPLAINT_CATEGORIES = [
  "result-time",
  "ranking",
  "missing-checkpoint",
  "disqualification",
  "certificate",
  "registration-info",
  "checkin-kit",
  "organization",
  "photo",
  "other",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export interface ComplaintDto {
  id: string;
  eventId: string;
  eventName: string;
  distanceId: string;
  distanceName: string;
  userId: string;
  title: string;
  content: string;
  evidenceLinks: string[];
  status: ComplaintStatus;
  processingStatus: string;
  responseContent: string | null;
  createdAtUtc: string;
  repliedAtUtc: string | null;
  /** "runner" = khiếu nại VĐV; "race-staff" = Race-staff của giải báo lỗi thời gian / kết quả. */
  source?: "runner" | "race-staff";
  /** Race-staff báo lỗi: BIB liên quan (nếu có). */
  bibNumber?: string | null;
  /** Danh mục khiếu nại; dữ liệu cũ là "other". */
  category?: ComplaintCategory;
}

export interface ComplaintDetailDto extends ComplaintDto {
  paymentEvidenceLinks: string[];
  disputeEvidenceLinks: string[];
}

export interface ComplaintsPageDto {
  items: ComplaintDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  pendingCount?: number;
}

export interface ComplaintFilters {
  eventId?: string | null;
  status?: ComplaintStatus | null;
  fromDate?: string | null;
  toDate?: string | null;
  page?: number;
  pageSize?: number;
}

export interface CreateComplaintDto {
  eventId: string;
  distanceId: string;
  category: ComplaintCategory;
  title: string;
  content: string;
  evidenceLinks: string[];
}

export interface ReplyComplaintDto {
  responseContent: string;
  decision: Exclude<ComplaintStatus, "Pending">;
}
