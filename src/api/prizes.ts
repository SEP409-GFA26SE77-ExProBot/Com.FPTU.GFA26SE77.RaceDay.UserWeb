import api from "@/config/axios";
import type {
  EventPrizeAwardDto,
  EventPrizeSummaryDto,
  EventPrizeTiersResponseDto,
  GrantPrizeAwardInput,
  OrganizerPrizeAwardsPagedDto,
  PrizePaymentMethod,
  RunnerPrizeAwardsPagedDto,
  SavePrizeTierInput,
  SuggestedPrizeAwardDto,
} from "@/dto/prize.dto";
import { resolveStoredFileUrl } from "@/lib/media-url";

const EVENT_API = "api/v1/event";

function normalizeAward(item: EventPrizeAwardDto): EventPrizeAwardDto {
  return {
    ...item,
    receiptUrl: item.receiptUrl ? resolveStoredFileUrl(item.receiptUrl) : null,
  };
}

// ─── Organizer ─────────────────────────────────────────────

export function getOrganizerPrizeTiers(
  eventId: string,
): Promise<EventPrizeTiersResponseDto> {
  return api.get(`${EVENT_API}/organizer/${eventId}/prizes/tiers`);
}

export function saveOrganizerPrizeTiers(
  eventId: string,
  tiers: SavePrizeTierInput[],
): Promise<EventPrizeTiersResponseDto> {
  return api.put(`${EVENT_API}/organizer/${eventId}/prizes/tiers`, { tiers });
}

export function getOrganizerPrizeSummary(
  eventId: string,
): Promise<EventPrizeSummaryDto> {
  return api.get(`${EVENT_API}/organizer/${eventId}/prizes/summary`);
}

export function suggestOrganizerPrizeAwards(
  eventId: string,
): Promise<SuggestedPrizeAwardDto[]> {
  return api.get(`${EVENT_API}/organizer/${eventId}/prizes/awards/suggest`);
}

export async function listOrganizerPrizeAwards(
  eventId: string,
  params: {
    distanceId?: string | null;
    status?: string | null;
    search?: string | null;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<OrganizerPrizeAwardsPagedDto> {
  const query: Record<string, unknown> = {
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.distanceId) query.distanceId = params.distanceId;
  if (params.status) query.status = params.status;
  if (params.search?.trim()) query.search = params.search.trim();

  const raw = (await api.get(
    `${EVENT_API}/organizer/${eventId}/prizes/awards`,
    { params: query },
  )) as OrganizerPrizeAwardsPagedDto;
  return {
    ...raw,
    items: (raw.items ?? []).map(normalizeAward),
  };
}

export async function grantOrganizerPrizeAwards(
  eventId: string,
  items: GrantPrizeAwardInput[],
): Promise<EventPrizeAwardDto[]> {
  const raw = (await api.post(
    `${EVENT_API}/organizer/${eventId}/prizes/awards`,
    { items },
  )) as EventPrizeAwardDto[];
  return (raw ?? []).map(normalizeAward);
}

export async function markOrganizerPrizeAwardPaid(
  eventId: string,
  awardId: string,
  body: {
    paymentMethod: PrizePaymentMethod;
    transferReference?: string;
    receiptUrl?: string;
    note?: string;
  },
): Promise<EventPrizeAwardDto> {
  const raw = (await api.post(
    `${EVENT_API}/organizer/${eventId}/prizes/awards/${awardId}/mark-paid`,
    body,
  )) as EventPrizeAwardDto;
  return normalizeAward(raw);
}

export async function cancelOrganizerPrizeAward(
  eventId: string,
  awardId: string,
  reason?: string,
): Promise<EventPrizeAwardDto> {
  const raw = (await api.post(
    `${EVENT_API}/organizer/${eventId}/prizes/awards/${awardId}/cancel`,
    { reason: reason?.trim() || undefined },
  )) as EventPrizeAwardDto;
  return normalizeAward(raw);
}

// ─── Runner ────────────────────────────────────────────────

export async function listMyPrizeAwards(
  params: {
    status?: string | null;
    page?: number;
    pageSize?: number;
  } = {},
): Promise<RunnerPrizeAwardsPagedDto> {
  const query: Record<string, unknown> = {
    page: params.page ?? 1,
    pageSize: params.pageSize ?? 10,
  };
  if (params.status) query.status = params.status;

  const raw = (await api.get(`${EVENT_API}/runner/awards`, {
    params: query,
  })) as RunnerPrizeAwardsPagedDto;
  return {
    ...raw,
    items: (raw.items ?? []).map(normalizeAward),
  };
}

export async function submitMyAwardBankInfo(
  awardId: string,
  body: {
    bankName: string;
    bankAccountNumber: string;
    bankAccountHolder: string;
    bankNote?: string;
    applyToAllPending?: boolean;
  },
): Promise<EventPrizeAwardDto> {
  const raw = (await api.put(
    `${EVENT_API}/runner/awards/${awardId}/bank-info`,
    body,
  )) as EventPrizeAwardDto;
  return normalizeAward(raw);
}

export async function confirmMyAwardReceived(
  awardId: string,
  note?: string,
): Promise<EventPrizeAwardDto> {
  const raw = (await api.post(
    `${EVENT_API}/runner/awards/${awardId}/confirm-received`,
    { note: note?.trim() || undefined },
  )) as EventPrizeAwardDto;
  return normalizeAward(raw);
}
