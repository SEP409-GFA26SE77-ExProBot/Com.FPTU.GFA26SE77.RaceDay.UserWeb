import type {
  EventPrizeDto,
  EventPrizeInput,
  OrganizerPrizeAwardDto,
  PrizeAwardStatus,
  PrizeGender,
} from "@/dto/prize.dto";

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
/** Key `${distanceId}:${gender}` → các dòng Top 1..N. */
export type PrizeDrafts = Record<string, PrizeDraftRow[]>;

export function prizeGroupKey(distanceId: string, gender: PrizeGender): string {
  return `${distanceId}:${gender}`;
}

export function parsePrizeGroupKey(key: string): { distanceId: string; gender: PrizeGender } {
  const i = key.lastIndexOf(":");
  return { distanceId: key.slice(0, i), gender: key.slice(i + 1) as PrizeGender };
}

export function newPrizeRow(rank: number): PrizeDraftRow {
  return { rank, title: defaultPrizeTitle(rank), amount: "", reward: "" };
}

/** Top 1–3 mặc định. */
export function defaultPrizeRows(count = DEFAULT_PRIZE_RANKS): PrizeDraftRow[] {
  return Array.from({ length: count }, (_, i) => newPrizeRow(i + 1));
}

export function draftsFromPrizes(prizes: EventPrizeDto[] | null | undefined): PrizeDrafts {
  const drafts: PrizeDrafts = {};
  for (const p of prizes ?? []) {
    const key = prizeGroupKey(p.distanceId, p.gender);
    (drafts[key] ??= []).push({
      rank: p.rank,
      title: p.title,
      amount: p.amount > 0 ? String(Math.trunc(p.amount)) : "",
      reward: p.reward ?? "",
    });
  }
  for (const key of Object.keys(drafts)) drafts[key].sort((a, b) => a.rank - b.rank);
  return drafts;
}

export type PrizeRowErrors = { title?: string; amount?: string; reward?: string };

export function validatePrizeRow(row: PrizeDraftRow): PrizeRowErrors {
  const errors: PrizeRowErrors = {};
  const title = row.title.trim();
  if (!title) errors.title = "Nhập tên hạng, ví dụ “Top 1” hoặc “Vô địch”.";
  else if (title.length > MAX_PRIZE_TITLE) errors.title = `Tên hạng tối đa ${MAX_PRIZE_TITLE} ký tự.`;
  const amount = Number(amountDigits(row.amount) || "0");
  if (amount > MAX_PRIZE_AMOUNT) errors.amount = "Số tiền vượt quá 10 tỷ đồng.";
  const reward = row.reward.trim();
  if (reward.length > MAX_PRIZE_REWARD) errors.reward = `Phần thưởng tối đa ${MAX_PRIZE_REWARD} ký tự.`;
  else if (amount === 0 && !reward) errors.reward = "Nhập số tiền hoặc phần thưởng hiện vật.";
  return errors;
}

export function hasPrizeRowErrors(errors: PrizeRowErrors): boolean {
  return Boolean(errors.title || errors.amount || errors.reward);
}

/** Bản nháp → body PUT prizes. Nhóm rỗng bị bỏ qua; hạng đánh lại 1..N theo thứ tự. */
export function prizesFromDrafts(drafts: PrizeDrafts): EventPrizeInput[] {
  const out: EventPrizeInput[] = [];
  for (const [key, rows] of Object.entries(drafts)) {
    const { distanceId, gender } = parsePrizeGroupKey(key);
    rows.forEach((row, i) => {
      const reward = row.reward.trim();
      out.push({
        distanceId,
        gender,
        rank: i + 1,
        title: row.title.trim(),
        amount: Number(amountDigits(row.amount) || "0"),
        reward: reward || null,
      });
    });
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

/** Tổng tiền thưởng (VNĐ) của một danh sách giải. */
export function totalPrizeAmount(prizes: Array<{ amount: number }>): number {
  return prizes.reduce((sum, p) => sum + (p.amount > 0 ? p.amount : 0), 0);
}

// ── Trạng thái trao thưởng ─────────────────────────────────────────────────

type Tone = "amber" | "sky" | "red" | "emerald" | "muted";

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
