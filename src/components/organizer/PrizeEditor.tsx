"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { AlertTriangle, Gift, Plus, Trash2 } from "lucide-react";
import type { EventDistanceDto } from "@/dto/event.dto";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_PRIZE_RANKS,
  MAX_PRIZE_RANK,
  MAX_PRIZE_REWARD,
  MAX_PRIZE_TITLE,
  amountDigits,
  defaultPrizeRows,
  formatAmountInput,
  newPrizeRow,
  ranksMissingAmount,
  validatePrizeRows,
  type PrizeDraftRow,
  type PrizeDrafts,
  type PrizeRowErrors,
} from "@/lib/prizes";
import { cn } from "@/lib/utils";

const fieldClass =
  "box-border h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm disabled:cursor-not-allowed disabled:opacity-60 focus:border-orange-500/50 focus:outline-none focus:ring-2 focus:ring-orange-500/20 aria-invalid:border-red-500 aria-invalid:ring-2 aria-invalid:ring-red-500/15";

const RANK_BADGE: Record<number, string> = {
  1: "bg-amber-400 text-amber-950",
  2: "bg-slate-300 text-slate-900",
  3: "bg-orange-300 text-orange-950",
};

/**
 * Cấu hình giải thưởng theo cự ly: chọn cự ly bằng dropdown, mỗi cự ly là các dòng Top 1..N
 * (tên hạng, số tiền, phần thưởng khác). Mỗi dòng áp dụng cho cả Nam và Nữ — khi lưu tách thành
 * 2 giải cùng số tiền. Trạng thái nằm ở trang cha (lưu cùng nút "Lưu nội dung").
 */
export default function PrizeEditor({
  eventId,
  distances,
  drafts,
  onChange,
  editable,
  showErrors,
  selectedKey,
  onSelectKey,
}: {
  eventId: string;
  distances: EventDistanceDto[];
  drafts: PrizeDrafts;
  onChange: (next: PrizeDrafts) => void;
  editable: boolean;
  /** Hiện lỗi từng ô sau khi bấm Lưu mà còn dòng chưa hợp lệ. */
  showErrors: boolean;
  /** Cự ly đang mở (distanceId); trang cha đổi khi cần chỉ tới cự ly có lỗi. */
  selectedKey: string | null;
  onSelectKey: (key: string) => void;
}) {
  const sortedDistances = useMemo(
    () => [...distances].sort((a, b) => a.distanceKm - b.distanceKm || a.name.localeCompare(b.name, "vi")),
    [distances]
  );
  const activeKey =
    selectedKey && sortedDistances.some((d) => d.id === selectedKey) ? selectedKey : sortedDistances[0]?.id ?? null;
  const rows = activeKey ? drafts[activeKey] ?? [] : [];
  const distance = sortedDistances.find((d) => d.id === activeKey);
  const [confirmClear, setConfirmClear] = useState(false);
  const rowErrors = validatePrizeRows(rows);
  const missingAmountRanks = ranksMissingAmount(rows);

  const configured = sortedDistances.filter((d) => (drafts[d.id]?.length ?? 0) > 0);

  const setRows = (next: PrizeDraftRow[]) => {
    if (!activeKey) return;
    const copy = { ...drafts };
    if (next.length === 0) delete copy[activeKey];
    else copy[activeKey] = next.map((r, i) => ({ ...r, rank: i + 1 }));
    onChange(copy);
  };

  const updateRow = (index: number, patch: Partial<PrizeDraftRow>) =>
    setRows(rows.map((r, i) => (i === index ? { ...r, ...patch } : r)));

  const groupCount = (dId: string) => drafts[dId]?.length ?? 0;

  if (sortedDistances.length === 0) {
    return (
      <section className={cardClass} aria-labelledby="prize-editor-title">
        <Header />
        <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-8 text-center">
          <p className="text-sm font-semibold text-foreground">Giải chưa có cự ly</p>
          <p className="mt-1 text-xs text-muted-foreground">Giải thưởng được đặt theo từng cự ly. Hãy thêm cự ly trước.</p>
          <Link
            href={`/organizer/events/${eventId}/profile/distances`}
            className="mt-3 inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-bold text-orange-700 hover:bg-orange-50"
          >
            Mở Cự ly &amp; giá vé
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={cardClass} aria-labelledby="prize-editor-title">
      <Header />

      {!editable ? (
        <p className="mb-4 rounded-xl border border-border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
          Giải đã gửi duyệt nên chỉ xem được. Giải thưởng chỉ sửa khi giải ở trạng thái nháp hoặc bị từ chối.
        </p>
      ) : null}

      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="prize-distance" className="text-xs font-semibold text-muted-foreground">
          Cự ly
        </Label>
        <Select
          value={activeKey ?? ""}
          onValueChange={(v) => {
            setConfirmClear(false);
            onSelectKey(v);
          }}
        >
          <SelectTrigger id="prize-distance" className="h-11 w-full rounded-xl px-3">
            <SelectValue placeholder="Chọn cự ly" />
          </SelectTrigger>
          <SelectContent>
            {sortedDistances.map((d) => {
              const count = groupCount(d.id);
              return (
                <SelectItem key={d.id} value={d.id}>
                  {d.name} · {d.distanceKm} km{count > 0 ? ` (${count} hạng)` : ""}
                </SelectItem>
              );
            })}
          </SelectContent>
        </Select>
      </div>

      {configured.length > 0 ? (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Cự ly đã có giải</p>
          <div className="flex flex-wrap gap-1.5">
            {configured.map((d) => (
              <button
                key={d.id}
                type="button"
                aria-pressed={d.id === activeKey}
                onClick={() => {
                  setConfirmClear(false);
                  onSelectKey(d.id);
                }}
                className={cn(
                  "inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold transition-colors",
                  d.id === activeKey
                    ? "border-orange-300 bg-orange-50 text-orange-800"
                    : "border-border bg-card text-muted-foreground hover:border-orange-300 hover:text-foreground"
                )}
              >
                {d.name} · {drafts[d.id].length} hạng
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-4 border-t border-border/70 pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-foreground">{distance?.name}</h3>
            <p className="text-[11px] text-muted-foreground">Mỗi hạng áp dụng cho cả Nam và Nữ, cùng số tiền.</p>
          </div>
          {editable && rows.length > 0 ? (
            confirmClear ? (
              <span className="inline-flex items-center gap-2 text-xs">
                <span className="text-muted-foreground">Xóa toàn bộ giải của cự ly này?</span>
                <button
                  type="button"
                  onClick={() => {
                    setRows([]);
                    setConfirmClear(false);
                  }}
                  className="min-h-9 rounded-lg bg-red-600 px-3 font-bold text-white hover:bg-red-700"
                >
                  Xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-9 rounded-lg border border-border px-3 font-semibold hover:bg-muted"
                >
                  Giữ lại
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="min-h-9 rounded-lg px-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Xóa giải của cự ly này
              </button>
            )
          ) : null}
        </div>

        {rows.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-muted/30 px-4 py-7 text-center">
            <p className="text-sm font-semibold text-foreground">Cự ly này chưa có giải thưởng</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {editable
                ? `Tạo sẵn Top 1–${DEFAULT_PRIZE_RANKS}, sau đó thêm Top ${DEFAULT_PRIZE_RANKS + 1}, Top ${DEFAULT_PRIZE_RANKS + 2}… nếu cần.`
                : "BTC không đặt giải cho cự ly này."}
            </p>
            {editable ? (
              <button
                type="button"
                onClick={() => setRows(defaultPrizeRows())}
                className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-4 text-sm font-bold text-white shadow-sm hover:opacity-95"
              >
                <Plus className="h-4 w-4" aria-hidden /> Tạo Top 1–{DEFAULT_PRIZE_RANKS}
              </button>
            ) : null}
          </div>
        ) : (
          <>
            {missingAmountRanks.length > 0 ? (
              <div
                role="status"
                className="mb-3 flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  Đã có hạng có tiền thưởng nên mọi hạng đều phải có tiền. Hãy nhập tiền cho{" "}
                  {missingAmountRanks.map((r) => `Top ${r}`).join(", ")}, hoặc xóa tiền ở mọi hạng nếu chỉ trao hiện vật.
                </span>
              </div>
            ) : null}
            <ol className="space-y-3">
              {rows.map((row, i) => (
                <PrizeRow
                  key={`${activeKey}-${row.rank}`}
                  idPrefix={`prize-${i}`}
                  row={row}
                  editable={editable}
                  errors={showErrors ? rowErrors[i] : {}}
                  isLast={i === rows.length - 1}
                  onChange={(patch) => updateRow(i, patch)}
                  onRemove={() => setRows(rows.slice(0, -1))}
                />
              ))}
            </ol>
          </>
        )}

        {editable && rows.length > 0 && rows.length < MAX_PRIZE_RANK ? (
          <button
            type="button"
            onClick={() => setRows([...rows, newPrizeRow(rows.length + 1)])}
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-orange-300 bg-orange-50/50 text-sm font-bold text-orange-700 hover:bg-orange-50"
          >
            <Plus className="h-4 w-4" aria-hidden /> Thêm Top {rows.length + 1}
          </button>
        ) : null}
      </div>
    </section>
  );
}

function Header() {
  return (
    <div className="mb-4">
      <div className="flex items-center gap-2">
        <Gift className="h-4 w-4 text-orange-500" aria-hidden />
        <h2 id="prize-editor-title" className="text-sm font-bold">
          Giải thưởng
        </h2>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        Đặt giải theo cự ly, xếp hạng theo thời gian chip. Mỗi hạng có giải riêng cho Nam và Nữ với cùng số
        tiền. Nếu một hạng có tiền thưởng thì mọi hạng của cự ly đó đều phải có tiền. Khi công bố kết quả, VĐV trúng giải có tiền
        thưởng sẽ nhập số tài khoản để BTC chuyển; giải chỉ có hiện vật được coi là đã trao tại lễ bế mạc.
      </p>
    </div>
  );
}

function PrizeRow({
  idPrefix,
  row,
  editable,
  errors,
  isLast,
  onChange,
  onRemove,
}: {
  idPrefix: string;
  row: PrizeDraftRow;
  editable: boolean;
  /** Lỗi của dòng (rỗng khi chưa bấm Lưu). */
  errors: PrizeRowErrors;
  isLast: boolean;
  onChange: (patch: Partial<PrizeDraftRow>) => void;
  onRemove: () => void;
}) {
  const titleId = `${idPrefix}-title`;
  const amountId = `${idPrefix}-amount`;
  const rewardId = `${idPrefix}-reward`;

  return (
    <li className="rounded-xl border border-border/80 bg-background/60 p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 text-sm font-bold text-foreground">
          <span
            className={cn(
              "flex h-8 w-8 items-center justify-center rounded-full text-sm font-black",
              RANK_BADGE[row.rank] ?? "bg-muted text-muted-foreground"
            )}
            aria-hidden
          >
            {row.rank}
          </span>
          Top {row.rank}
        </span>
        {editable && isLast ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={`Xóa Top ${row.rank}`}
            title={`Xóa Top ${row.rank}`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border text-red-600 hover:bg-red-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>
      <div className="grid gap-3 md:grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.3fr)]">
        <div className="min-w-0 space-y-1">
          <label htmlFor={titleId} className="text-xs font-semibold text-muted-foreground">
            Tên hạng
          </label>
          <input
            id={titleId}
            value={row.title}
            maxLength={MAX_PRIZE_TITLE}
            disabled={!editable}
            onChange={(e) => onChange({ title: e.target.value })}
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? `${titleId}-error` : undefined}
            className={fieldClass}
          />
          {errors.title ? (
            <p id={`${titleId}-error`} className="text-xs text-red-700">
              {errors.title}
            </p>
          ) : null}
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor={amountId} className="text-xs font-semibold text-muted-foreground">
            Tiền thưởng (VNĐ)
          </label>
          <div className="relative">
            <input
              id={amountId}
              inputMode="numeric"
              autoComplete="off"
              placeholder="0"
              value={formatAmountInput(row.amount)}
              disabled={!editable}
              onChange={(e) => onChange({ amount: amountDigits(e.target.value).slice(0, 11) })}
              aria-invalid={errors.amount ? true : undefined}
              aria-describedby={errors.amount ? `${amountId}-error` : `${amountId}-hint`}
              className={cn(fieldClass, "pr-8 text-right tabular-nums")}
            />
            <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm text-muted-foreground">
              đ
            </span>
          </div>
          {errors.amount ? (
            <p id={`${amountId}-error`} className="text-xs text-red-700">
              {errors.amount}
            </p>
          ) : (
            <p id={`${amountId}-hint`} className="text-[11px] text-muted-foreground">
              Để trống ở mọi hạng nếu chỉ trao hiện vật.
            </p>
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <label htmlFor={rewardId} className="text-xs font-semibold text-muted-foreground">
            Phần thưởng khác
          </label>
          <input
            id={rewardId}
            value={row.reward}
            maxLength={MAX_PRIZE_REWARD}
            placeholder="VD: Cúp + huy chương vàng"
            disabled={!editable}
            onChange={(e) => onChange({ reward: e.target.value })}
            aria-invalid={errors.reward ? true : undefined}
            aria-describedby={errors.reward ? `${rewardId}-error` : undefined}
            className={fieldClass}
          />
          {errors.reward ? (
            <p id={`${rewardId}-error`} className="text-xs text-red-700">
              {errors.reward}
            </p>
          ) : null}
        </div>
      </div>
    </li>
  );
}

const cardClass =
  "min-w-0 overflow-hidden rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5";
