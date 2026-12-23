import { validateEvidenceLinks } from "@/lib/prize-evidence";
/** Giải thưởng (BTC cấu hình) và trao thưởng (VĐV nhập STK, BTC xác nhận chuyển). */
import api from "@/config/axios";
import { invalidateEventCache } from "@/api/events";
import type {
  ConfirmPrizeEvidenceRequest,
  ReportPrizeNotReceivedRequest,
  EventPrizeDto,
  EventPrizeInput,
  OrganizerPrizeAwardDto,
  OrganizerPrizeAwardsDto,
  PrizeBankAccountInput,
  RegistrationPrizeDto,
} from "@/dto/prize.dto";

const EVENT_API = "api/v1/event";

/** PUT /organizer/{eventId}/prizes — thay toàn bộ giải thưởng (chỉ khi giải nháp / bị từ chối). */
export async function replaceEventPrizes(eventId: string, prizes: EventPrizeInput[]): Promise<EventPrizeDto[]> {
  const data = (await api.put(`${EVENT_API}/organizer/${eventId}/prizes`, { prizes })) as EventPrizeDto[];
  invalidateEventCache(eventId);
  return Array.isArray(data) ? data : [];
}

/** PUT /registrations/{id}/prize/bank-account — VĐV nhập / sửa STK nhận tiền thưởng. */
export async function submitPrizeBankAccount(
  registrationId: string,
  body: PrizeBankAccountInput
): Promise<RegistrationPrizeDto> {
  return (await api.put(`${EVENT_API}/registrations/${registrationId}/prize/bank-account`, body)) as RegistrationPrizeDto;
}

/** POST /registrations/{id}/prize/received — VĐV xác nhận đã nhận tiền. */
export async function confirmPrizeReceived(
  registrationId: string, body: ConfirmPrizeEvidenceRequest, signal?: AbortSignal
): Promise<RegistrationPrizeDto> {
  validateEvidenceLinks(body.evidenceLinks);
  return (await api.post(`${EVENT_API}/registrations/${registrationId}/prize/received`, body, { signal })) as RegistrationPrizeDto;
}

/** POST /registrations/{id}/prize/not-received — VĐV báo chưa nhận được tiền (gửi Manager + BTC). */
export async function reportPrizeNotReceived(
  registrationId: string,
  body: ReportPrizeNotReceivedRequest,
  signal?: AbortSignal
): Promise<RegistrationPrizeDto> {
  validateEvidenceLinks(body.evidenceLinks ?? [], true);
  if ((body.note?.length ?? 0) > 500) throw new Error("Invalid note");
  return (await api.post(`${EVENT_API}/registrations/${registrationId}/prize/not-received`, body, { signal })) as RegistrationPrizeDto;
}

/** GET /organizer/{eventId}/prize-awards — danh sách VĐV trúng giải + STK. */
export async function listOrganizerPrizeAwards(eventId: string, signal?: AbortSignal): Promise<OrganizerPrizeAwardsDto> {
  const data = (await api.get(`${EVENT_API}/organizer/${eventId}/prize-awards`, { signal })) as OrganizerPrizeAwardsDto;
  return {
    items: Array.isArray(data?.items) ? data.items : [],
    distances: Array.isArray(data?.distances) ? data.distances : [],
  };
}

/** POST /organizer/{eventId}/prize-awards/{awardId}/confirm-paid — BTC xác nhận đã chuyển tiền. */
export async function confirmPrizePaid(
  eventId: string, awardId: string, body: ConfirmPrizeEvidenceRequest, signal?: AbortSignal
): Promise<OrganizerPrizeAwardDto> {
  validateEvidenceLinks(body.evidenceLinks);
  return (await api.post(
    `${EVENT_API}/organizer/${eventId}/prize-awards/${awardId}/confirm-paid`, body, { signal }
  )) as OrganizerPrizeAwardDto;
}
