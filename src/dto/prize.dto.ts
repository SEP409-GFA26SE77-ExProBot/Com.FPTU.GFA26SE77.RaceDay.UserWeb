export type PrizeGenderGroup = "All" | "Male" | "Female";

export type PrizeAwardStatus =
  | "awarded"
  | "bank_submitted"
  | "paid"
  | "confirmed"
  | "cancelled";

export type PrizePaymentMethod = "bank_transfer" | "cash" | "in_kind";

export interface EventPrizeTierDto {
  id: string;
  eventId: string;
  distanceId: string | null;
  distanceName: string | null;
  genderGroup: PrizeGenderGroup;
  rank: number;
  title: string;
  cashAmount: number;
  itemReward: string | null;
  currency: string;
  sortOrder: number;
}

export interface EventPrizeTiersResponseDto {
  eventId: string;
  plannedBudget: number;
  currency: string;
  items: EventPrizeTierDto[];
}

export interface SavePrizeTierInput {
  distanceId: string | null;
  genderGroup: PrizeGenderGroup;
  rank: number;
  title: string;
  cashAmount: number;
  itemReward: string | null;
}

export interface EventPrizeSummaryDto {
  eventId: string;
  eventName: string;
  currency: string;
  plannedBudget: number;
  awardedTotal: number;
  paidTotal: number;
  pendingPayTotal: number;
  tierCount: number;
  awardCount: number;
  bankSubmittedCount: number;
  paidCount: number;
  confirmedCount: number;
}

export interface EventPrizeAwardDto {
  id: string;
  eventId: string;
  eventName: string;
  distanceId: string;
  prizeTierId: string | null;
  registrationId: string;
  runnerUserId: string;
  runnerName: string;
  runnerEmail: string;
  bibNumber: string | null;
  distanceName: string;
  gender: string | null;
  rank: number;
  prizeTitle: string;
  cashAmount: number;
  itemReward: string | null;
  currency: string;
  status: PrizeAwardStatus | string;
  bankName: string | null;
  bankAccountNumber: string | null;
  bankAccountHolder: string | null;
  bankNote: string | null;
  bankSubmittedAtUtc: string | null;
  paymentMethod: PrizePaymentMethod | string | null;
  transferReference: string | null;
  receiptUrl: string | null;
  paidNote: string | null;
  paidAtUtc: string | null;
  runnerConfirmedAtUtc: string | null;
  runnerConfirmNote: string | null;
  cancelReason: string | null;
  cancelledAtUtc: string | null;
  awardedAtUtc: string;
}

export interface OrganizerPrizeAwardsPagedDto {
  items: EventPrizeAwardDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  summary: EventPrizeSummaryDto;
}

export interface RunnerPrizeAwardsPagedDto {
  items: EventPrizeAwardDto[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalReceivedAmount: number;
  pendingAmount: number;
  totalAwards: number;
  paidCount: number;
  confirmedCount: number;
  awaitingBankCount: number;
  currency: string;
}

export interface SuggestedPrizeAwardDto {
  prizeTierId: string | null;
  distanceId: string;
  distanceName: string;
  registrationId: string;
  runnerUserId: string;
  runnerName: string;
  runnerEmail: string;
  bibNumber: string | null;
  gender: string | null;
  rank: number;
  resultSeconds: number | null;
  prizeTitle: string;
  cashAmount: number;
  itemReward: string | null;
  alreadyAwarded: boolean;
}

export interface GrantPrizeAwardInput {
  prizeTierId: string | null;
  distanceId: string;
  registrationId: string;
  rank: number;
  prizeTitle: string;
  cashAmount: number;
  itemReward: string | null;
}
