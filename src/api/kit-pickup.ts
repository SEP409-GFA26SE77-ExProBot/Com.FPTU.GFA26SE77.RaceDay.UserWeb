/** Giờ & địa điểm nhận race kit — BE Event `GET /event/{id}/kit-pickup`, `PUT /event/organizer/{id}/kit-pickup`. */
import api from "@/config/axios";

export type KitPickupInfo = {
  /** Khung giờ hiệu lực (BTC đặt hoặc mặc định). Null khi giải chưa có giờ xuất phát. */
  opensAtUtc: string | null;
  closesAtUtc: string | null;
  /** Cùng khung giờ, dạng "yyyy-MM-ddTHH:mm" giờ Việt Nam. */
  opensAtLocal: string | null;
  closesAtLocal: string | null;
  location: string | null;
  /** true = BTC chưa đặt, đang dùng mặc định (giờ xuất phát − 3 giờ → giờ xuất phát). */
  isDefault: boolean;
  /** Giá trị BTC đã lưu ("yyyy-MM-ddTHH:mm" giờ Việt Nam); null = dùng mặc định. */
  configuredOpensAt: string | null;
  configuredClosesAt: string | null;
};

export async function getKitPickup(eventId: string): Promise<KitPickupInfo> {
  return (await api.get(`api/v1/event/${encodeURIComponent(eventId)}/kit-pickup`)) as KitPickupInfo;
}

export async function openSimulationRunnerCheckIn(eventId: string): Promise<KitPickupInfo> {
  return (await api.post(
    `api/v1/event/organizer/${encodeURIComponent(eventId)}/simulation/open-runner-check-in`,
  )) as KitPickupInfo;
}

/** Bỏ trống cả opensAt và closesAt = dùng mặc định. */
export async function updateKitPickup(
  eventId: string,
  body: { opensAt: string | null; closesAt: string | null; location: string | null },
): Promise<KitPickupInfo> {
  return (await api.put(
    `api/v1/event/organizer/${encodeURIComponent(eventId)}/kit-pickup`,
    body,
  )) as KitPickupInfo;
}
