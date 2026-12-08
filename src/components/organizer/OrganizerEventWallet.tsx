"use client";
import { useOrganizerToastState } from "@/lib/use-organizer-toast-state";
import { useOrganizerErrorState } from "@/lib/use-organizer-error-state";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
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
  getPayoutBanks,
  verifyPayoutBank,
} from "@/api/finance";
import type {
  BankAccountDto,
  EventFinanceSummaryDto,
  OrganizerWalletDto,
} from "@/dto/finance.dto";
import { formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { toastError, toastSuccess } from "@/lib/toast";
import { PAGE_SHELL } from "@/lib/page-shell";
import OrganizerReconciliationSettlement from "./OrganizerReconciliationSettlement";

/** Mức rút tối thiểu — khớp PlatformFinanceSettings.MinPayoutAmount ở backend. */
const MIN_PAYOUT_AMOUNT = 1_000;

export default function OrganizerEventWallet({ eventId }: { eventId: string }) {
  const [wallet, setWallet] = useState<OrganizerWalletDto | null>(null);
  const [ledger, setLedger] = useState<EventFinanceSummaryDto | null>(null);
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
  const [banks, setBanks] = useState<{ bin: string; name: string }[]>([]);
  const [bankError, setBankError] = useState("");
  const [checking, setChecking] = useState(false);
  const loadBanks = async () => {
    try { setBanks(await getPayoutBanks()); setBankError(""); }
    catch (e) { setBankError(getApiErrorMessage(e, "Không tải được danh sách ngân hàng.")); }
  };
  useEffect(() => {
    let cancelled = false;
    getPayoutBanks().then(items => { if (!cancelled) setBanks(items); })
      .catch(e => { if (!cancelled) setBankError(getApiErrorMessage(e, "Không tải được danh sách ngân hàng.")); });
    return () => { cancelled = true; };
  }, []);
  const checkBank = async () => {
    setChecking(true);
    setBankError("");
    const bin = bank.bin || "";
    const number = bank.accountNumber.trim();
    try {
      const verified = await verifyPayoutBank(bin, number);
      setBank(current => current.bin === bin && current.accountNumber.trim() === number
        ? { ...current, ...verified } : current);
    } catch (e) { setBankError(getApiErrorMessage(e, "Chưa kiểm tra được tài khoản.")); }
    finally { setChecking(false); }
  };
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(async () => {

    try {
      const [w, ev] = await Promise.all([
        getOrganizerWallet(),
        getEventFinanceSummary(eventId),
      ]);
      setWallet(w);
      setLedger(ev);
      if (w.bankAccount) setBank(w.bankAccount);
    } catch (e) {
      setError(getApiErrorMessage(e, "Không tải được ví giải."));
    } finally {
      setLoading(false);
    }
  }, [eventId]);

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
      if (w.bankAccount) setBank(w.bankAccount);
      toastSuccess("Đã lưu tài khoản nhận giải ngân.");
    } catch (e) {
      toastError(e, "Lưu TK thất bại.");
    } finally {
      setBusy(false);
    }
  };

  const bankSaved = Boolean(wallet?.bankAccount?.verifiedAtUtc && bank.verifiedAtUtc
    && wallet.bankAccount.bin === bank.bin && wallet.bankAccount.accountNumber === bank.accountNumber.trim()
    && wallet.bankAccount.accountHolderName === bank.accountHolderName);
  const submitPayout = async () => {
    if (!bankSaved) { toastError("Vui lòng kiểm tra và lưu tài khoản nhận tiền trước."); return; }
    const value = Number(amount.replace(/\D/g, ""));
    if (value < MIN_PAYOUT_AMOUNT) {
      toastError(`Số tiền rút tối thiểu ${formatPrice(MIN_PAYOUT_AMOUNT)}.`);
      return;
    }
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
          hoàn tiền không đồng bộ với cổng thanh toán thật. Tắt flag và reload để đọc ledger BE.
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
            {ledger ? `${ledger.platformFeePercent}%` : "10%"} trên doanh thu vé (đã khấu trừ trong mục Thực nhận BTC).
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

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <h2 className="flex items-center gap-2 text-sm font-bold">
            <Building2 className="h-4 w-4 text-orange-500" />
            Tài khoản nhận giải ngân
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs sm:col-span-2">
              <span className="font-semibold text-muted-foreground">Ngân hàng</span>
              <select aria-label="Ngân hàng" value={bank.bin || ""} disabled={checking || busy}
                onChange={e => setBank(b => ({ ...b, bin: e.target.value,
                  bankName: banks.find(item => item.bin === e.target.value)?.name || "",
                  accountHolderName: "", verifiedAtUtc: undefined, verificationToken: undefined }))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm">
                <option value="">Chọn ngân hàng</option>
                {banks.map(item => <option key={item.bin} value={item.bin}>{item.name}</option>)}
              </select>
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold text-muted-foreground">
                Số tài khoản
              </span>
              <input
                value={bank.accountNumber}
                disabled={checking || busy}
                inputMode="numeric"
                maxLength={19}
                onChange={(e) =>
                  setBank((b) => ({ ...b, accountNumber: e.target.value, accountHolderName: "", verifiedAtUtc: undefined, verificationToken: undefined }))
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
                readOnly
                placeholder="Tên hiện sau khi kiểm tra tài khoản"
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
          <div className="space-y-2">
            {bankError && <p role="alert" className="text-sm text-red-600">{bankError} {!banks.length && <button type="button" onClick={() => void loadBanks()} className="underline">Tải lại danh sách</button>}</p>}
            <button type="button" disabled={checking || busy || !bank.bin || !/^[0-9]{6,19}$/.test(bank.accountNumber.trim())}
              onClick={() => void checkBank()} className="min-h-11 rounded-xl border px-4 text-sm font-semibold disabled:opacity-40">
              {checking ? "Đang kiểm tra…" : "Kiểm tra tài khoản"}
            </button>
            {bank.verifiedAtUtc ? <p role="status" className="text-sm text-emerald-700">Đã xác minh. Kiểm tra tên người nhận trước khi lưu tài khoản.</p>
              : <p className="text-xs text-muted-foreground">Tài khoản cần được kiểm tra trước khi gửi yêu cầu giải ngân.</p>}
          </div>
          <button
            type="button"
            disabled={busy || checking || !bank.verifiedAtUtc}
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
            xác nhận kèm biên nhận. Số tiền tối thiểu{" "}
            {formatPrice(MIN_PAYOUT_AMOUNT)} và không vượt quá khả dụng của túi giải đang mở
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
            disabled={busy || checking || !amount || !bankSaved}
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
