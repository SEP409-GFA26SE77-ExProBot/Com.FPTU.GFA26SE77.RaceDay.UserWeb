"use client";

import { useMemo, useState } from "react";
import { ChevronRight, Minus, Plus, UserCheck, Users } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { EventDistanceDto, RaceEventDto } from "@/dto/event.dto";
import type { GroupPlan } from "@/dto/registration-group.dto";
import { formatPrice } from "@/lib/format";
import { resolveDistanceTicketPrice } from "@/lib/ticket-pricing";

export const GROUP_MIN_MEMBERS = 2;
export const GROUP_MAX_MEMBERS = 10;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  event: RaceEventDto;
  /** Chủ tài khoản đã có đăng ký (không hủy) trên giải → không cho «Tôi cũng tham gia». */
  selfAlreadyRegistered?: boolean;
  initialPlan?: GroupPlan | null;
  onConfirm: (plan: GroupPlan) => void;
};

export function slotsLeftOf(d: EventDistanceDto): number {
  return Math.max(0, (d.capacity ?? 0) - (d.registeredCount ?? 0));
}

/** Bộ đếm − n + */
export function QuantityStepper({
  value,
  min = 0,
  max,
  onChange,
  disabled,
  label,
}: {
  value: number;
  min?: number;
  max: number;
  onChange: (v: number) => void;
  disabled?: boolean;
  label: string;
}) {
  const btn =
    "flex h-11 w-11 items-center justify-center rounded-full border border-border bg-background text-foreground transition outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 sm:h-9 sm:w-9 hover:border-orange-400 hover:text-orange-600 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground";
  return (
    <div className="flex items-center gap-2" role="group" aria-label={label}>
      <button
        type="button"
        className={btn}
        aria-label={`Giảm ${label}`}
        disabled={disabled || value <= min}
        onClick={() => onChange(value - 1)}
      >
        <Minus className="h-4 w-4" />
      </button>
      <span
        className={`w-7 text-center text-base font-extrabold tabular-nums ${
          value > 0 ? "text-orange-600" : "text-muted-foreground"
        }`}
        aria-live="polite"
      >
        {value}
      </span>
      <button
        type="button"
        className={btn}
        aria-label={`Tăng ${label}`}
        disabled={disabled || value >= max}
        onClick={() => onChange(value + 1)}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}

export default function GroupDistanceModal({
  open,
  onOpenChange,
  event,
  selfAlreadyRegistered = false,
  initialPlan,
  onConfirm,
}: Props) {
  const distances = useMemo(() => event.distances || [], [event.distances]);
  const [counts, setCounts] = useState<Record<string, number>>(
    () => initialPlan?.counts ?? {}
  );
  const [includeSelf, setIncludeSelf] = useState<boolean>(
    () => (selfAlreadyRegistered ? false : initialPlan?.includeSelf ?? true)
  );
  const [selfDistanceId, setSelfDistanceId] = useState<string | null>(
    () => initialPlan?.selfDistanceId ?? null
  );

  const prices = useMemo(() => {
    const map: Record<string, number> = {};
    for (const d of distances) {
      map[d.id] = resolveDistanceTicketPrice(event.ticketPricing, d).price;
    }
    return map;
  }, [distances, event.ticketPricing]);

  const total = Object.values(counts).reduce((s, n) => s + n, 0);
  const amount = distances.reduce((s, d) => s + (counts[d.id] ?? 0) * (prices[d.id] ?? 0), 0);
  const chosen = distances.filter((d) => (counts[d.id] ?? 0) > 0);
  const effectiveSelfDistance =
    includeSelf && chosen.length > 0
      ? chosen.find((d) => d.id === selfDistanceId)?.id ?? chosen[0].id
      : null;

  const setCount = (id: string, v: number) =>
    setCounts((prev) => ({ ...prev, [id]: Math.max(0, v) }));

  let hint: string | null = null;
  if (total < GROUP_MIN_MEMBERS)
    hint = `Nhóm cần ít nhất ${GROUP_MIN_MEMBERS} người. Đăng ký 1 người hãy dùng «Đăng ký ngay».`;
  else if (total > GROUP_MAX_MEMBERS) hint = `Mỗi nhóm tối đa ${GROUP_MAX_MEMBERS} người.`;

  const canContinue = total >= GROUP_MIN_MEMBERS && total <= GROUP_MAX_MEMBERS;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg font-extrabold">
            <Users className="h-5 w-5 text-orange-500" />
            Đăng ký nhóm
          </DialogTitle>
          <DialogDescription>
            Chọn số người cho từng cự ly. Người được đăng ký hộ không cần tài khoản, chỉ cần
            CCCD. Cả nhóm thanh toán bằng 1 mã QR.
          </DialogDescription>
        </DialogHeader>

        <ul className="max-h-[45vh] divide-y divide-border overflow-y-auto rounded-xl border border-border">
          {distances.map((d) => {
            const left = slotsLeftOf(d);
            const value = counts[d.id] ?? 0;
            const room = GROUP_MAX_MEMBERS - (total - value);
            return (
              <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="break-words font-bold text-foreground">{d.name || d.type}</p>
                  <p className={`text-xs ${left > 0 ? "text-muted-foreground" : "font-semibold text-red-600"}`}>
                    {formatPrice(prices[d.id] ?? 0)} / người ·{" "}
                    {left > 0 ? `còn ${left.toLocaleString("vi-VN")} chỗ` : "hết chỗ"}
                  </p>
                </div>
                <QuantityStepper
                  label={`số người cự ly ${d.name || d.type}`}
                  value={value}
                  max={Math.min(left, room)}
                  disabled={left <= 0}
                  onChange={(v) => setCount(d.id, v)}
                />
              </li>
            );
          })}
        </ul>

        <div className="rounded-xl border border-border bg-muted/30 p-3 space-y-2">
          <label
            className={`flex items-start gap-2.5 text-sm ${
              selfAlreadyRegistered ? "opacity-60" : "cursor-pointer"
            }`}
          >
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-border text-orange-500 focus:ring-orange-500"
              checked={includeSelf}
              disabled={selfAlreadyRegistered}
              onChange={(e) => setIncludeSelf(e.target.checked)}
            />
            <span>
              <span className="font-semibold text-foreground inline-flex items-center gap-1">
                <UserCheck className="h-4 w-4 text-orange-500" />
                Tôi cũng tham gia
              </span>
              <span className="block text-xs text-muted-foreground">
                {selfAlreadyRegistered
                  ? "Bạn đã có đăng ký trên giải này, nhóm chỉ gồm người được đăng ký hộ."
                  : "Người 1 sẽ là bạn, thông tin lấy từ hồ sơ tài khoản."}
              </span>
            </span>
          </label>
          {includeSelf && chosen.length > 1 ? (
            <div className="flex flex-wrap items-center gap-2 pl-6 text-xs">
              <span className="text-muted-foreground">Bạn chạy cự ly:</span>
              {chosen.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  aria-pressed={effectiveSelfDistance === d.id}
                  onClick={() => setSelfDistanceId(d.id)}
                  className={`min-h-8 rounded-full border px-3 py-1 font-semibold transition outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 ${
                    effectiveSelfDistance === d.id
                      ? "border-orange-500 bg-orange-500 text-white"
                      : "border-border bg-background text-foreground hover:border-orange-400"
                  }`}
                >
                  {d.name || d.type}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted-foreground">
            Tổng <strong className="text-foreground">{total}</strong> người
          </span>
          <span className="text-xl font-extrabold text-orange-600">{formatPrice(amount)}</span>
        </div>
        <p aria-live="polite" className="-mt-2 text-xs text-muted-foreground empty:hidden">
          {hint}
        </p>

        <DialogFooter>
          <button
            type="button"
            disabled={!canContinue}
            onClick={() =>
              onConfirm({
                counts: Object.fromEntries(
                  Object.entries(counts).filter(([, n]) => n > 0)
                ),
                includeSelf: includeSelf && !selfAlreadyRegistered,
                selfDistanceId: effectiveSelfDistance,
              })
            }
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none"
          >
            Nhập thông tin {total > 0 ? `${total} người` : ""}
            <ChevronRight className="h-4 w-4" />
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
