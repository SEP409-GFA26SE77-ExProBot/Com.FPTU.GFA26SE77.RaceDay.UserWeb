"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Award, Copy, Loader2, RefreshCw, Search } from "lucide-react";
import { confirmPrizePaid, listOrganizerPrizeAwards } from "@/api/prizes";
import type { OrganizerPrizeAwardDto, OrganizerPrizeAwardsDto } from "@/dto/prize.dto";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL } from "@/lib/page-shell";
import {
  ORGANIZER_AWARD_STATUS,
  PRIZE_GENDERS,
  PRIZE_TONE_CLASS,
  formatPrizeAmount,
  prizeGenderLabel,
  totalPrizeAmount,
} from "@/lib/prizes";
import { toastError, toastSuccess } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | "need-bank" | "to-pay" | "not_received" | "paid" | "received";

const STATUS_FILTERS: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "Tất cả trạng thái" },
  { value: "to-pay", label: "Cần chuyển tiền (đã có STK)" },
  { value: "need-bank", label: "Chờ VĐV nhập STK" },
  { value: "not_received", label: "VĐV báo chưa nhận" },
  { value: "paid", label: "Đã chuyển · chờ VĐV xác nhận" },
  { value: "received", label: "Hoàn tất" },
];

function matchesStatus(a: OrganizerPrizeAwardDto, f: StatusFilter): boolean {
  switch (f) {
    case "all":
      return true;
    case "to-pay":
      return a.canConfirmPaid;
    case "need-bank":
      return a.status === "notified" && a.amount > 0 && !a.bankAccountNumber;
    default:
      return a.status === f;
  }
}

function clock(utc: string | null | undefined): string {
  if (!utc) return "";
  const d = new Date(utc);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hour12: false });
}

/** Trang "Trao giải": VĐV trúng giải sau khi công bố kết quả, STK nhận tiền và xác nhận đã chuyển. */
export default function OrganizerPrizeAwards({ eventId }: { eventId: string }) {
  const [data, setData] = useState<OrganizerPrizeAwardsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [distanceFilter, setDistanceFilter] = useState("all");
  const [genderFilter, setGenderFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");
  const [confirming, setConfirming] = useState<OrganizerPrizeAwardDto | null>(null);
  const [paying, setPaying] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await listOrganizerPrizeAwards(eventId);
      setData(res);
      setError(null);
    } catch (e) {
      setError(getApiErrorMessage(e, "Không tải được danh sách trao giải."));
    }
  }, [eventId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await listOrganizerPrizeAwards(eventId);
        if (!cancelled) {
          setData(res);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(getApiErrorMessage(e, "Không tải được danh sách trao giải."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const items = useMemo(() => data?.items ?? [], [data]);
  const distances = useMemo(() => data?.distances ?? [], [data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (a) =>
        (distanceFilter === "all" || a.distanceId === distanceFilter) &&
        (genderFilter === "all" || a.gender === genderFilter) &&
        matchesStatus(a, statusFilter) &&
        (!q ||
          a.runnerName.toLowerCase().includes(q) ||
          (a.bibNumber ?? "").toLowerCase().includes(q) ||
          a.phone.includes(q))
    );
  }, [items, distanceFilter, genderFilter, statusFilter, search]);

  const toPay = items.filter((a) => a.canConfirmPaid);
  const needBank = items.filter((a) => a.status === "notified" && a.amount > 0 && !a.bankAccountNumber);
  const notReceived = items.filter((a) => a.status === "not_received");
  const done = items.filter((a) => a.status === "received");
  const unpublished = distances.filter((d) => d.prizeCount > 0 && !d.resultsPublished);
  const filtersActive = distanceFilter !== "all" || genderFilter !== "all" || statusFilter !== "all" || search.trim() !== "";

  const clearFilters = () => {
    setDistanceFilter("all");
    setGenderFilter("all");
    setStatusFilter("all");
    setSearch("");
  };

  const doConfirmPaid = async () => {
    if (!confirming) return;
    setPaying(true);
    try {
      const updated = await confirmPrizePaid(eventId, confirming.id);
      setData((prev) =>
        prev ? { ...prev, items: prev.items.map((a) => (a.id === updated.id ? updated : a)) } : prev
      );
      toastSuccess(`Đã xác nhận chuyển ${formatPrizeAmount(updated.amount)} cho ${updated.runnerName}.`);
      setConfirming(null);
    } catch (e) {
      toastError(getApiErrorMessage(e, "Không xác nhận được. Vui lòng thử lại."));
    } finally {
      setPaying(false);
    }
  };

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toastSuccess("Đã sao chép số tài khoản.");
    } catch {
      toastError("Không sao chép được. Hãy chọn và sao chép thủ công.");
    }
  };

  return (
    <div className={`${PAGE_SHELL} space-y-5 pb-10 pt-2`}>
      <header className="relative overflow-hidden rounded-3xl border border-orange-200/70 bg-gradient-to-br from-orange-50 via-white to-red-50 px-5 py-6 sm:px-8">
        <div className="relative flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-orange-600">RaceDay · Vận hành giải</p>
            <h1 className="text-2xl font-black tracking-tight text-slate-950 sm:text-3xl">Trao giải</h1>
            <p className="text-sm leading-relaxed text-slate-600">
              Danh sách VĐV trúng giải được tạo khi bạn công bố kết quả cự ly. VĐV nhập số tài khoản trên trang vé của
              họ; sau khi chuyển khoản, bấm “Xác nhận đã chuyển” để VĐV kiểm tra và xác nhận đã nhận.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => void refresh()}
              disabled={refreshing || loading}
              className="min-h-11 rounded-xl bg-card"
            >
              <RefreshCw className={cn("h-4 w-4", refreshing && "animate-spin")} aria-hidden /> Làm mới
            </Button>
          </div>
        </div>
      </header>

      {loading ? (
        <div className="flex min-h-[30vh] items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" aria-hidden /> Đang tải danh sách trao giải…
        </div>
      ) : error && !data ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-4 text-sm text-red-800">
          <p>{error}</p>
          <Button type="button" variant="outline" className="mt-3 min-h-11 bg-card" onClick={() => void refresh()}>
            Thử lại
          </Button>
        </div>
      ) : (
        <>
          {error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat
              label="Cần chuyển tiền"
              value={toPay.length}
              hint={toPay.length ? formatPrizeAmount(totalPrizeAmount(toPay)) : "Không có"}
              tone="amber"
              onClick={() => setStatusFilter("to-pay")}
            />
            <Stat
              label="Chờ VĐV nhập STK"
              value={needBank.length}
              hint={needBank.length ? formatPrizeAmount(totalPrizeAmount(needBank)) : "Không có"}
              tone="muted"
              onClick={() => setStatusFilter("need-bank")}
            />
            <Stat
              label="VĐV báo chưa nhận"
              value={notReceived.length}
              hint={notReceived.length ? "Kiểm tra và chuyển lại" : "Không có"}
              tone="red"
              onClick={() => setStatusFilter("not_received")}
            />
            <Stat
              label="Hoàn tất"
              value={done.length}
              hint={`${items.length} VĐV trúng giải`}
              tone="emerald"
              onClick={() => setStatusFilter("received")}
            />
          </div>

          {unpublished.length > 0 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              <p className="font-semibold">
                Chưa công bố kết quả: {unpublished.map((d) => d.name).join(", ")}
              </p>
              <p className="mt-0.5 text-xs text-amber-900/90">
                Danh sách trúng giải của các cự ly này sẽ có sau khi bạn công bố kết quả.{" "}
                <Link href={`/organizer/events/${eventId}/results`} className="font-bold underline underline-offset-2">
                  Mở Kết quả giải
                </Link>
              </p>
            </div>
          ) : null}

          <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm sm:p-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <FilterSelect id="award-distance" label="Cự ly" value={distanceFilter} onChange={setDistanceFilter}>
                <SelectItem value="all">Tất cả cự ly</SelectItem>
                {distances.map((d) => (
                  <SelectItem key={d.distanceId} value={d.distanceId}>
                    {d.name} · {d.distanceKm} km
                  </SelectItem>
                ))}
              </FilterSelect>
              <FilterSelect id="award-gender" label="Giới tính" value={genderFilter} onChange={setGenderFilter}>
                <SelectItem value="all">Nam và Nữ</SelectItem>
                {PRIZE_GENDERS.map((g) => (
                  <SelectItem key={g.value} value={g.value}>
                    {g.label}
                  </SelectItem>
                ))}
              </FilterSelect>
              <FilterSelect
                id="award-status"
                label="Trạng thái"
                value={statusFilter}
                onChange={(v) => setStatusFilter(v as StatusFilter)}
              >
                {STATUS_FILTERS.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </FilterSelect>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="award-search" className="text-xs font-semibold text-muted-foreground">
                  Tìm VĐV
                </Label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
                  <Input
                    id="award-search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tên, BIB hoặc SĐT"
                    className="h-11 rounded-xl pl-9"
                  />
                </div>
              </div>
            </div>
            <p className="mt-3 text-xs text-muted-foreground" role="status" aria-atomic="true">
              {filtered.length} / {items.length} VĐV trúng giải
              {filtersActive ? (
                <button type="button" onClick={clearFilters} className="ml-2 font-bold text-orange-700 hover:underline">
                  Xóa bộ lọc
                </button>
              ) : null}
            </p>
          </section>

          {items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
              <Award className="mx-auto h-10 w-10 text-muted-foreground" aria-hidden />
              <h2 className="mt-3 text-lg font-bold">Chưa có VĐV trúng giải</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Danh sách tự tạo khi bạn công bố kết quả một cự ly có giải thưởng (cấu hình ở Hồ sơ → Quản lý nội dung).
              </p>
              <Link
                href={`/organizer/events/${eventId}/results`}
                className="mt-4 inline-flex min-h-11 items-center rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-5 text-sm font-bold text-white"
              >
                Mở Kết quả giải
              </Link>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-10 text-center">
              <h2 className="text-base font-bold">Không có VĐV phù hợp bộ lọc</h2>
              <Button type="button" variant="outline" className="mt-3 min-h-11" onClick={clearFilters}>
                Xóa bộ lọc
              </Button>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm">
              <div className="overflow-x-auto">
                <Table className="min-w-[960px]">
                  <TableHeader>
                    <TableRow className="bg-muted/40">
                      <TableHead className="w-[22%]">VĐV</TableHead>
                      <TableHead className="w-[20%]">Giải</TableHead>
                      <TableHead className="text-right">Tiền thưởng</TableHead>
                      <TableHead className="w-[24%]">Tài khoản nhận</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filtered.map((a) => {
                      const st = ORGANIZER_AWARD_STATUS[a.status];
                      return (
                        <TableRow key={a.id} className="align-top">
                          <TableCell className="whitespace-normal">
                            <p className="font-semibold text-foreground">{a.runnerName}</p>
                            <p className="text-xs text-muted-foreground">
                              {a.bibNumber ? `BIB ${a.bibNumber} · ` : ""}
                              {a.phone}
                            </p>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <p className="font-semibold text-foreground">{a.title}</p>
                            <p className="text-xs text-muted-foreground">
                              {a.distanceName} · {prizeGenderLabel(a.gender)} · Top {a.rank}
                            </p>
                            {a.reward ? <p className="mt-0.5 text-xs text-muted-foreground">+ {a.reward}</p> : null}
                          </TableCell>
                          <TableCell className="text-right font-bold tabular-nums text-orange-700">
                            {a.amount > 0 ? formatPrizeAmount(a.amount) : <span className="font-normal text-muted-foreground">Hiện vật</span>}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            {a.bankAccountNumber ? (
                              <div className="space-y-0.5">
                                <p className="text-xs text-muted-foreground">{a.bankName}</p>
                                <p className="flex items-center gap-1.5 font-mono text-sm font-semibold text-foreground">
                                  {a.bankAccountNumber}
                                  <button
                                    type="button"
                                    onClick={() => void copy(a.bankAccountNumber ?? "")}
                                    aria-label={`Sao chép số tài khoản của ${a.runnerName}`}
                                    title="Sao chép"
                                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground"
                                  >
                                    <Copy className="h-3.5 w-3.5" aria-hidden />
                                  </button>
                                </p>
                                <p className="text-xs uppercase text-foreground">{a.bankAccountHolder}</p>
                              </div>
                            ) : a.amount > 0 ? (
                              <span className="text-xs text-muted-foreground">VĐV chưa nhập</span>
                            ) : (
                              <span className="text-xs text-muted-foreground">Không cần</span>
                            )}
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <span className={cn("inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold", PRIZE_TONE_CLASS[st.tone])}>
                              {st.label}
                            </span>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {a.status === "paid" && a.paidAtUtc ? `Chuyển lúc ${clock(a.paidAtUtc)}` : null}
                              {a.status === "not_received" && a.notReceivedAtUtc
                                ? `Báo lúc ${clock(a.notReceivedAtUtc)}${a.notReceivedCount > 1 ? ` (lần ${a.notReceivedCount})` : ""}`
                                : null}
                              {a.status === "received" && a.receivedAtUtc ? `Lúc ${clock(a.receivedAtUtc)}` : null}
                              {a.status === "notified" ? `Công bố lúc ${clock(a.notifiedAtUtc)}` : null}
                            </p>
                          </TableCell>
                          <TableCell className="text-right">
                            {a.canConfirmPaid ? (
                              <Button
                                type="button"
                                onClick={() => setConfirming(a)}
                                className="min-h-10 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-3 text-xs font-bold text-white hover:opacity-95"
                              >
                                {a.status === "not_received" ? "Xác nhận đã chuyển lại" : "Xác nhận đã chuyển"}
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </>
      )}

      <Dialog open={confirming !== null} onOpenChange={(v) => !paying && !v && setConfirming(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận đã chuyển tiền thưởng</DialogTitle>
            <DialogDescription>
              Chỉ xác nhận sau khi chuyển khoản thành công. VĐV sẽ được báo để kiểm tra tài khoản.
            </DialogDescription>
          </DialogHeader>
          {confirming ? (
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5 rounded-xl border border-border bg-muted/30 p-3 text-sm">
              <dt className="text-muted-foreground">VĐV</dt>
              <dd className="font-semibold">{confirming.runnerName}</dd>
              <dt className="text-muted-foreground">Giải</dt>
              <dd>{confirming.title} · {confirming.distanceName}</dd>
              <dt className="text-muted-foreground">Số tiền</dt>
              <dd className="font-bold text-orange-700">{formatPrizeAmount(confirming.amount)}</dd>
              <dt className="text-muted-foreground">Tài khoản</dt>
              <dd className="break-words">
                {confirming.bankName} · <span className="font-mono">{confirming.bankAccountNumber}</span> ·{" "}
                {confirming.bankAccountHolder}
              </dd>
            </dl>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setConfirming(null)} disabled={paying}>
              Huỷ
            </Button>
            <Button
              type="button"
              onClick={() => void doConfirmPaid()}
              disabled={paying}
              className="min-h-11 bg-gradient-to-r from-orange-500 to-red-600 text-white hover:opacity-95"
            >
              {paying ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {paying ? "Đang xác nhận…" : "Đã chuyển khoản"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Stat({
  label,
  value,
  hint,
  tone,
  onClick,
}: {
  label: string;
  value: number;
  hint: string;
  tone: keyof typeof PRIZE_TONE_CLASS;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "min-h-11 rounded-2xl border px-4 py-3 text-left transition-shadow hover:shadow-sm",
        PRIZE_TONE_CLASS[tone]
      )}
    >
      <span className="block text-xs font-semibold">{label}</span>
      <span className="mt-0.5 block text-2xl font-black tabular-nums">{value}</span>
      <span className="block text-xs opacity-80">{hint}</span>
    </button>
  );
}

function FilterSelect({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id} className="text-xs font-semibold text-muted-foreground">
        {label}
      </Label>
      <Select value={value} onValueChange={onChange}>
        <SelectTrigger id={id} className="h-11 w-full rounded-xl px-3">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>{children}</SelectContent>
      </Select>
    </div>
  );
}
