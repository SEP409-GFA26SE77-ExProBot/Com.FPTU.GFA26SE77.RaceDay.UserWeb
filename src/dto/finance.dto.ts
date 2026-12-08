/** Escrow / ví / giải ngân / hoàn tiền — ledger theo từng giải */

export type PayoutRequestStatus =
  | "pending"
  | "approved"
  | "transferred"
  | "rejected";

export type RefundRequestStatus =
  | "none"
  | "eligible"
  | "approved"
  | "requested"
  | "processing"
  | "refunded"
  | "rejected";

/** too_early | advance | final */
export type WithdrawPhase = "too_early" | "advance" | "final" | string;

export interface BankAccountDto {
  bankName: string;
  accountNumber: string;
  accountHolderName: string;
  /** Chi nhánh NH — optional, khớp BeneficiaryAccount.branch */
  branch?: string;
  /** Gợi ý nội dung CK khi Manager giải ngân — optional */
  transferNote?: string;
  bin?: string;
  verifiedAtUtc?: string;
  verificationToken?: string;
}

/** Túi tiền escrow của một giải */
export interface EventLedgerDto {
  eventId: string;
  eventName: string;
  eventStatus: string;
  ticketsSold: number;
  grossRevenue: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  refundedTotal: number;
  netToOrganizer: number;
  /** Escrow còn giữ (chưa rút / chưa pending rút) */
  escrowHeld: number;
  /** Đã chuyển thành công cho BTC */
  withdrawnTotal: number;
  /** Lệnh rút đang chờ Manager */
  payoutPending: number;
  /** Có thể xin rút theo policy giai đoạn giải */
  availableToWithdraw: number;
  /** vd: "Tạm ứng 30% từ T-4 tuần" */
  withdrawPolicyNote: string;
  currency: string;
  /** too_early | advance | final */
  withdrawPhase?: WithdrawPhase;
  advanceCapAmount?: number;
  finalCapAmount?: number;
  daysUntilEvent?: number | null;
}

export interface OrganizerWalletDto {
  /** Tổng hợp từ các EventLedger */
  totalRevenue: number;
  availableBalance: number;
  pendingEscrow: number;
  withdrawnTotal: number;
  currency: string;
  bankAccount: BankAccountDto | null;
  events: EventLedgerDto[];
}

export interface PayoutRequestDto {
  id: string;
  /** Bắt buộc — rút từ túi giải này */
  eventId: string;
  eventName: string;
  amount: number;
  note?: string;
  status: PayoutRequestStatus;
  rejectReason?: string;
  bankAccountSnapshot?: BankAccountDto;
  createdAt: string;
  updatedAt?: string;
  transferredAt?: string;
  receiptUrl?: string;
}

export interface CreatePayoutRequestDto {
  amount: number;
  /** Bắt buộc — không rút gộp nhiều giải */
  eventId: string;
  note?: string;
}

export interface EventFinanceSummaryDto extends EventLedgerDto {
  /** Alias rõ nghĩa trên tab Tài chính */
}

export interface RefundRequestDto {
  id: string;
  paymentId: string;
  registrationId: string;
  eventId?: string;
  amount: number;
  reason: string;
  status: RefundRequestStatus;
  createdAt: string;
  updatedAt?: string;
  rejectReason?: string;
  isSystemErrorClaim?: boolean;
  paidAmount?: number;
  refundPercent?: number;
  userId?: string;
  bankAccount?: BankAccountDto | null;
  receiptUrl?: string | null;
  approvedAt?: string | null;
  transferredAt?: string | null;
}

export interface CreateRefundRequestDto {
  bankAccount: BankAccountDto;
  paymentId: string;
  reason: string;
  eventId?: string;
  amount?: number;
  /** Khiếu nại lỗi hệ thống → chờ Manager/Admin duyệt rồi hoàn 100%. */
  systemErrorClaim?: boolean;
}

export interface RefundQuoteDto {
  paymentId: string;
  registrationId: string;
  eventId: string;
  paidAmount: number;
  refundPercent: number;
  refundAmount: number;
  nonRefundableFee: number;
  policyNote: string;
  daysUntilEvent?: number | null;
}

export interface PaymentDiscrepancyDto {
  code: string;
  severity: "high" | "medium" | "low" | string;
  eventId: string;
  eventName: string;
  paymentId?: string | null;
  orderCode?: number | null;
  registrationId?: string | null;
  runnerName?: string | null;
  runnerEmail?: string | null;
  amount: number;
  currency: string;
  paymentStatus: string;
  registrationStatus: string;
  refundStatus?: string | null;
  message: string;
  canAutoResolveLatePayment: boolean;
}

export interface ReconciliationTransactionRowDto {
  paymentId: string;
  orderCode: number;
  registrationId: string;
  userId: string;
  runnerName: string;
  runnerEmail: string;
  distanceName: string;
  amount: number;
  currency: string;
  paymentStatus: string;
  registrationStatus: string;
  refundStatus?: string | null;
  transactionReference?: string | null;
  createdAtUtc: string;
  paidAtUtc?: string | null;
  matchStatus: string;
  note?: string | null;
}

export interface EventReconciliationDto {
  eventId: string;
  eventName: string;
  eventStatus: string;
  payOsPaidTotal: number;
  payOsRefundedTotal: number;
  ledgerGrossRevenue: number;
  ledgerRefundedTotal: number;
  paidOrderCount: number;
  refundedOrderCount: number;
  pendingOrderCount: number;
  expiredOrderCount: number;
  pendingRefundCount: number;
  pendingRefundAmount: number;
  discrepancyCount: number;
  isBalanced: boolean;
  reconciledAtUtc: string;
  discrepancies: PaymentDiscrepancyDto[];
  items: ReconciliationTransactionRowDto[];
  totalItems: number;
  page: number;
  pageSize: number;
}

export interface SettlementPayoutItemDto {
  id: string;
  amount: number;
  status: PayoutRequestStatus | string;
  note?: string | null;
  rejectReason?: string | null;
  receiptUrl?: string | null;
  createdAtUtc: string;
  transferredAtUtc?: string | null;
}

export interface EventSettlementDto {
  eventId: string;
  eventName: string;
  organizerUserId: string;
  organizerName: string;
  eventStatus: string;
  eventDate: string;
  withdrawPhase: WithdrawPhase;
  settlementStatus: string;
  ticketsSold: number;
  grossRevenue: number;
  platformFeePercent: number;
  platformFeeAmount: number;
  refundedTotal: number;
  pendingRefundCount: number;
  pendingRefundAmount: number;
  netToOrganizer: number;
  withdrawnTotal: number;
  payoutPending: number;
  availableToWithdraw: number;
  escrowHeld: number;
  currency: string;
  hasDiscrepancy: boolean;
  discrepancyCount: number;
  payouts: SettlementPayoutItemDto[];
}

export interface PagedSettlementsDto {
  items: EventSettlementDto[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalGrossRevenue: number;
  totalPlatformFee: number;
  totalRefunded: number;
  totalNetToOrganizer: number;
  totalWithdrawn: number;
  totalEscrowHeld: number;
}
