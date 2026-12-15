/** BTC huỷ giải. Hoàn tiền vé đi qua yêu cầu hoàn của Finance (VĐV nhập STK, Manager duyệt + chuyển VietQR). */
import api from "@/config/axios";
import { invalidateEventCache } from "@/api/events";

const EVENT_API = "api/v1/event";

export interface CancelRaceEventResultDto {
  /** Số vé đã thanh toán được chuyển sang Finance để tạo yêu cầu hoàn 100%. */
  refundCount: number;
  refundTotal: number;
  cancelledUnpaidCount: number;
  notifiedCount: number;
}

/** POST /organizer/{eventId}/cancel — BTC huỷ giải, có hiệu lực ngay. */
export async function cancelRaceEvent(eventId: string, reason: string): Promise<CancelRaceEventResultDto> {
  const data = (await api.post(`${EVENT_API}/organizer/${eventId}/cancel`, { reason })) as CancelRaceEventResultDto;
  invalidateEventCache(eventId);
  return data;
}
