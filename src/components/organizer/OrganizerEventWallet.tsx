"use client";
import { useOrganizerToastState } from "@/lib/use-organizer-toast-state";
import { useOrganizerErrorState } from "@/lib/use-organizer-error-state";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Award,
  Building2,
  ExternalLink,
  FileText,
  History,
  Loader2,
  RefreshCw,
  Wallet,
} from "lucide-react";
import {
  createPayoutRequest,
  FINANCE_USE_MOCK,
  getEventFinanceSummary,
  getOrganizerWallet,
  saveOrganizerBankAccount,
} from "@/api/finance";
import {
  getOrganizerPrizeSummary,
  listOrganizerPrizeAwards,
} from "@/api/prizes";
import type {
  BankAccountDto,
  EventFinanceSummaryDto,
  OrganizerWalletDto,
} from "@/dto/finance.dto";
import type {
  EventPrizeAwardDto,
  EventPrizeSummaryDto,
} from "@/dto/prize.dto";
import { formatDateTime, formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { prizePaymentMethodLabel, prizeStatusMeta } from "@/lib/prizes";
import { toastError, toastSuccess } from "@/lib/toast";
import { PAGE_SHELL } from "@/lib/page-shell";
import ComplaintPagination from "@/components/complaints/ComplaintPagination";
import OrganizerReconciliationSettlement from "./OrganizerReconciliationSettlement";

export default function OrganizerEventWallet({ eventId }: { eventId: string }) {
  const [wallet, setWallet] = useState<OrganizerWalletDto | null>(null);
  const [ledger, setLedger] = useState<EventFinanceSummaryDto | null>(null);
  const [prizeSummary, setPrizeSummary] = useState<EventPrizeSummaryDto | null>(
    null,
  );
  const [prizeAwards, setPrizeAwards] = useState<EventPrizeAwardDto[]>([]);
  const [prizeTotal, setPrizeTotal] = useState(0);
  const [prizePage, setPrizePage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useOrganizerErrorState();
  const [toast, setToast] = useOrganizerToastState<string | null>(null);
  const [bank, setBank] = useState<BankAccountDto>({
    bankName: "",
    accountNumber: "",
    accountHolderName: "",
    branch: "",
    transferNote: "",
  });
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    try {
      const [w, ev, pSummary, pList] = await Promise.all([
        getOrganizerWallet(),
        getEventFinanceSummary(eventId),
        getOrganizerPrizeSummary(eventId).catch(() => null),
        listOrganizerPrizeAwards(eventId, { page: prizePage, pageSize: 5 }).catch(
          () => null,
        ),
      ]);
      setWallet(w);
      setLedger(ev);
      setPrizeSummary(pSummary);
      setPrizeAwards(pList?.items ?? []);
      setPrizeTotal(pList?.totalCount ?? 0);
      if (w.bankAccount) setBank(w.bankAccount);
    } catch (e) {
      setError(getApiErrorMessage(e, "Không tải được ví giải."));
    } finally {
      setLoading(false);
    }
  }, [eventId, prizePage]);

  useEffect(() => {
    setLoading(true);
    let cancelled = false;
    (async () => {
      await load();
      if (cancelled) return;
    })();
    return () => {
      cancelled = true;
    };
  }, [load]);

  const saveBank = async () => {
    setBusy(true);

    try {
      const w = await saveOrganizerBankAccount(bank);
      setWallet(w);
      toastSuccess("Đã lưu tài khoản nhận giải ngân.");
    } catch (e) {
      toastError(e, "Lưu TK thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const submitPayout = async () => {
    const value = Number(amount.replace(/\D/g, ""));
    setBusy(true);

    try {
      await createPayoutRequest({
        eventId,
        amount: value,
        note: note.trim() || undefined,
      });
      setAmount("");
      setNote("");
      toastSuccess("Đã gửi yêu cầu rút từ túi giải này — chờ Manager duyệt.");
      await load();
    } catch (e) {
      toastError(e, "Tạo yêu cầu rút thất bại.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin text-orange-500" />
        Đang tải ví & giải ngân…
      </div>
    );
  }

  return (
    <div className={`${PAGE_SHELL} space-y-5 py-1`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-orange-500">
            Ví & giải ngân
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
            {ledger?.eventName || "Giải đang mở"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Rút tiền chỉ từ túi escrow của giải đang mở — các giải khác không bị
            trừ.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={`/organizer/events/${eventId}/payout-history`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold hover:bg-muted"
          >
            <History className="h-3.5 w-3.5" /> Lịch sử giải ngân
          </Link>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border px-3 py-2 text-xs font-bold hover:bg-muted"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Làm mới
          </button>
        </div>
      </div>

      {FINANCE_USE_MOCK ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Đang dùng finance mock (NEXT_PUBLIC_FINANCE_USE_MOCK=true) — doanh thu /
          hoàn tiền không đồng bộ PayOS thật. Tắt flag và reload để đọc ledger BE.
        </div>
      ) : null}
      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <section className="space-y-2 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <FileText className="h-4 w-4 text-orange-500" />
          Chính sách tài chính (tóm tắt)
        </h2>
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
          <li>
            <strong className="text-foreground">Hoàn tiền VĐV:</strong> theo
            trạng thái thanh toán / yêu cầu hoàn trên RaceDay; số đã hoàn hiện ở
            «Hoàn tiền VĐV» của túi giải.
          </li>
          <li>
            <strong className="text-foreground">Hoa hồng / phí nền tảng:</strong>{" "}
            {ledger ? `${ledger.platformFeePercent}%` : "5%"} trên doanh thu vé (đã khấu trừ trong mục Thực nhận BTC).
          </li>
          <li>
            <strong className="text-foreground">Rút tiền BTC:</strong> chỉ từ túi
            escrow của <em>giải đang mở</em>; cần TK nhận hợp lệ và chờ Manager
            duyệt yêu cầu rút.
            {ledger?.withdrawPolicyNote
              ? ` ${ledger.withdrawPolicyNote}`
              : ""}
          </li>
        </ul>
      </section>

      {ledger ? (
        <section className="space-y-3 rounded-2xl border border-orange-300/50 bg-orange-500/[0.06] p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-bold text-foreground">
            <Wallet className="h-4 w-4 text-orange-500" />
            Túi giải đang mở
          </div>
          <p className="text-xs text-muted-foreground">{ledger.withdrawPolicyNote}</p>
          {ledger.withdrawPhase ? (
            <p className="text-xs font-semibold text-orange-800">
              Phase: {ledger.withdrawPhase}
              {typeof ledger.daysUntilEvent === "number"
                ? ` · còn ${ledger.daysUntilEvent} ngày tới giải`
                : ""}
              {ledger.withdrawPhase === "advance" && ledger.advanceCapAmount
                ? ` · trần tạm ứng ${formatPrice(ledger.advanceCapAmount)}`
                : ""}
              {ledger.withdrawPhase === "final" && ledger.finalCapAmount
                ? ` · trần sau giải ${formatPrice(ledger.finalCapAmount)}`
                : ""}
            </p>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {(
              [
                ["Doanh thu giải", ledger.grossRevenue],
                ["Hoàn tiền VĐV", ledger.refundedTotal],
                ["Khả dụng rút (giải này)", ledger.availableToWithdraw],
                ["Escrow giữ / pending", ledger.escrowHeld + ledger.payoutPending],
              ] as const
            ).map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-border/50 bg-card/80 p-3"
              >
                <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                  {label}
                </p>
                <p className="mt-0.5 text-lg font-extrabold text-orange-600">
                  {formatPrice(value)}
                </p>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* ─── CHI PHÍ TRAO GIẢI (TIỀN RA NGOÀI ESCROW) ─── */}
      <section className="space-y-4 rounded-2xl border border-emerald-200/80 bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <Award className="h-4 w-4 text-emerald-600" />
              Chi phí trao giải (Tiền ra của giải)
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Thống kê tiền thưởng BTC đã chốt và đã chi trả ngoài cho VĐV đạt giải — không khấu trừ vào số dư rút vé Escrow nhưng tính vào kết quả tài chính ròng của giải.
            </p>
          </div>
          <Link
            href={`/organizer/events/${eventId}/results?tab=prizes`}
            className="inline-flex items-center gap-1 rounded-xl border border-border px-3 py-1.5 text-xs font-bold text-foreground hover:border-orange-400 hover:text-orange-700"
          >
            Quản lý trao giải
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-xl border border-border/60 bg-muted/25 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Tổng quỹ giải đã chốt
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-foreground tabular-nums">
              {formatPrice(prizeSummary?.awardedTotal ?? 0)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {prizeSummary?.awardCount ?? 0} suất trao giải
            </p>
          </div>
          <div className="rounded-xl border border-red-200/80 bg-red-50/40 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-red-800">
              Tiền ra · Đã chi thưởng VĐV
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-red-700 tabular-nums">
              -{formatPrice(prizeSummary?.paidTotal ?? 0)}
            </p>
            <p className="mt-0.5 text-[11px] text-red-800/80">
              {(prizeSummary?.paidCount ?? 0) + (prizeSummary?.confirmedCount ?? 0)} suất đã chi
            </p>
          </div>
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-900">
              Còn phải chi thưởng
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-amber-800 tabular-nums">
              {formatPrice(prizeSummary?.pendingPayTotal ?? 0)}
            </p>
            <p className="mt-0.5 text-[11px] text-amber-900/80">
              {prizeSummary?.bankSubmittedCount ?? 0} VĐV đã gửi STK
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">
              Ước tính ròng sau thưởng
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-emerald-700 tabular-nums">
              {formatPrice(
                (ledger?.netToOrganizer ?? 0) - (prizeSummary?.paidTotal ?? 0),
              )}
            </p>
            <p className="mt-0.5 text-[11px] text-emerald-900/80">
              Thực nhận vé − Đã chi thưởng
            </p>
          </div>
        </div>

        {prizeAwards.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-border/70">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-muted/50 text-[11px] uppercase text-muted-foreground">
                  <tr>
                    <th className="px-3.5 py-2.5">VĐV / BIB</th>
                    <th className="px-3.5 py-2.5">Giải thưởng</th>
                    <th className="px-3.5 py-2.5 text-right">Số tiền ra</th>
                    <th className="px-3.5 py-2.5">Trạng thái</th>
                    <th className="px-3.5 py-2.5 text-right">Chứng từ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {prizeAwards.map((a) => {
                    const meta = prizeStatusMeta(a.status);
                    return (
                      <tr key={a.id}>
                        <td className="px-3.5 py-2.5">
                          <div className="font-semibold text-foreground">
                            {a.runnerName}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            BIB {a.bibNumber || "—"}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="font-medium text-foreground">
                            {a.prizeTitle}
                          </div>
                          <div className="text-[11px] text-muted-foreground">
                            {a.distanceName} · Hạng #{a.rank}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-bold text-red-700 tabular-nums">
                          {a.cashAmount > 0 ? `-${formatPrice(a.cashAmount)}` : "Hiện vật"}
                        </td>
                        <td className="px-3.5 py-2.5">
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          {a.paidAtUtc ? (
                            <div className="mt-0.5 text-[10px] text-muted-foreground">
                              {prizePaymentMethodLabel(a.paymentMethod)} ·{" "}
                              {formatDateTime(a.paidAtUtc)}
                            </div>
                          ) : null}
                        </td>
                        <td className="px-3.5 py-2.5 text-right">
                          {a.receiptUrl ? (
                            <a
                              href={a.receiptUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-orange-600 hover:underline"
                            >
                              Biên lai
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            <span className="text-muted-foreground">
                              {a.transferReference || "—"}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <ComplaintPagination
              page={prizePage}
              pageSize={5}
              totalCount={prizeTotal}
              onChange={setPrizePage}
              itemLabel="khoản thưởng"
            />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            Chưa phát sinh khoản chi trao giải nào cho giải này.
          </p>
        )}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Building2 className="h-4 w-4 text-orange-500" />
            Tài khoản nhận giải ngân
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="font-semibold text-muted-foreground">Ngân hàng</span>
              <input
                value={bank.bankName}
                onChange={(e) =>
                  setBank((b) => ({ ...b, bankName: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">
                Số tài khoản
              </span>
              <input
                value={bank.accountNumber}
                onChange={(e) =>
                  setBank((b) => ({ ...b, accountNumber: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">
                Chủ tài khoản
              </span>
              <input
                value={bank.accountHolderName}
                onChange={(e) =>
                  setBank((b) => ({ ...b, accountHolderName: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">
                Chi nhánh
              </span>
              <input
                value={bank.branch || ""}
                onChange={(e) =>
                  setBank((b) => ({ ...b, branch: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                placeholder="Đà Nẵng, Hà Nội,…"
              />
            </label>
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="font-semibold text-muted-foreground">
                Nội dung CK giải ngân (gợi ý)
              </span>
              <input
                value={bank.transferNote || ""}
                onChange={(e) =>
                  setBank((b) => ({ ...b, transferNote: e.target.value }))
                }
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                placeholder="Giai ngan BTC + ten giai"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy || !bank.bankName || !bank.accountNumber}
            onClick={() => void saveBank()}
            className="rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            Lưu tài khoản
          </button>
        </section>

        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <h2 className="text-sm font-bold">Xin rút từ giải này</h2>
          <p className="text-xs text-muted-foreground">
            Manager duyệt lệnh → chuyển khoản ngoài hệ thống vào STK đã lưu →
            xác nhận kèm biên nhận. Số tiền ≤ khả dụng của túi giải đang mở
            {ledger
              ? ` (${formatPrice(ledger.availableToWithdraw)})`
              : ""}
            .
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">
                Số tiền (VND)
              </span>
              <input
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                inputMode="numeric"
                placeholder="5000000"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">Ghi chú</span>
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                placeholder="Đợt rút…"
              />
            </label>
          </div>
          <button
            type="button"
            disabled={busy || !amount}
            onClick={() => void submitPayout()}
            className="rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
          >
            Gửi yêu cầu giải ngân
          </button>
        </section>
      </div>

      <OrganizerReconciliationSettlement
        eventId={eventId}
        onLedgerUpdated={() => void load()}
      />
    </div>
  );
}
