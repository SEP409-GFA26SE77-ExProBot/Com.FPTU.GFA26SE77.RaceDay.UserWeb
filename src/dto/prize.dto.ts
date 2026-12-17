/** Giải thưởng và trao thưởng — BE bảng event.event_prizes / event.event_prize_awards. */

/** Giải chỉ xét theo giới tính (không có chung cuộc / nhóm tuổi). */
export type PrizeGender = "male" | "female";

/** Một hạng giải thưởng của một cự ly + giới tính (đọc qua GET /event/{id} → prizes). */
export interface EventPrizeDto {
  id: string;
  distanceId: string;
  gender: PrizeGender;
  /** Top N, bắt đầu từ 1. */
  rank: number;
  /** Tên hạng, mặc định "Top N". */
  title: string;
  /** Tiền thưởng VNĐ (số nguyên). 0 = chỉ hiện vật. */
  amount: number;
  /** Phần thưởng khác ngoài tiền (cúp, huy chương…). */
  reward?: string | null;
}

/** Body PUT /event/organizer/{eventId}/prizes — thay toàn bộ. */
export interface EventPrizeInput {
  distanceId: string;
  gender: PrizeGender;
  rank: number;
  title: string;
  amount: number;
  reward?: string | null;
}

/**
 * Trạng thái trao thưởng:
 * - not_eligible: cự ly đã công bố nhưng VĐV không trúng giải (không có nút gì)
 * - notified: trúng giải có tiền, chờ VĐV nhập STK / BTC chuyển (A)
 * - paid: BTC xác nhận đã chuyển (B)
 * - not_received: VĐV báo chưa nhận được tiền (C)
 * - received: VĐV xác nhận đã nhận, hoặc giải chỉ có hiện vật (trạng thái cuối)
 */
export type PrizeAwardStatus = "not_eligible" | "notified" | "paid" | "not_received" | "received";

export interface PrizeEvidenceLinks {
  paymentEvidenceLinks: string[];
  receiptEvidenceLinks: string[];
  disputeEvidenceLinks: string[];
}

export interface ConfirmPrizeEvidenceRequest {
  evidenceLinks: string[];
}

export interface ReportPrizeNotReceivedRequest {
  note?: string | null;
  evidenceLinks?: string[] | null;
}

/** `prize` trong RegistrationDto của chính VĐV. Null khi cự ly chưa công bố kết quả. */
export interface RegistrationPrizeDto extends PrizeEvidenceLinks {
  status: PrizeAwardStatus;
  awardId?: string | null;
  title?: string | null;
  rank?: number | null;
  gender?: PrizeGender | null;
  amount?: number | null;
  reward?: string | null;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolder?: string | null;
  notifiedAtUtc?: string | null;
  bankUpdatedAtUtc?: string | null;
  paidAtUtc?: string | null;
  notReceivedAtUtc?: string | null;
  receivedAtUtc?: string | null;
  canSubmitBankAccount: boolean;
  canConfirmReceived: boolean;
  canReportNotReceived: boolean;
}

export interface PrizeBankAccountInput {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}

/** Một VĐV trúng giải trên trang "Trao giải" của BTC. */
export interface OrganizerPrizeAwardDto extends PrizeEvidenceLinks {
  id: string;
  registrationId: string;
  distanceId: string;
  distanceName: string;
  gender: PrizeGender;
  rank: number;
  title: string;
  amount: number;
  reward?: string | null;
  status: Exclude<PrizeAwardStatus, "not_eligible">;
  runnerName: string;
  bibNumber?: string | null;
  email: string;
  phone: string;
  bankName?: string | null;
  bankAccountNumber?: string | null;
  bankAccountHolder?: string | null;
  notifiedAtUtc: string;
  bankUpdatedAtUtc?: string | null;
  paidAtUtc?: string | null;
  notReceivedAtUtc?: string | null;
  notReceivedCount: number;
  receivedAtUtc?: string | null;
  canConfirmPaid: boolean;
}

export interface OrganizerPrizeDistanceDto {
  distanceId: string;
  name: string;
  distanceKm: number;
  resultsPublished: boolean;
  resultsPublishedAtUtc?: string | null;
  prizeCount: number;
}

export interface OrganizerPrizeAwardsDto {
  items: OrganizerPrizeAwardDto[];
  distances: OrganizerPrizeDistanceDto[];
}
