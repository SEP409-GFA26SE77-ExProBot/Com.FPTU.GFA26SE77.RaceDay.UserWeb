// DTOs matching the RaceDay Event API response shapes
import type { RaceStatus } from "@/dto/race-status.dto";
import type { EventPrizeDto, RegistrationPrizeDto } from "@/dto/prize.dto";

export interface CoordinatesDto {
  lat: number;
  lng: number;
}

export interface EventDistanceDto {
  id: string;
  type: string;
  name: string;
  distanceKm: number;
  capacity: number;
  /** Giá gốc / fallback khi không có type ticket đang mở */
  basePrice: number;
  /** @deprecated dùng basePrice */
  price?: number;
  currency: string;
  color?: string;
  /** Giờ xuất phát cự ly (HH:mm:ss) */
  startAt?: string | null;
  /** Giờ kết thúc / cutoff cự ly */
  endAt?: string | null;
  /** Ngày xuất phát của cự ly (yyyy-MM-dd), đã tính theo ngày giải khi cự ly không có ngày riêng */
  startDate?: string | null;
  /** Ngày cut-off của cự ly (yyyy-MM-dd) */
  endDate?: string | null;
  checkpoints?: unknown[] | null;
  osrmWaypoints?: unknown | null;
  leafletPolyline?: unknown | null;
  geoJson?: unknown | null;
  // Computed / returned by BE
  registeredCount?: number;
  /** Prefix BIB theo cự ly (vd. 5K, HM) */
  bibPrefix?: string | null;
  /** Từ số dải (1–9999) */
  bibRangeStart?: number | null;
  /** Đến số dải (1–9999) */
  bibRangeEnd?: number | null;
}

/** Legacy matrix type × distance name */
export interface TicketPricingTypeMatrixDto {
  key: string;
  name: string;
  dateFrom: string;
  dateTo: string;
  pricesByDistanceName: Record<string, number>;
}

export interface TicketPricingTypeDto {
  key?: string;
  name?: string;
  dateFrom?: string;
  dateTo?: string;
  price?: number;
}

export interface TicketPricingByDistanceDto {
  basePrice?: number;
  /** Đợt giá (early / late / …) — tên tự đặt, không hardcode */
  types?: TicketPricingTypeDto[];
  /** @deprecated đọc legacy — dùng types */
  phases?: TicketPricingTypeDto[];
}

export interface TicketPricingDto {
  /** Legacy matrix */
  types?: TicketPricingTypeMatrixDto[];
  /** @deprecated đọc legacy — dùng types */
  phases?: TicketPricingTypeMatrixDto[];
  /** Format hồ sơ distances hiện tại */
  byDistanceName?: Record<string, TicketPricingByDistanceDto>;
}

export interface OrganizerInfoDto {
  name: string;
  email: string;
  phone: string;
  legalEntity?: string;
  website?: string;
  verified?: boolean;
  beneficiaryAccount?: {
    accountHolder: string;
    accountNumber: string;
    bankName: string;
    branch?: string;
    swiftCode?: string;
    transferNote?: string;
  };
}

export interface EventDocumentDto {
  documentKey: string;
  title: string;
  fileName: string;
  fileUrl: string;
  required: boolean;
}

export interface RaceEventDto {
  id: string;
  name: string;
  tagline?: string;
  bannerImage?: string;
  location: string;
  coordinates?: CoordinatesDto;
  date: string;
  startTime?: string;
  /** Ngày kết thúc giải (yyyy-MM-dd) */
  endDate?: string | null;
  description?: string;
  totalRunners?: number;
  status: string;
  organizer?: OrganizerInfoDto;
  weather?: Record<string, unknown>;
  permitDocument?: unknown;
  ticketPricing?: Record<string, unknown>;
  merchandise?: Record<string, unknown>;
  rules?: Record<string, unknown>;
  /** Giải thưởng (bảng event_prizes). Chỉ có ở GET /event/{id}. */
  prizes?: EventPrizeDto[] | null;
  documents?: EventDocumentDto[];
  distances: EventDistanceDto[];
  organizerUserId?: string;
  /** Lý do từ chối hồ sơ giải (khi status = rejected) */
  rejectionReason?: string | null;
  /** Gói đã mua — quy mô VĐV khóa theo ParticipantCap gói */
  packagePurchaseId?: string | null;
  packageExpiresAtUtc?: string | null;
  /** BTC huỷ giải lúc nào (status = cancelled). */
  cancelledAtUtc?: string | null;
  cancellationReason?: string | null;
  registrationOpensAtUtc?: string | null;
  registrationClosesAtUtc?: string | null;
  /** @deprecated Legacy cấp giải — SoT BIB nằm trên distances[].bib* */
  bibPrefix?: string | null;
  /** @deprecated Legacy cấp giải — dùng distances[].bibRangeStart */
  bibRangeStart?: number | null;
  /** @deprecated Legacy cấp giải — dùng distances[].bibRangeEnd */
  bibRangeEnd?: number | null;
  createdAt?: string;
  updatedAt?: string;
  createdAtUtc?: string;
  updatedAtUtc?: string;
}

export interface RaceEventListItemDto {
  id: string;
  name: string;
  tagline?: string;
  bannerImage?: string;
  location: string;
  date: string;
  endDate?: string | null;
  status: string;
  registrationOpensAtUtc?: string | null;
  registrationClosesAtUtc?: string | null;
  /** Chủ giải — trang «Sự kiện» ẩn giải của chính người xem */
  organizerUserId?: string | null;
  totalRunners?: number;
  activeRunners?: number;
  /** Chip labels (tên cự ly) — trước đây từng là type mặt đường "road" */
  distanceTypes?: string[];
  /** Km thực tế từ list API — dùng filter bucket */
  distanceKms?: number[];
  /** Giá thấp nhất hiện tại (phase/base) — list API; dùng filter giá */
  minPrice?: number | null;
  organizerName?: string;
  distances?: EventDistanceDto[];
  organizer?: OrganizerInfoDto;
}

export interface RegistrationTimelineItemDto {
  /** Registered | Paid | Confirmed | TicketActivated | CheckedIn | KitCollected | KitNotReceivedReported | Running | StartChip | Finished | DNS | DNF | DQ … */
  step: string;
  occurredAtUtc: string;
  note?: string | null;
}

export interface CreateRegistrationDto {
  distanceId: string;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth?: string;
  gender: string;
  idNumber?: string;
  heightCm?: number;
  weightKg?: number;
  bloodType?: string;
  emergencyName: string;
  emergencyPhone: string;
  /** Ba/Mẹ | Chồng/Vợ | Anh/Chị/Em | Người thân | Bạn bè */
  emergencyRelation?: string;
  shirtType?: string;
  shirtSize?: string;
  shirtColor?: string;
  /** Tên in trên BIB */
  bibName?: string;
  medicalCodes?: string[];
  /** Thuốc đặc trị đang sử dụng, do VĐV tự khai */
  medication?: string;
  healthCertFileName?: string;
  healthCertUrl?: string;
  liabilityAccepted: boolean;
}

export interface RegistrationDto {
  id: string;
  userId: string;
  eventId: string;
  distanceId: string;
  /** Ngày xuất phát của cự ly đã đăng ký (yyyy-MM-dd) */
  raceDate?: string | null;
  status: string; // pending_payment | pending_approval | confirmed | finished | rejected | cancelled
  raceStatus?: RaceStatus | null;
  fullName: string;
  email: string;
  phone: string;
  dateOfBirth?: string;
  gender?: string;
  idNumber?: string;
  heightCm?: number;
  weightKg?: number;
  bloodType?: string;
  emergencyName?: string;
  emergencyPhone?: string;
  emergencyRelation?: string;
  shirtType?: string;
  shirtSize?: string;
  shirtColor?: string;
  bibName?: string;
  medicalCodes?: string[];
  medication?: string | null;
  healthCertFileName?: string;
  healthCertUrl?: string;
  liabilityAccepted?: boolean;
  bibNumber?: string;
  /** null khi VĐV chưa bấm «Tôi muốn check-in». */
  qrPayload?: string;
  /** UTC khi VĐV bấm «Tôi muốn check-in»; null = chưa có QR. */
  ticketActivatedAtUtc?: string | null;
  /** BE: người đang xem là chủ vé và chưa bấm «Tôi muốn check-in». */
  canActivateTicket?: boolean;
  requiresTicketClaim?: boolean;
  claimedAtUtc?: string | null;
  ticketSuspended?: boolean;
  rejectionReason?: string;
  reviewedByName?: string | null;
  reviewedBy?: string | null;
  reviewedAtUtc?: string | null;
  createdAt?: string;
  updatedAt?: string;
  createdAtUtc?: string;
  updatedAtUtc?: string;
  /** UTC khi staff quét QR check-in (confirmed) */
  checkedInAtUtc?: string | null;
  checkedInByUserId?: string | null;
  /** UTC hết hạn giữ chỗ capacity khi pending_payment */
  slotHeldUntilUtc?: string | null;
  /** Giờ súng — mốc VĐV bắt đầu tham gia (chỉ hiển thị, không dùng tính giờ). */
  startedAtUtc?: string | null;
  /** Lần đọc đầu tiên ở thảm xuất phát — chip time tính từ đây. */
  startChipAtUtc?: string | null;
  finishedAtUtc?: string | null;
  resultSeconds?: number | null;
  /** Staff bấm «Xác nhận đã nhận kit». */
  kitCollectedAtUtc?: string | null;
  hasKitPhoto?: boolean;
  /** Thuộc đơn đăng ký nhóm (null = đăng ký lẻ). */
  groupId?: string | null;
  /** true = người được đăng ký hộ (không phải chủ tài khoản). */
  isProxy?: boolean;
  /** VĐV đã bấm «Chưa nhận kit». */
  kitNotReceivedReportedAtUtc?: string | null;
  kitSupport?: {
    status: "pending" | "resolved";
    reportedAtUtc: string;
    note?: string | null;
    resolvedAtUtc?: string | null;
    outcome?: "supplemented" | "verified" | "other" | null;
    resolutionNote?: string | null;
    hasResolutionPhoto: boolean;
  } | null;
  /** BE: được báo chưa nhận kit (đã nhận kit, chưa báo, chưa Running). */
  canReportKitNotReceived?: boolean;
  /** BTC đã công bố kết quả cự ly này. */
  resultsPublished?: boolean;
  /** Các mốc đã qua, cũ → mới. */
  timeline?: RegistrationTimelineItemDto[] | null;
  /** Giải thưởng / trạng thái trao thưởng — chỉ có ở API của chính VĐV; null khi cự ly chưa công bố. */
  prize?: RegistrationPrizeDto | null;
  /** Giải của vé này đã bị BTC huỷ (hoàn tiền: yêu cầu hoàn của Finance, Manager duyệt). */
  eventCancelled?: boolean;
  eventCancellationReason?: string | null;
  // Populated by BE join
  eventName?: string;
  distanceName?: string;
  distanceKm?: number;
  /** Giá chốt lúc tạo ĐK (phase) — không phải list price gốc */
  price?: number | null;
  pricePhaseKey?: string | null;
  pricePhaseName?: string | null;
  distancePrice?: number;
  distanceCurrency?: string;
}
