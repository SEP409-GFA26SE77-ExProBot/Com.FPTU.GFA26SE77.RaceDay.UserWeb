import type {
  EventPrizeDto,
  EventPrizeInput,
  OrganizerPrizeAwardDto,
  PrizeAwardStatus,
  PrizeGender,
} from "@/dto/prize.dto";
import type { LeaderboardEntryDto } from "@/dto/leaderboard.dto";

/** Giải chỉ xét theo giới tính. */
export const PRIZE_GENDERS: ReadonlyArray<{ value: PrizeGender; label: string }> = [
  { value: "male", label: "Nam" },
  { value: "female", label: "Nữ" },
];

/** Số hạng tạo sẵn khi BTC bắt đầu một nhóm giải (Top 1–3). */
export const DEFAULT_PRIZE_RANKS = 3;
export const MAX_PRIZE_RANK = 100;
export const MAX_PRIZE_TITLE = 100;
export const MAX_PRIZE_REWARD = 500;
/** 10 tỷ VNĐ — khớp giới hạn BE. */
export const MAX_PRIZE_AMOUNT = 10_000_000_000;

export function prizeGenderLabel(gender: PrizeGender | string | null | undefined): string {
  return gender === "female" ? "Nữ" : gender === "male" ? "Nam" : "";
}

export function defaultPrizeTitle(rank: number): string {
  return `Top ${rank}`;
}

export function formatPrizeAmount(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

/** Chỉ giữ chữ số (người dùng có thể gõ "3.000.000" hoặc "3,000,000"). */
export function amountDigits(text: string): string {
  return text.replace(/\D/g, "").replace(/^0+(?=\d)/, "");
}

/** "3000000" → "3.000.000" để hiển thị trong ô nhập. Chuỗi rỗng giữ nguyên. */
export function formatAmountInput(digits: string): string {
  const d = amountDigits(digits);
  return d ? new Intl.NumberFormat("vi-VN").format(Number(d)) : "";
}

// ── Bản nháp trên form BTC ──────────────────────────────────────────────────

/** Một dòng Top N trên form. amount là chuỗi chữ số ("" = 0đ). */
export type PrizeDraftRow = { rank: number; title: string; amount: string; reward: string };
/**
 * Key distanceId → các dòng Top 1..N. Mỗi dòng áp dụng cho cả Nam và Nữ (cùng tên hạng, số tiền,
 * phần thưởng); khi lưu vẫn tách thành 2 dòng giải theo giới tính.
 */
export type PrizeDrafts = Record<string, PrizeDraftRow[]>;

export function newPrizeRow(rank: number): PrizeDraftRow {
  return { rank, title: defaultPrizeTitle(rank), amount: "", reward: "" };
}

/** Top 1–3 mặc định. */
export function defaultPrizeRows(count = DEFAULT_PRIZE_RANKS): PrizeDraftRow[] {
  return Array.from({ length: count }, (_, i) => newPrizeRow(i + 1));
}

function draftRow(p: EventPrizeDto): PrizeDraftRow {
  return {
    rank: p.rank,
    title: p.title,
    amount: p.amount > 0 ? String(Math.trunc(p.amount)) : "",
    reward: p.reward ?? "",
  };
}

/**
 * Giải đã lưu → bản nháp theo cự ly. Lấy dòng Nam của từng hạng, thiếu thì lấy dòng Nữ
 * (dữ liệu cũ có thể lệch giữa hai giới; lần lưu sau sẽ đồng bộ lại).
 */
export function draftsFromPrizes(prizes: EventPrizeDto[] | null | undefined): PrizeDrafts {
  const byRank: Record<string, Map<number, PrizeDraftRow>> = {};
  const sorted = [...(prizes ?? [])].sort((a, b) => (a.gender === b.gender ? 0 : a.gender === "male" ? -1 : 1));
  for (const p of sorted) {
    const ranks = (byRank[p.distanceId] ??= new Map());
    if (!ranks.has(p.rank)) ranks.set(p.rank, draftRow(p));
  }
  const drafts: PrizeDrafts = {};
  for (const [distanceId, ranks] of Object.entries(byRank)) {
    drafts[distanceId] = [...ranks.values()].sort((a, b) => a.rank - b.rank);
  }
  return drafts;
}

export type PrizeRowErrors = { title?: string; amount?: string; reward?: string };

function rowAmount(row: PrizeDraftRow): number {
  return Number(amountDigits(row.amount) || "0");
}

/** Hạng chưa có tiền trong khi hạng khác của cùng cự ly đã có tiền. Rỗng khi không hạng nào có tiền. */
export function ranksMissingAmount(rows: PrizeDraftRow[]): number[] {
  if (!rows.some((r) => rowAmount(r) > 0)) return [];
  return rows.filter((r) => rowAmount(r) === 0).map((r) => r.rank);
}

/**
 * @param groupHasMoney true khi một hạng bất kỳ của cự ly đã có tiền: khi đó mọi hạng đều phải có tiền.
 */
export function validatePrizeRow(row: PrizeDraftRow, groupHasMoney = false): PrizeRowErrors {
  const errors: PrizeRowErrors = {};
  const title = row.title.trim();
  if (!title) errors.title = "Nhập tên hạng, ví dụ “Top 1” hoặc “Vô địch”.";
  else if (title.length > MAX_PRIZE_TITLE) errors.title = `Tên hạng tối đa ${MAX_PRIZE_TITLE} ký tự.`;
  const amount = rowAmount(row);
  if (amount > MAX_PRIZE_AMOUNT) errors.amount = "Số tiền vượt quá 10 tỷ đồng.";
  else if (amount === 0 && groupHasMoney) errors.amount = "Hạng khác đã có tiền thưởng, hãy nhập tiền cho hạng này.";
  const reward = row.reward.trim();
  if (reward.length > MAX_PRIZE_REWARD) errors.reward = `Phần thưởng tối đa ${MAX_PRIZE_REWARD} ký tự.`;
  else if (amount === 0 && !reward && !groupHasMoney) errors.reward = "Nhập số tiền hoặc phần thưởng hiện vật.";
  return errors;
}

/** Lỗi của từng dòng trong một cự ly (đã tính luật "có tiền thì mọi hạng đều có tiền"). */
export function validatePrizeRows(rows: PrizeDraftRow[]): PrizeRowErrors[] {
  const groupHasMoney = rows.some((r) => rowAmount(r) > 0);
  return rows.map((row) => validatePrizeRow(row, groupHasMoney));
}

export function hasPrizeRowErrors(errors: PrizeRowErrors): boolean {
  return Boolean(errors.title || errors.amount || errors.reward);
}

/** Bản nháp → body PUT prizes: mỗi dòng thành 2 giải Nam + Nữ cùng số tiền. Hạng đánh lại 1..N. */
export function prizesFromDrafts(drafts: PrizeDrafts): EventPrizeInput[] {
  const out: EventPrizeInput[] = [];
  for (const [distanceId, rows] of Object.entries(drafts)) {
    for (const { value: gender } of PRIZE_GENDERS) {
      rows.forEach((row, i) => {
        const reward = row.reward.trim();
        out.push({
          distanceId,
          gender,
          rank: i + 1,
          title: row.title.trim(),
          amount: rowAmount(row),
          reward: reward || null,
        });
      });
    }
  }
  return out;
}

// ── Hiển thị ────────────────────────────────────────────────────────────────

export type PrizeDistanceInfo = { id: string; name: string; distanceKm?: number | null };

export type PrizeBoardDistance = {
  distanceId: string;
  distanceName: string;
  distanceKm: number | null;
  genders: Array<{ gender: PrizeGender; label: string; prizes: EventPrizeDto[] }>;
};

/** Nhóm giải theo cự ly (thứ tự cự ly của giải) → Nam / Nữ → hạng. Bỏ cự ly không có giải. */
export function groupPrizesForBoard(
  prizes: EventPrizeDto[] | null | undefined,
  distances: PrizeDistanceInfo[]
): PrizeBoardDistance[] {
  const list = prizes ?? [];
  return distances
    .map((d) => ({
      distanceId: d.id,
      distanceName: d.name,
      distanceKm: d.distanceKm ?? null,
      genders: PRIZE_GENDERS.map((g) => ({
        gender: g.value,
        label: g.label,
        prizes: list
          .filter((p) => p.distanceId === d.id && p.gender === g.value)
          .sort((a, b) => a.rank - b.rank),
      })).filter((g) => g.prizes.length > 0),
    }))
    .filter((d) => d.genders.length > 0);
}

/** Giới tính lưu ở đăng ký → giới tính của giải. Cùng cách đọc với LeaderboardRanking.NormalizeGender ở BE. */
export function parsePrizeGender(value: string | null | undefined): PrizeGender | null {
  switch (value?.trim().toLowerCase()) {
    case "male":
    case "nam":
    case "m":
      return "male";
    case "female":
    case "nữ":
    case "nu":
    case "f":
      return "female";
    default:
      return null;
  }
}

/**
 * Giải của từng dòng trên bảng xếp hạng một cự ly (null = không có giải).
 * Giải xét riêng Nam / Nữ, còn bảng "Tất cả" xếp chung, nên hạng được đếm lại theo giới tính:
 * bằng giờ thì đồng hạng (1, 2, 2, 4) như BE. rows phải liền mạch từ dòng đầu của bảng.
 */
export function prizesForLeaderboard(
  rows: Array<Pick<LeaderboardEntryDto, "gender" | "totalTime">>,
  prizes: EventPrizeDto[] | null | undefined,
  distanceId: string
): Array<EventPrizeDto | null> {
  const distancePrizes = (prizes ?? []).filter((p) => p.distanceId === distanceId);
  const last: Record<PrizeGender, { count: number; rank: number; time: string | null }> = {
    male: { count: 0, rank: 0, time: null },
    female: { count: 0, rank: 0, time: null },
  };
  return rows.map((row) => {
    const gender = parsePrizeGender(row.gender);
    if (!gender) return null;
    const state = last[gender];
    state.count += 1;
    if (state.count === 1 || row.totalTime !== state.time) state.rank = state.count;
    state.time = row.totalTime;
    return distancePrizes.find((p) => p.gender === gender && p.rank === state.rank) ?? null;
  });
}

/** Tổng tiền thưởng (VNĐ) của một danh sách giải. */
export function totalPrizeAmount(prizes: Array<{ amount: number }>): number {
  return prizes.reduce((sum, p) => sum + (p.amount > 0 ? p.amount : 0), 0);
}

// ── Trạng thái trao thưởng ─────────────────────────────────────────────────

type Tone = "amber" | "sky" | "red" | "emerald" | "muted";

export function canConfirmFirstPayment(award: OrganizerPrizeAwardDto): boolean {
  return award.status === "notified" && award.canConfirmPaid && award.amount > 0 &&
    !award.paidAtUtc && !award.notReceivedCount;
}

/** Nhãn cho BTC (trang Trao giải). */
export const ORGANIZER_AWARD_STATUS: Record<OrganizerPrizeAwardDto["status"], { label: string; tone: Tone }> = {
  notified: { label: "Chờ chuyển tiền", tone: "amber" },
  paid: { label: "Đã chuyển · chờ VĐV xác nhận", tone: "sky" },
  not_received: { label: "VĐV báo chưa nhận", tone: "red" },
  received: { label: "Hoàn tất", tone: "emerald" },
};

/** Nhãn cho VĐV (thẻ vé). not_eligible không hiển thị gì. */
export const RUNNER_AWARD_STATUS: Record<Exclude<PrizeAwardStatus, "not_eligible">, { label: string; tone: Tone }> = {
  notified: { label: "Bạn trúng giải", tone: "amber" },
  paid: { label: "BTC đã chuyển tiền thưởng", tone: "sky" },
  not_received: { label: "Đã báo chưa nhận được tiền", tone: "red" },
  received: { label: "Đã nhận thưởng", tone: "emerald" },
};

export const PRIZE_TONE_CLASS: Record<Tone, string> = {
  amber: "border-amber-300 bg-amber-50 text-amber-900",
  sky: "border-sky-300 bg-sky-50 text-sky-900",
  red: "border-red-300 bg-red-50 text-red-800",
  emerald: "border-emerald-300 bg-emerald-50 text-emerald-800",
  muted: "border-border bg-muted text-muted-foreground",
};

/** Che số tài khoản, chỉ để lộ 4 số cuối. */
export function maskAccountNumber(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  return v.length <= 4 ? v : `•••• ${v.slice(-4)}`;
}
