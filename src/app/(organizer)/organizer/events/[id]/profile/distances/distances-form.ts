import type {
  DistancePriceTypeDto,
  OrganizerDistanceDto,
  OrganizerDistancesDetailDto,
  ReplaceEventDistancesRequest,
} from "@/dto/event-distance.dto";
import {
  formatBibPreview,
  normalizeDistanceType,
  type DistanceLeaderboardCode,
} from "@/lib/distance-types";
import { todayYmdLocal } from "@/lib/event-lifecycle";
import { timeOnlyToInput } from "../_shared";

/**
 * Slot cố định = catalog BE (trừ OTHER).
 * OTHER: thêm riêng, nhập km tự do — khớp EventPermitRegistration / BIB.
 */
export const FIXED_TYPE_SLOTS = [
  { type: "3KM" as const, km: 3, label: "3 km" },
  { type: "5KM" as const, km: 5, label: "5 km" },
  { type: "10KM" as const, km: 10, label: "10 km" },
  { type: "15KM" as const, km: 15, label: "15 km" },
  { type: "HM" as const, km: 21, label: "21 km · HM" },
  { type: "M" as const, km: 42, label: "42 km · M" },
] as const;

export type FixedLeaderboardType = (typeof FIXED_TYPE_SLOTS)[number]["type"];

export type PriceType = {
  key: string;
  name: string;
  dateFrom: string;
  dateTo: string;
  price: string;
};

export type DistanceRow = {
  /** `slot-5KM` | `other-<id>` */
  rowKey: string;
  id?: string;
  type: DistanceLeaderboardCode;
  /** Km gửi BE — OTHER cho sửa; slot cố định khóa theo type. */
  distanceKm: string;
  kmLocked: boolean;
  selected: boolean;
  name: string;
  capacity: string;
  registeredCount: number;
  startAt: string;
  endAt: string;
  /** Ngày xuất phát riêng (yyyy-MM-dd); "" = theo ngày giải. */
  startDate: string;
  /** Ngày cut-off riêng (yyyy-MM-dd); "" = cùng ngày xuất phát. */
  endDate: string;
  types: PriceType[];
};

function isRegular(type: Pick<DistancePriceTypeDto, "key">) {
  return ["regular", "standard", "base"].includes(
    (type.key ?? "").trim().toLowerCase()
  );
}

function defaultTypes(
  distance: OrganizerDistanceDto | undefined,
  data: OrganizerDistancesDetailDto
): PriceType[] {
  const pricing = distance
    ? data.ticketPricing?.byDistanceName?.[distance.name]
    : undefined;
  const legacy = distance
    ? data.ticketPricing?.phases?.map((p) => ({
        ...p,
        price: p.pricesByDistanceName?.[distance.name] ?? 0,
      }))
    : undefined;
  const types = pricing?.types ?? pricing?.phases ?? legacy ?? [];
  const regular = types.find(isRegular);
  return [
    {
      key: "regular",
      name: "Regular",
      dateFrom: regular?.dateFrom ?? "",
      dateTo: regular?.dateTo ?? "",
      price: String(
        regular?.price ?? pricing?.basePrice ?? distance?.basePrice ?? 0
      ),
    },
    ...types
      .filter((t) => !isRegular(t))
      .map((t) => ({
        key: t.key ?? "",
        name: t.name ?? "",
        dateFrom: t.dateFrom ?? "",
        dateTo: t.dateTo ?? "",
        price: String(t.price ?? 0),
      })),
  ];
}

function emptyFixedRow(
  slot: (typeof FIXED_TYPE_SLOTS)[number],
  types: PriceType[]
): DistanceRow {
  return {
    rowKey: `slot-${slot.type}`,
    type: slot.type,
    distanceKm: String(slot.km),
    kmLocked: true,
    selected: false,
    name: `${slot.km}K`,
    capacity: "100",
    registeredCount: 0,
    startAt: "",
    endAt: "",
    startDate: "",
    endDate: "",
    types,
  };
}

/** Giả lập có thể lưu cut-off qua nửa đêm mà không có ngày riêng: BE hiểu là hôm sau ngày xuất phát. */
function savedEndDate(d: OrganizerDistanceDto, eventDate: string): string {
  if (d.endDate) return d.endDate;
  const start = d.startDate || eventDate;
  return validDate(start) && d.startAt && d.endAt && d.endAt < d.startAt
    ? new Date((dayNumber(start) + 1) * DAY_MS).toISOString().slice(0, 10)
    : "";
}

function rowFromDistance(
  d: OrganizerDistanceDto,
  type: DistanceLeaderboardCode,
  data: OrganizerDistancesDetailDto,
  rowKey: string,
  kmLocked: boolean,
  eventDate: string
): DistanceRow {
  return {
    rowKey,
    id: d.id,
    type,
    distanceKm: String(d.distanceKm),
    kmLocked,
    selected: true,
    name: d.name,
    capacity: String(d.capacity ?? 100),
    registeredCount: d.registeredCount ?? 0,
    startAt: timeOnlyToInput(d.startAt ?? ""),
    endAt: timeOnlyToInput(d.endAt ?? ""),
    startDate: d.startDate ?? "",
    endDate: savedEndDate(d, eventDate),
    types: defaultTypes(d, data),
  };
}

/** Type cố định (không OTHER) từ km gần đúng. */
export function suggestFixedTypeFromKm(
  km: number
): FixedLeaderboardType | null {
  if (!Number.isFinite(km)) return null;
  if (Math.abs(km - 3) < 0.05) return "3KM";
  if (Math.abs(km - 5) < 0.05) return "5KM";
  if (Math.abs(km - 10) < 0.05) return "10KM";
  if (Math.abs(km - 15) < 0.05) return "15KM";
  if (Math.abs(km - 21) < 0.6 || Math.abs(km - 21.0975) < 0.35) return "HM";
  if (Math.abs(km - 42) < 0.6 || Math.abs(km - 42.195) < 0.4) return "M";
  return null;
}

export function resolveSlotType(
  d: Pick<OrganizerDistanceDto, "type" | "distanceKm">
): DistanceLeaderboardCode {
  const code = normalizeDistanceType(d.type, d.distanceKm);
  if (code !== "OTHER") return code;
  return suggestFixedTypeFromKm(d.distanceKm) ?? "OTHER";
}

export function createDistanceRows(
  data: OrganizerDistancesDetailDto,
  eventDate = ""
): DistanceRow[] {
  const blankTypes: PriceType[] = [
    {
      key: "regular",
      name: "Regular",
      dateFrom: "",
      dateTo: "",
      price: "0",
    },
  ];

  const fixed = new Map<FixedLeaderboardType, DistanceRow>(
    FIXED_TYPE_SLOTS.map((s) => [s.type, emptyFixedRow(s, blankTypes)])
  );
  const others: DistanceRow[] = [];

  for (const d of data.distances) {
    const type = resolveSlotType(d);
    if (type === "OTHER") {
      others.push(
        rowFromDistance(d, "OTHER", data, `other-${d.id}`, false, eventDate)
      );
      continue;
    }
    const existing = fixed.get(type as FixedLeaderboardType);
    if (!existing) {
      others.push(
        rowFromDistance(d, type, data, `other-${d.id}`, false, eventDate)
      );
      continue;
    }
    if (existing.selected) {
      throw new Error(
        `Giải có hai cự ly cùng type ${type}. Không thể chỉnh bằng mẫu cố định.`
      );
    }
    fixed.set(
      type as FixedLeaderboardType,
      rowFromDistance(d, type, data, `slot-${type}`, true, eventDate)
    );
  }

  return sharePriceTypes([
    ...FIXED_TYPE_SLOTS.map((s) => fixed.get(s.type)!),
    ...others,
  ]);
}

export function addOtherDistanceRow(rows: DistanceRow[]): DistanceRow[] {
  const templateTypes =
    rows.find((r) => r.selected)?.types ??
    rows[0]?.types ?? [
      {
        key: "regular",
        name: "Regular",
        dateFrom: "",
        dateTo: "",
        price: "0",
      },
    ];
  const types = templateTypes.map((t) => ({
    ...t,
    price: t.key === "regular" ? t.price : "",
  }));
  const next: DistanceRow = {
    rowKey: `other-new-${Date.now()}`,
    type: "OTHER",
    distanceKm: "",
    kmLocked: false,
    selected: true,
    name: "Cự ly khác",
    capacity: "100",
    registeredCount: 0,
    startAt: "",
    endAt: "",
    startDate: "",
    endDate: "",
    types,
  };
  return sharePriceTypes([...rows, next]);
}

export function removeOtherDistanceRow(
  rows: DistanceRow[],
  rowKey: string
): DistanceRow[] {
  const row = rows.find((r) => r.rowKey === rowKey);
  if (!row || row.type !== "OTHER") return rows;
  if (row.registeredCount > 0) return rows;
  return sharePriceTypes(rows.filter((r) => r.rowKey !== rowKey));
}

/** One shared set of definitions, with an independent amount for each distance. */
export function sharePriceTypes(rows: DistanceRow[]): DistanceRow[] {
  const regular = rows.find((r) => r.selected)?.types[0] ?? rows[0]?.types[0];
  if (!regular) return rows;
  const identity = (type: PriceType) =>
    JSON.stringify([
      type.key.trim().toLowerCase(),
      type.name,
      type.dateFrom,
      type.dateTo,
    ]);
  const definitions = new Map<string, PriceType>();
  for (const row of rows) {
    for (const type of row.types.slice(1)) definitions.set(identity(type), type);
  }
  return rows.map((row) => ({
    ...row,
    types: [
      { ...regular, price: row.types[0]?.price ?? "0" },
      ...Array.from(definitions, ([id, definition]) => ({
        ...definition,
        price: row.types.slice(1).find((t) => identity(t) === id)?.price ?? "",
      })),
    ],
  }));
}

export function addSharedPriceType(rows: DistanceRow[]): DistanceRow[] {
  return rows.map((row) => ({
    ...row,
    types: [
      ...row.types,
      { key: "", name: "", dateFrom: "", dateTo: "", price: "" },
    ],
  }));
}

export function updateSharedPriceType(
  rows: DistanceRow[],
  index: number,
  patch: Partial<Omit<PriceType, "price">>
): DistanceRow[] {
  return rows.map((row) => ({
    ...row,
    types: row.types.map((type, i) =>
      i === index ? { ...type, ...patch } : type
    ),
  }));
}

export function removeSharedPriceType(
  rows: DistanceRow[],
  index: number
): DistanceRow[] {
  if (index === 0) return rows;
  return rows.map((row) => ({
    ...row,
    types: row.types.filter((_, i) => i !== index),
  }));
}

export function requiresRegularDates(types: PriceType[]): boolean {
  return types.some((type) => {
    const key = type.key.trim().toLowerCase();
    return key.includes("early") || key.includes("late");
  });
}

function validDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

const DAY_MS = 86_400_000;

function dayNumber(ymd: string): number {
  return Date.parse(`${ymd}T00:00:00Z`) / DAY_MS;
}

/** Các ngày của giải (yyyy-MM-dd): ngày riêng của cự ly phải nằm trong khoảng này. */
export type EventDays = { from: string; to: string };

export function extractEventDays(
  date?: string | null,
  endDate?: string | null
): EventDays | null {
  const from = (date ?? "").slice(0, 10);
  const to = (endDate ?? "").slice(0, 10);
  if (!validDate(from)) return null;
  return { from, to: validDate(to) && to > from ? to : from };
}

/** Ngày xuất phát và ngày cut-off đang áp dụng cho cự ly. */
export function getDistanceDays(
  row: Pick<DistanceRow, "startDate" | "endDate">,
  eventDays: EventDays
): { start: string; end: string } {
  const start = row.startDate || eventDays.from;
  return { start, end: row.endDate || start };
}

/** Chọn đúng ngày giải thì bỏ ngày riêng, để cự ly đi theo khi BTC đổi ngày giải. */
export function pickDistanceStartDate(
  row: Pick<DistanceRow, "startDate" | "endDate">,
  eventDays: EventDays,
  value: string
): Pick<DistanceRow, "startDate" | "endDate"> {
  const start = value || eventDays.from;
  return {
    startDate: start === eventDays.from ? "" : start,
    endDate: row.endDate > start ? row.endDate : "",
  };
}

export function pickDistanceEndDate(
  row: Pick<DistanceRow, "startDate" | "endDate">,
  eventDays: EventDays,
  value: string
): Pick<DistanceRow, "endDate"> {
  return { endDate: value === getDistanceDays(row, eventDays).start ? "" : value };
}

export type RegistrationDateWindow = {
  /** YYYY-MM-DD (ngày lịch VN / local của thời điểm mở đăng ký) */
  from: string;
  /** YYYY-MM-DD (ngày lịch VN / local của thời điểm đóng đăng ký) */
  to: string;
};

function isoToVnYmd(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  // Quy đổi nhất quán theo múi giờ Việt Nam (UTC+7), khớp BE TicketPricingValidator.
  const vn = new Date(d.getTime() + 7 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${vn.getUTCFullYear()}-${pad(vn.getUTCMonth() + 1)}-${pad(vn.getUTCDate())}`;
}

export function extractRegistrationDateWindow(
  opensAtUtc?: string | null,
  closesAtUtc?: string | null
): RegistrationDateWindow | null {
  const from = isoToVnYmd(opensAtUtc);
  const to = isoToVnYmd(closesAtUtc);
  if (!from || !to || from > to) return null;
  return { from, to };
}

export function formatYmdVi(ymd: string): string {
  const [y, m, d] = ymd.split("-");
  if (!y || !m || !d) return ymd;
  return `${d}/${m}/${y}`;
}

export function maxYmd(a: string, b: string): string {
  return a >= b ? a : b;
}

export function minYmd(a: string, b: string): string {
  return a <= b ? a : b;
}

export function getPriceTypeDateError(
  type: PriceType,
  regular: PriceType,
  regularDatesRequired: boolean,
  registrationWindow: RegistrationDateWindow | null = null,
  today = todayYmdLocal()
): string | null {
  if (!registrationWindow) {
    return "Cần thiết lập ngày mở đăng ký ở Thông tin cơ bản trước.";
  }
  const key = type.key.trim().toLowerCase();
  const isRegularType = key === "regular";
  const windowLabel = `${formatYmdVi(registrationWindow.from)} – ${formatYmdVi(registrationWindow.to)}`;
  if (
    (type.dateFrom && !validDate(type.dateFrom)) ||
    (type.dateTo && !validDate(type.dateTo))
  ) {
    return "Ngày áp dụng không hợp lệ.";
  }
  if (!type.dateFrom || !type.dateTo) {
    if (isRegularType && regularDatesRequired) {
      return `Nhập khoảng ngày Regular (trong ${windowLabel}) để thiết lập thứ tự Early → Regular → Late.`;
    }
    if (!isRegularType) {
      return `Nhập đầy đủ khoảng ngày áp dụng trong thời gian mở bán (${windowLabel}).`;
    }
    if (type.dateFrom || type.dateTo) return "Nhập cả ngày bắt đầu và kết thúc.";
    return null;
  }
  if (type.dateFrom > type.dateTo) {
    return "Ngày kết thúc phải từ ngày bắt đầu trở đi.";
  }
  if (type.dateFrom < today) {
    return "Ngày bắt đầu không được trước hôm nay.";
  }
  if (type.dateTo < today) {
    return "Ngày kết thúc không được trước hôm nay.";
  }
  if (type.dateFrom < registrationWindow.from) {
    return `Ngày bắt đầu không được trước ngày mở đăng ký (${formatYmdVi(registrationWindow.from)}).`;
  }
  if (type.dateTo > registrationWindow.to) {
    return `Ngày kết thúc không được sau ngày đóng đăng ký (${formatYmdVi(registrationWindow.to)}).`;
  }
  if (!isRegularType && (key.includes("early") || key.includes("late"))) {
    if (
      !regular.dateFrom ||
      !regular.dateTo ||
      !validDate(regular.dateFrom) ||
      !validDate(regular.dateTo) ||
      regular.dateFrom > regular.dateTo
    ) {
      return "Nhập khoảng ngày Regular hợp lệ trước.";
    }
    if (key.includes("early") && type.dateTo >= regular.dateFrom) {
      return "Đợt early phải kết thúc trước ngày bắt đầu Regular.";
    }
    if (key.includes("late") && type.dateFrom <= regular.dateTo) {
      return "Đợt late phải bắt đầu sau ngày kết thúc Regular.";
    }
  }
  return null;
}

export function getPriceTypeError(
  type: PriceType,
  regularPrice: string
): string | null {
  if (!type.name.trim() || !type.key.trim()) {
    return "Nhập tên và key cho loại giá.";
  }
  const price = Number(type.price);
  if (
    !type.price.trim() ||
    !Number.isFinite(price) ||
    price < 0 ||
    price > 100_000_000
  ) {
    return "Giá phải từ 0 đến 100.000.000 VND.";
  }
  const key = type.key.trim().toLowerCase();
  if (key.includes("early") && price >= Number(regularPrice)) {
    return "Key chứa early: giá phải thấp hơn Regular.";
  }
  if (key.includes("late") && price <= Number(regularPrice)) {
    return "Key chứa late: giá phải cao hơn Regular.";
  }
  return null;
}

export function validateDistanceRows(
  rows: DistanceRow[],
  packageCap?: number,
  registrationWindow: RegistrationDateWindow | null = null,
  today = todayYmdLocal(),
  eventDays: EventDays | null = null
): string | null {
  if (!registrationWindow) {
    return "Vui lòng thiết lập ngày mở đăng ký ở mục Thông tin cơ bản trước khi cấu hình cự ly và giá vé.";
  }
  const selected = rows.filter((r) => r.selected);
  if (!selected.length) return "Chọn ít nhất một cự ly.";
  const names = new Set<string>();
  const kms = new Set<string>();
  for (const row of selected) {
    const km = Number(String(row.distanceKm).replace(",", "."));
    const label =
      row.type === "OTHER"
        ? `OTHER (${row.distanceKm || "?"} km)`
        : `${row.type}`;
    const prefix = `${label}: `;
    if (!Number.isFinite(km) || km < 0.1 || km > 500) {
      return prefix + "Km phải từ 0.1 đến 500.";
    }
    const kmKey = km.toFixed(4);
    if (kms.has(kmKey)) {
      return "Hai cự ly không được trùng số km.";
    }
    kms.add(kmKey);
    const name = row.name.trim();
    if (!name || name.length > 100) {
      return prefix + "Tên cự ly cần từ 1 đến 100 ký tự.";
    }
    if (names.has(name.toLowerCase())) {
      return "Tên các cự ly không được trùng nhau.";
    }
    names.add(name.toLowerCase());
    const capacity = Number(row.capacity);
    if (!Number.isInteger(capacity) || capacity < 1 || capacity > 500_000) {
      return prefix + "Sức chứa phải là số nguyên từ 1 đến 500.000.";
    }
    if (capacity < row.registeredCount) {
      return prefix + "Sức chứa không được thấp hơn số VĐV đã đăng ký.";
    }
    let cutoffDays = 0;
    if (eventDays) {
      const { start, end } = getDistanceDays(row, eventDays);
      if (start < eventDays.from || start > eventDays.to || end > eventDays.to) {
        const days =
          eventDays.to > eventDays.from
            ? `${formatYmdVi(eventDays.from)} – ${formatYmdVi(eventDays.to)}`
            : formatYmdVi(eventDays.from);
        return prefix + `Ngày xuất phát và ngày cut-off phải nằm trong ngày của giải (${days}).`;
      }
      cutoffDays = dayNumber(end) - dayNumber(start);
      if (cutoffDays < 0) {
        return prefix + "Ngày cut-off không được trước ngày xuất phát.";
      }
    }
    if (
      row.startAt &&
      row.endAt &&
      cutoffDays * 86_400 + timeToSeconds(row.endAt) - timeToSeconds(row.startAt) <
        MIN_CUTOFF_AFTER_START_MINUTES * 60
    ) {
      return (
        prefix +
        `Giờ kết thúc / cutoff phải sau giờ xuất phát ít nhất ${MIN_CUTOFF_AFTER_START_MINUTES} phút.`
      );
    }
    const regular = row.types[0];
    if (!regular || regular.key !== "regular" || regular.name !== "Regular") {
      return prefix + "Phải có giá Regular.";
    }
    const keys = new Set<string>();
    for (const [index, type] of row.types.entries()) {
      const key = type.key.trim().toLowerCase();
      if (keys.has(key)) {
        return prefix + "Key các loại giá không được trùng nhau.";
      }
      keys.add(key);
      if (index > 0 && isRegular(type)) {
        return (
          prefix +
          "Chỉ được có một loại giá Regular (không dùng key standard/base)."
        );
      }
      const error =
        getPriceTypeDateError(
          type,
          regular,
          requiresRegularDates(row.types),
          registrationWindow,
          today
        ) ?? getPriceTypeError(type, regular.price);
      if (error) return prefix + `${type.name || "Loại giá"}: ${error}`;
    }
  }
  if (
    packageCap &&
    selected.reduce((sum, r) => sum + Number(r.capacity), 0) > packageCap
  ) {
    return `Tổng sức chứa vượt quy mô gói (${packageCap.toLocaleString("vi-VN")} VĐV).`;
  }
  return null;
}

export function buildDistancesPayload(
  rows: DistanceRow[]
): ReplaceEventDistancesRequest {
  const selected = rows.filter((r) => r.selected);
  return {
    distances: selected.map((r) => {
      const km = Number(String(r.distanceKm).replace(",", "."));
      return {
        ...(r.id ? { id: r.id } : {}),
        name: r.name.trim(),
        distanceKm: km,
        type: r.type,
        capacity: Number(r.capacity),
        basePrice: Number(r.types[0].price),
        startAt: r.startAt ? timeWithSeconds(r.startAt) : null,
        endAt: r.endAt ? timeWithSeconds(r.endAt) : null,
        startDate: r.startDate || null,
        endDate: (r.endAt && r.endDate) || null,
      };
    }),
    ticketPricing: {
      byDistanceName: Object.fromEntries(
        selected.map((r) => [
          r.name.trim(),
          {
            basePrice: Number(r.types[0].price),
            types: r.types.map((t) => ({
              ...t,
              key: t.key.trim(),
              name: t.name.trim(),
              price: Number(t.price),
            })),
          },
        ])
      ),
    },
  };
}

/** Đổi sức chứa thì BE đổi luôn dải BIB đã lưu: nêu dải mới và dải bị bỏ trống. Null = không dải nào đổi. */
export function describeBibRangeChanges(
  before: OrganizerDistanceDto[],
  after: OrganizerDistanceDto[]
): string | null {
  const saved = new Map(after.map((d) => [d.id, d]));
  const moved: string[] = [];
  const cleared: string[] = [];
  for (const old of before) {
    const now = saved.get(old.id);
    if (!now || !old.bibRangeStart || !old.bibRangeEnd) continue;
    if (!now.bibRangeStart || !now.bibRangeEnd) {
      cleared.push(`«${now.name}»`);
    } else if (
      now.bibRangeStart !== old.bibRangeStart ||
      now.bibRangeEnd !== old.bibRangeEnd
    ) {
      const prefix = now.bibPrefix ?? "";
      moved.push(
        `«${now.name}» ${formatBibPreview(prefix, now.bibRangeStart)} – ${formatBibPreview(prefix, now.bibRangeEnd)}`
      );
    }
  }
  const parts: string[] = [];
  if (moved.length) {
    parts.push(`Dải BIB đã đổi theo sức chứa: ${moved.join(", ")}.`);
  }
  if (cleared.length) {
    parts.push(
      `Dải BIB của ${cleared.join(", ")} không còn đủ số tới 9999 nên đã bỏ trống, vào Cấu hình BIB để đặt lại.`
    );
  }
  return parts.join(" ") || null;
}

function timeWithSeconds(time: string) {
  return time.length === 5 ? `${time}:00` : time;
}

/** Cutoff cự ly phải sau giờ xuất phát ít nhất 30 phút (khớp backend EventDistance). */
export const MIN_CUTOFF_AFTER_START_MINUTES = 30;

function timeToSeconds(time: string) {
  const [h = 0, m = 0, sec = 0] = timeWithSeconds(time).split(":").map(Number);
  return h * 3600 + m * 60 + sec;
}
