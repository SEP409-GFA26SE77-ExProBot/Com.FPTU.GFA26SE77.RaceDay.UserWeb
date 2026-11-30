/**
 * Thông báo nhân sự của giải (chỉ xem): ai làm gì, lúc nào.
 * BE Positioning → RaceMonitoring `GET /positioning/events/{id}/staff-incidents`.
 */
import api from "@/config/axios";

/**
 * LeftZone = rời vùng hoạt động, ReturnedToZone = quay lại vùng, Report = báo cáo sự cố từ app Staff,
 * BroomArrived = xe chốt đoàn tới checkpoint (zoneName = checkpoint, description = BIB bị chuyển DNF).
 */
export type StaffActivityType = "LeftZone" | "ReturnedToZone" | "Report" | "BroomArrived";

/** Bộ lọc: Zone = rời/quay lại vùng, Report = báo cáo, Broom = xe chốt đoàn. Bỏ trống = tất cả. */
export type StaffActivityGroup = "Zone" | "Report" | "Broom";

export type StaffIncidentType =
  | "Weather"
  | "CourseHazard"
  | "Medical"
  | "Security"
  | "Logistics"
  | "Other";

export type StaffActivity = {
  /** Ổn định cho từng thông báo: "{incidentId}:{type}". */
  id: string;
  incidentId: string;
  type: StaffActivityType;
  userId: string;
  staffName: string;
  /** Vai trò lúc ghi nhận, có thể nhiều vai trò cách nhau bằng dấu phẩy ("photographer, race-staff"). */
  role: string;
  /** Tên các vùng được phân công. */
  zoneName: string | null;
  incidentType: StaffIncidentType | null;
  description: string | null;
  photoUrl: string | null;
  /** Không có với ReturnedToZone (không lưu vị trí lúc quay lại) và báo cáo gửi không kèm GPS. */
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  /** Thời điểm của thông báo: lúc rời vùng, lúc quay lại, hoặc lúc gửi báo cáo. */
  occurredAtUtc: string;
  /** Chỉ thông báo vùng: lúc rời vùng. */
  leftZoneAtUtc: string | null;
  /** Chỉ thông báo vùng: lúc quay lại; null khi vẫn đang ở ngoài. */
  returnedAtUtc: string | null;
  /** Chỉ BroomArrived: số VĐV chuyển DNF; null khi hệ thống còn chờ (khoảng 2 phút cho dữ liệu chip đến muộn). */
  dnfCount?: number | null;
  dnfAppliedAtUtc?: string | null;
};

export type StaffActivityPage = {
  items: StaffActivity[];
  total: number;
  page: number;
  pageSize: number;
  /** Số thông báo rời + quay lại vùng của cả giải. */
  zoneCount: number;
  reportCount: number;
  currentlyOutsideCount: number;
  serverNowUtc: string;
  /** Số lần xe chốt đoàn tới checkpoint. */
  broomCount?: number;
};

export type StaffActivityQuery = {
  group?: StaffActivityGroup;
  search?: string;
  page?: number;
  pageSize?: number;
};

/** GET thông báo nhân sự của giải (chỉ BTC của giải hoặc Admin), mới nhất trước. */
export async function listStaffActivity(
  eventId: string,
  query: StaffActivityQuery = {},
): Promise<StaffActivityPage> {
  return (await api.get(
    `api/v1/positioning/events/${encodeURIComponent(eventId)}/staff-incidents`,
    {
      params: {
        group: query.group,
        search: query.search?.trim() || undefined,
        page: query.page ?? 1,
        pageSize: query.pageSize ?? 30,
      },
    },
  )) as StaffActivityPage;
}
