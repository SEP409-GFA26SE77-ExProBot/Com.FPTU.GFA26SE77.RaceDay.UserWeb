export interface DistancePriceTypeDto {
  key?: string;
  name?: string;
  dateFrom?: string;
  dateTo?: string;
  price?: number;
}

export interface DistancePricingDto {
  basePrice?: number;
  types?: DistancePriceTypeDto[];
  /** Older events used phases instead of types. */
  phases?: DistancePriceTypeDto[];
}

export interface OrganizerDistanceDto {
  id: string;
  name: string;
  distanceKm: number;
  capacity: number;
  registeredCount: number;
  basePrice: number;
  /** Alias legacy — một số response cũ dùng `price` thay `basePrice`. */
  price?: number;
  currency: string;
  /** Chip BXH / BIB prefix: 5KM | HM | M | OTHER … */
  type?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  /** Ngày xuất phát riêng của cự ly (yyyy-MM-dd); null = theo ngày giải. */
  startDate?: string | null;
  /** Ngày cut-off riêng của cự ly (yyyy-MM-dd); null = cùng ngày xuất phát. */
  endDate?: string | null;
  bibPrefix?: string | null;
  bibRangeStart?: number | null;
  bibRangeEnd?: number | null;
  bibStartNumber?: number | null;
  bibEndNumber?: number | null;
  bibNextNumber?: number | null;
}

export interface OrganizerDistancesDetailDto {
  eventId: string;
  status: string;
  distances: OrganizerDistanceDto[];
  ticketPricing?: {
    byDistanceName?: Record<string, DistancePricingDto>;
    phases?: (DistancePriceTypeDto & { pricesByDistanceName?: Record<string, number> })[];
  } | null;
  registrationOpensAtUtc?: string | null;
  registrationClosesAtUtc?: string | null;
}

export interface ReplaceEventDistancesRequest {
  distances: {
    id?: string;
    name: string;
    distanceKm: number;
    capacity: number;
    basePrice: number;
    /** Chip BXH / gợi ý prefix BIB: 5KM | 10KM | HM | M | … */
    type?: string | null;
    startAt?: string | null;
    endAt?: string | null;
    /** yyyy-MM-dd; null = theo ngày giải. */
    startDate?: string | null;
    /** yyyy-MM-dd; null = cùng ngày xuất phát của cự ly. */
    endDate?: string | null;
  }[];
  ticketPricing: { byDistanceName: Record<string, DistancePricingDto> };
}
