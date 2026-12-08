/**
 * Escrow / ví organizer / hoàn tiền — ledger theo từng giải.
 * Mặc định gọi BE thật. Bật mock chỉ khi NEXT_PUBLIC_FINANCE_USE_MOCK=true
 * (tránh ví/doanh thu/hoàn tiền kẹt localStorage trong khi PayOS đã paid).
 */
import api from "@/config/axios";
import type {
  BankAccountDto,
  CreatePayoutRequestDto,
  CreateRefundRequestDto,
  EventFinanceSummaryDto,
  EventLedgerDto,
  EventReconciliationDto,
  EventSettlementDto,
  OrganizerWalletDto,
  PagedSettlementsDto,
  PayoutRequestDto,
  RefundQuoteDto,
  RefundRequestDto,
} from "@/dto/finance.dto";

const FINANCE_API = "api/v1/finance";

export const FINANCE_USE_MOCK =
  process.env.NEXT_PUBLIC_FINANCE_USE_MOCK === "true";

export async function getOrganizerWallet(): Promise<OrganizerWalletDto> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.getOrganizerWalletMock();
  }
  return api.get(`${FINANCE_API}/organizer/wallet`);
}

export async function listEventLedgers(): Promise<EventLedgerDto[]> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.listEventLedgersMock();
  }
  return api.get(`${FINANCE_API}/organizer/events/ledgers`);
}

export async function saveOrganizerBankAccount(
  account: BankAccountDto
): Promise<OrganizerWalletDto> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.saveBankAccountMock(account);
  }
  return api.put(`${FINANCE_API}/organizer/bank-account`, account);
}

export async function listPayoutRequests(
  eventId?: string
): Promise<PayoutRequestDto[]> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.listPayoutRequestsMock(eventId);
  }
  const q = eventId ? `?eventId=${encodeURIComponent(eventId)}` : "";
  return api.get(`${FINANCE_API}/organizer/payouts${q}`);
}

export async function createPayoutRequest(
  body: CreatePayoutRequestDto
): Promise<PayoutRequestDto> {
  if (!body.eventId?.trim()) {
    throw new Error("Phải chọn giải để rút.");
  }
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.createPayoutRequestMock(body);
  }
  return api.post(`${FINANCE_API}/organizer/payouts`, body);
}

export async function getEventFinanceSummary(
  eventId: string
): Promise<EventFinanceSummaryDto> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.getEventFinanceMock(eventId);
  }
  return api.get(`${FINANCE_API}/organizer/events/${eventId}/summary`);
}

export async function listMyRefundRequests(): Promise<RefundRequestDto[]> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.listMyRefundsMock();
  }
  return api.get(`${FINANCE_API}/runner/refunds`);
}

export async function createRefundRequest(
  body: CreateRefundRequestDto
): Promise<RefundRequestDto> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.createRefundRequestMock(body);
  }
  return api.post(`${FINANCE_API}/runner/refunds`, body);
}

export async function saveRefundBankAccount(id: string, bankAccount: BankAccountDto): Promise<RefundRequestDto> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.saveRefundBankAccountMock(id, bankAccount);
  }
  return api.put(`${FINANCE_API}/runner/refunds/${id}/bank-account`, bankAccount);
}

export async function getRefundQuote(
  paymentId: string,
  opts?: { systemErrorClaim?: boolean }
): Promise<RefundQuoteDto> {
  if (FINANCE_USE_MOCK) {
    const m = await import("./finance.mock");
    return m.getRefundQuoteMock(paymentId, opts);
  }
  const q = new URLSearchParams({ paymentId });
  if (opts?.systemErrorClaim) q.set("systemErrorClaim", "true");
  return api.get(`${FINANCE_API}/runner/refunds/quote?${q.toString()}`);
}

export async function getOrganizerEventReconciliation(
  eventId: string,
  page = 1,
  pageSize = 10
): Promise<EventReconciliationDto> {
  return api.get(`${FINANCE_API}/organizer/events/${eventId}/reconciliation`, {
    params: { page, pageSize },
  });
}

export async function reconcileOrganizerEvent(
  eventId: string
): Promise<EventReconciliationDto> {
  return api.post(`${FINANCE_API}/organizer/events/${eventId}/reconcile`, {});
}

export async function getOrganizerEventSettlement(
  eventId: string
): Promise<EventSettlementDto> {
  return api.get(`${FINANCE_API}/organizer/events/${eventId}/settlement`);
}

export async function listOrganizerSettlements(
  page = 1,
  pageSize = 20
): Promise<PagedSettlementsDto> {
  return api.get(`${FINANCE_API}/organizer/settlements`, {
    params: { page, pageSize },
  });
}

export function getPayoutBanks(): Promise<{ bin: string; name: string }[]> {
  return api.get(`${FINANCE_API}/organizer/banks`);
}
export function getRefundBanks(): Promise<{ bin: string; name: string }[]> {
  return api.get(`${FINANCE_API}/runner/banks`);
}
export function verifyRefundBank(bin: string, accountNumber: string): Promise<BankAccountDto> {
  return api.post(`${FINANCE_API}/runner/bank-account/verify`, { bin, accountNumber });
}
export function verifyPayoutBank(bin: string, accountNumber: string, signal?: AbortSignal): Promise<BankAccountDto> {
  return api.post(`${FINANCE_API}/organizer/bank-account/verify`, { bin, accountNumber }, { signal });
}
