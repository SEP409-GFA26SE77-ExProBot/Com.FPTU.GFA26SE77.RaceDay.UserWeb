"use client";

import { useId, useState } from "react";
import type { EventPrizeDto } from "@/dto/prize.dto";
import FilterChip from "@/components/events/FilterChip";
import {
  formatPrizeAmount,
  groupPrizesForBoard,
  totalPrizeAmount,
  type PrizeDistanceInfo,
} from "@/lib/prizes";
import { cn } from "@/lib/utils";

/** Màu huy chương cho 3 hạng đầu; hạng vẫn có số nên không phụ thuộc màu. */
const RANK_BADGE: Record<number, string> = {
  1: "bg-amber-400 text-amber-950 ring-amber-200",
  2: "bg-slate-300 text-slate-900 ring-slate-200",
  3: "bg-orange-300 text-orange-950 ring-orange-200",
};

/**
 * Bảng giải thưởng theo cự ly → Nam / Nữ → Top N. Dùng ở trang giải public và khung xem trước của BTC.
 * compact = khung xem trước hẹp.
 */
export default function EventPrizeBoard({
  prizes,
  distances,
  compact = false,
}: {
  prizes: EventPrizeDto[] | null | undefined;
  distances: PrizeDistanceInfo[];
  compact?: boolean;
}) {
  const board = groupPrizesForBoard(prizes, distances);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const groupLabelId = useId();
  if (board.length === 0) return null;

  const selected = board.find((d) => d.distanceId === selectedId) ?? board[0];

  return (
    <div className={compact ? "space-y-3" : "space-y-4"}>
      {board.length > 1 ? (
        <div role="group" aria-labelledby={groupLabelId} className="flex flex-wrap gap-2">
          <span id={groupLabelId} className="sr-only">
            Chọn cự ly để xem giải thưởng
          </span>
          {board.map((d) => (
            <FilterChip
              key={d.distanceId}
              active={d.distanceId === selected.distanceId}
              onClick={() => setSelectedId(d.distanceId)}
            >
              {d.distanceName}
              {d.distanceKm ? <span className="ml-1 text-xs opacity-75">· {d.distanceKm} km</span> : null}
            </FilterChip>
          ))}
        </div>
      ) : (
        <p className="text-sm font-semibold text-foreground">
          {selected.distanceName}
          {selected.distanceKm ? <span className="font-normal text-muted-foreground"> · {selected.distanceKm} km</span> : null}
        </p>
      )}

      <div className={cn("grid gap-3", !compact && "sm:grid-cols-2 sm:gap-4")}>
        {selected.genders.map((group) => {
          const total = totalPrizeAmount(group.prizes);
          return (
            <section
              key={group.gender}
              aria-label={`Giải thưởng ${group.label} – ${selected.distanceName}`}
              className="min-w-0 overflow-hidden rounded-xl border border-border bg-card"
            >
              <header className="flex items-center justify-between gap-2 border-b border-border bg-muted/40 px-4 py-2.5">
                <h3 className="text-sm font-bold text-foreground">{group.label}</h3>
                {total > 0 ? (
                  <span className="text-xs text-muted-foreground">
                    Tổng tiền thưởng <span className="font-semibold text-foreground">{formatPrizeAmount(total)}</span>
                  </span>
                ) : null}
              </header>
              <ol className="divide-y divide-border">
                {group.prizes.map((p) => (
                  <li key={p.id || `${p.gender}-${p.rank}`} className={cn("flex gap-3", compact ? "px-3 py-2.5" : "px-4 py-3")}>
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-black ring-4",
                        RANK_BADGE[p.rank] ?? "bg-muted text-muted-foreground ring-muted/60"
                      )}
                      aria-label={`Hạng ${p.rank}`}
                    >
                      {p.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                        <p className="min-w-0 break-words text-sm font-bold text-foreground">{p.title}</p>
                        {p.amount > 0 ? (
                          <p className="shrink-0 text-sm font-extrabold tabular-nums text-orange-700">
                            {formatPrizeAmount(p.amount)}
                          </p>
                        ) : null}
                      </div>
                      {p.reward ? (
                        <p className="mt-0.5 break-words text-xs leading-relaxed text-muted-foreground sm:text-sm">
                          {p.reward}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}
      </div>

      <p className="text-xs leading-relaxed text-muted-foreground">
        Xếp hạng theo thời gian chip, riêng Nam và Nữ của từng cự ly. Đồng hạng thì mỗi VĐV nhận đủ giải của hạng đó.
      </p>
    </div>
  );
}
