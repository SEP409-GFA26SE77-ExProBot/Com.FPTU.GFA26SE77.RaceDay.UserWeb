export const COMPLAINT_STATUSES = ["Pending", "Accepted", "Rejected"] as const;
export type ComplaintStatus = (typeof COMPLAINT_STATUSES)[number];

export const COMPLAINT_CATEGORIES = [
  "timing_result",
  "bib_checkin",
  "course_organization",
  "prize_award",
  "other",
] as const;
export type ComplaintCategory = (typeof COMPLAINT_CATEGORIES)[number];

export type ComplaintSource = "runner" | "race-staff";

export interface ComplaintDto {
  id: string;
  eventId: string;
  eventName: string;
  distanceId: string;
  distanceName: string;
  userId: string;
  category?: ComplaintCategory | string;
  title: string;
  content: string;
  details?: Record<string, string> | null;
  evidenceLinks: string[];
  status: ComplaintStatus;
  processingStatus: string;
  responseContent: string | null;
  createdAtUtc: string;
  repliedAtUtc: string | null;
  /** "runner" = khiếu nại VĐV; "race-staff" = Race-staff của giải báo lỗi thời gian / kết quả. */
  source?: ComplaintSource;
  /** Race-staff báo lỗi: BIB liên quan (nếu có). */
  bibNumber?: string | null;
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
  category?: ComplaintCategory | null;
  source?: ComplaintSource | null;
  fromDate?: string | null;
  toDate?: string | null;
  page?: number;
  pageSize?: number;
}

export interface CreateComplaintDto {
  eventId: string;
  distanceId: string;
  category?: ComplaintCategory;
  title: string;
  content: string;
  details?: Record<string, string>;
  evidenceLinks: string[];
}

export interface ReplyComplaintDto {
  responseContent: string;
  decision: Exclude<ComplaintStatus, "Pending">;
}
