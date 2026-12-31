/** Giờ & địa điểm nhận race kit — BE Event `GET /event/{id}/kit-pickup`, `PUT /event/organizer/{id}/kit-pickup`. */
import { notifyEventStatusChanged } from "@/api/events";
import api from "@/config/axios";

/** Khung giờ check-in và nhận kit của một cự ly. */
export type DistanceCheckInWindow = {
  distanceId: string;
  name: string;
  /** Khung giờ VĐV của cự ly phải theo: khung riêng, không có thì khung chung, chưa đặt gì thì mặc định. */
  opensAtUtc: string | null;
  closesAtUtc: string | null;
  opensAtLocal: string | null;
  closesAtLocal: string | null;
  /** Khung riêng BTC đã lưu cho cự ly ("yyyy-MM-ddTHH:mm" giờ Việt Nam); null = không có khung riêng. */
  configuredOpensAt: string | null;
  configuredClosesAt: string | null;
  /** Thời điểm bấm «Xuất phát = bây giờ»; từ lúc này cự ly không nhận check-in nữa. */
  startedAtUtc: string | null;
};

export type KitPickupInfo = {
  /** Khung chung của giải (BTC đặt hoặc mặc định). Null khi giải chưa có giờ xuất phát. */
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
  distances: DistanceCheckInWindow[];
};

export async function getKitPickup(eventId: string): Promise<KitPickupInfo> {
  return (await api.get(`api/v1/event/${encodeURIComponent(eventId)}/kit-pickup`)) as KitPickupInfo;
}

/** Mở check-in 60 phút cho một cự ly, các cự ly khác giữ nguyên khung giờ. */
export async function openSimulationRunnerCheckIn(eventId: string, distanceId: string): Promise<KitPickupInfo> {
  const info = (await api.post(
    `api/v1/event/organizer/${encodeURIComponent(eventId)}/distances/${encodeURIComponent(distanceId)}/simulation/open-runner-check-in`,
  )) as KitPickupInfo;
  notifyEventStatusChanged(eventId);
  return info;
}

/**
 * Bỏ trống cả opensAt và closesAt = dùng mặc định.
 * distances: khung riêng từng cự ly, bỏ trống cả hai giờ = theo khung chung; cự ly không gửi lên thì giữ nguyên.
 */
export async function updateKitPickup(
  eventId: string,
  body: {
    opensAt: string | null;
    closesAt: string | null;
    location: string | null;
    distances?: { distanceId: string; opensAt: string | null; closesAt: string | null }[];
  },
): Promise<KitPickupInfo> {
  return (await api.put(
    `api/v1/event/organizer/${encodeURIComponent(eventId)}/kit-pickup`,
    body,
  )) as KitPickupInfo;
}
