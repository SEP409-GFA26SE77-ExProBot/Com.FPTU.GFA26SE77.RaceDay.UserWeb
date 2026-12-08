"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, Landmark, Loader2, Trophy } from "lucide-react";
import type { RegistrationDto } from "@/dto/event.dto";
import type { RegistrationPrizeDto } from "@/dto/prize.dto";
import { confirmPrizeReceived, reportPrizeNotReceived, submitPrizeBankAccount } from "@/api/prizes";
import { getPayoutBanks, verifyPayoutBank } from "@/api/finance";
import { getApiErrorMessage } from "@/lib/error";
import { formatPrizeAmount, maskAccountNumber, PRIZE_TONE_CLASS, RUNNER_AWARD_STATUS } from "@/lib/prizes";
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
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

function clock(utc: string | null | undefined): string {
  if (!utc) return "";
  const d = new Date(utc);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hour12: false });
}

const fieldClass = "h-11 rounded-xl text-sm";

/**
 * Giải thưởng trên thẻ vé (sau khi BTC công bố kết quả). Không trúng giải → không hiện gì.
 * notified: nhập / sửa STK → paid: xác nhận đã nhận hoặc báo chưa nhận (gửi Manager + BTC) → received.
 */
export default function PrizeAwardPanel({
  reg,
  onChanged,
}: {
  reg: RegistrationDto;
  onChanged: (patch: Partial<RegistrationDto>) => void;
}) {
  const prize = reg.prize;
  const [bankOpen, setBankOpen] = useState(false);
  const [receivedOpen, setReceivedOpen] = useState(false);
  const [notReceivedOpen, setNotReceivedOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!prize || prize.status === "not_eligible") return null;

  const status = RUNNER_AWARD_STATUS[prize.status];
  const amount = prize.amount ?? 0;
  const hasBank = Boolean(prize.bankAccountNumber);
  const update = (next: RegistrationPrizeDto) => onChanged({ prize: next });

  const confirmReceived = async () => {
    setBusy(true);
    try {
      update(await confirmPrizeReceived(reg.id));
      setReceivedOpen(false);
      toastSuccess("Đã xác nhận nhận tiền thưởng. Cảm ơn bạn!");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Không xác nhận được. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={cn("rounded-xl border px-3 py-3 text-sm", PRIZE_TONE_CLASS[status.tone])}>
      <div className="flex items-start gap-2.5">
        <Trophy className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="min-w-0 flex-1 space-y-1">
          <p className="font-bold">
            {status.label}
            <span className="font-semibold"> · {prize.title}</span>
          </p>
          <p className="text-xs leading-relaxed opacity-90">
            {amount > 0 ? <span className="font-bold tabular-nums">{formatPrizeAmount(amount)}</span> : null}
            {amount > 0 && prize.reward ? " + " : null}
            {prize.reward}
            {amount === 0 ? " · trao tại lễ bế mạc" : null}
          </p>

          {prize.status === "notified" ? (
            <p className="text-xs leading-relaxed">
              {hasBank
                ? `Đã gửi STK ${prize.bankName} · ${maskAccountNumber(prize.bankAccountNumber)}. BTC sẽ chuyển tiền và báo lại tại đây.`
                : "Nhập số tài khoản ngân hàng để BTC chuyển tiền thưởng cho bạn."}
            </p>
          ) : null}
          {prize.status === "paid" ? (
            <p className="text-xs leading-relaxed">
              BTC báo đã chuyển vào {prize.bankName} · {maskAccountNumber(prize.bankAccountNumber)}
              {prize.paidAtUtc ? ` lúc ${clock(prize.paidAtUtc)}` : ""}. Kiểm tra tài khoản rồi xác nhận giúp BTC.
            </p>
          ) : null}
          {prize.status === "not_received" ? (
            <p className="text-xs leading-relaxed">
              Bạn báo chưa nhận được tiền{prize.notReceivedAtUtc ? ` lúc ${clock(prize.notReceivedAtUtc)}` : ""}. Manager
              và BTC đang kiểm tra; xem phản hồi của BTC tại{" "}
              <Link href="/disputes" className="font-bold underline underline-offset-2">
                Khiếu nại của tôi
              </Link>
              . Nếu STK sai, hãy sửa lại.
            </p>
          ) : null}
          {prize.status === "received" && prize.receivedAtUtc && amount > 0 ? (
            <p className="inline-flex items-center gap-1 text-xs">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Xác nhận lúc {clock(prize.receivedAtUtc)}
            </p>
          ) : null}

          {prize.canSubmitBankAccount || prize.canConfirmReceived ? (
            <div className="flex flex-wrap gap-2 pt-1.5">
              {prize.canSubmitBankAccount ? (
                <button
                  type="button"
                  onClick={() => setBankOpen(true)}
                  className={cn(
                    "inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-xs font-bold",
                    hasBank
                      ? "border border-current/30 bg-white/70 hover:bg-white"
                      : "bg-amber-600 text-white hover:bg-amber-700"
                  )}
                >
                  <Landmark className="h-3.5 w-3.5" aria-hidden />
                  {hasBank ? "Sửa STK" : "Nhập TK nhận tiền"}
                </button>
              ) : null}
              {prize.canConfirmReceived ? (
                <>
                  <button
                    type="button"
                    onClick={() => setReceivedOpen(true)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Đã nhận được tiền
                  </button>
                  {prize.canReportNotReceived ? (
                    <button
                      type="button"
                      onClick={() => setNotReceivedOpen(true)}
                      className="inline-flex min-h-11 items-center rounded-xl border border-red-300 bg-white/70 px-3 text-xs font-bold text-red-800 hover:bg-white"
                    >
                      Chưa nhận được tiền
                    </button>
                  ) : null}
                </>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      <BankAccountDialog
        open={bankOpen}
        onOpenChange={setBankOpen}
        regId={reg.id}
        prize={prize}
        onSaved={(next) => {
          update(next);
          setBankOpen(false);
        }}
      />

      <Dialog open={receivedOpen} onOpenChange={(v) => !busy && setReceivedOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận đã nhận tiền thưởng</DialogTitle>
            <DialogDescription>
              Bạn đã nhận đủ {formatPrizeAmount(amount)} vào tài khoản {prize.bankName} ·{" "}
              {maskAccountNumber(prize.bankAccountNumber)}? Sau khi xác nhận, giải thưởng được đánh dấu hoàn tất và không
              báo chưa nhận được nữa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setReceivedOpen(false)} disabled={busy}>
              Để sau
            </Button>
            <Button
              type="button"
              className="min-h-11 bg-emerald-600 text-white hover:bg-emerald-700"
              onClick={() => void confirmReceived()}
              disabled={busy}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {busy ? "Đang xác nhận…" : "Đã nhận đủ"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NotReceivedDialog
        open={notReceivedOpen}
        onOpenChange={setNotReceivedOpen}
        reg={reg}
        onSent={(next) => {
          update(next);
          setNotReceivedOpen(false);
        }}
      />
    </div>
  );
}

type BankOption = { bin: string; name: string };

/** Danh sách ngân hàng dùng chung cho mọi thẻ vé (chỉ tải 1 lần, tải lại khi lỗi). */
let banksCache: Promise<BankOption[]> | null = null;
function loadPayoutBanks(): Promise<BankOption[]> {
  if (!banksCache) {
    banksCache = getPayoutBanks().catch((e) => {
      banksCache = null;
      throw e;
    });
  }
  return banksCache;
}

const normalizeBankName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * STK nhận thưởng — giống ví BTC: chọn ngân hàng từ /finance/organizer/banks, nhập số tài khoản,
 * hệ thống tự tra cứu (1 giây sau khi ngừng gõ) và điền tên chủ tài khoản. Chỉ gửi khi đã xác minh.
 */
function BankAccountDialog({
  open,
  onOpenChange,
  regId,
  prize,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  regId: string;
  prize: RegistrationPrizeDto;
  onSaved: (next: RegistrationPrizeDto) => void;
}) {
  const [banks, setBanks] = useState<BankOption[]>([]);
  const [banksLoading, setBanksLoading] = useState(false);
  const [bin, setBin] = useState("");
  const [bankName, setBankName] = useState(prize.bankName ?? "");
  const [accountNumber, setAccountNumber] = useState(prize.bankAccountNumber ?? "");
  const [accountHolder, setAccountHolder] = useState(prize.bankAccountHolder ?? "");
  /** STK đã gửi trước đó coi như đã xác minh cho tới khi người dùng đổi ngân hàng / số tài khoản. */
  const [verified, setVerified] = useState(Boolean(prize.bankAccountHolder));
  const [checking, setChecking] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchBanks = useCallback(async () => {
    setBanksLoading(true);
    setLookupError(null);
    try {
      setBanks(await loadPayoutBanks());
    } catch (e) {
      setLookupError(getApiErrorMessage(e, "Không tải được danh sách ngân hàng."));
    } finally {
      setBanksLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open && !banks.length) void fetchBanks();
  }, [open, banks.length, fetchBanks]);

  // STK cũ chỉ lưu tên ngân hàng → tìm lại BIN theo tên để select hiển thị đúng.
  useEffect(() => {
    if (bin || !bankName || !banks.length) return;
    const key = normalizeBankName(bankName);
    const match = banks.find((b) => normalizeBankName(b.name) === key);
    if (match) setBin(match.bin);
  }, [banks, bin, bankName]);

  // Tra cứu tài khoản: huỷ request cũ khi có request mới, nhớ cặp bin|số đã tra để không tra lại.
  const lookupAbortRef = useRef<AbortController | null>(null);
  const lastLookupRef = useRef("");
  const checkBank = useCallback(async (b: string, number: string) => {
    lookupAbortRef.current?.abort();
    const controller = new AbortController();
    lookupAbortRef.current = controller;
    lastLookupRef.current = `${b}|${number}`;
    setChecking(true);
    setLookupError(null);
    try {
      const result = await verifyPayoutBank(b, number, controller.signal);
      if (controller.signal.aborted) return;
      setAccountHolder(result.accountHolderName ?? "");
      if (result.bankName) setBankName(result.bankName);
      setVerified(Boolean(result.accountHolderName?.trim()));
    } catch (e) {
      if (controller.signal.aborted) return;
      setLookupError(getApiErrorMessage(e, "Chưa kiểm tra được tài khoản."));
    } finally {
      if (lookupAbortRef.current === controller) {
        lookupAbortRef.current = null;
        setChecking(false);
      }
    }
  }, []);

  // Tự tra cứu 1 giây sau khi người dùng ngừng gõ số tài khoản / đổi ngân hàng.
  useEffect(() => {
    lookupAbortRef.current?.abort();
    lookupAbortRef.current = null;
    setChecking(false);
    const number = accountNumber.trim();
    if (!open || !bin || !/^[0-9]{6,19}$/.test(number) || verified) return;
    if (lastLookupRef.current === `${bin}|${number}`) return;
    const timer = setTimeout(() => void checkBank(bin, number), 1000);
    return () => clearTimeout(timer);
  }, [open, bin, accountNumber, verified, checkBank]);
  useEffect(() => () => lookupAbortRef.current?.abort(), []);

  const resetLookup = () => {
    setAccountHolder("");
    setVerified(false);
    setLookupError(null);
    setError(null);
  };

  const numberValid = /^[0-9]{6,19}$/.test(accountNumber.trim());
  const canSubmit = verified && Boolean(bankName.trim()) && numberValid && Boolean(accountHolder.trim());

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit || saving || checking) return;
    setSaving(true);
    setError(null);
    try {
      const next = await submitPrizeBankAccount(regId, {
        bankName: bankName.trim(),
        accountNumber: accountNumber.trim(),
        accountHolder: accountHolder.trim(),
      });
      toastSuccess("Đã gửi số tài khoản cho BTC.");
      onSaved(next);
    } catch (err) {
      setError(getApiErrorMessage(err, "Không lưu được số tài khoản. Vui lòng thử lại."));
    } finally {
      setSaving(false);
    }
  };

  const status = checking
    ? "Đang kiểm tra tài khoản…"
    : verified
      ? "Đã xác minh. Kiểm tra lại tên chủ tài khoản trước khi gửi."
      : "Chọn ngân hàng và nhập số tài khoản, hệ thống sẽ tự điền tên chủ tài khoản.";

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (saving) return;
        if (v) {
          lookupAbortRef.current?.abort();
          lastLookupRef.current = "";
          setBin("");
          setBankName(prize.bankName ?? "");
          setAccountNumber(prize.bankAccountNumber ?? "");
          setAccountHolder(prize.bankAccountHolder ?? "");
          setVerified(Boolean(prize.bankAccountHolder));
          setLookupError(null);
          setError(null);
        }
        onOpenChange(v);
      }}
    >
      <DialogContent>
        <form onSubmit={(e) => void submit(e)} noValidate className="space-y-4">
          <DialogHeader>
            <DialogTitle>Tài khoản nhận tiền thưởng</DialogTitle>
            <DialogDescription>
              BTC chuyển {formatPrizeAmount(prize.amount ?? 0)} vào tài khoản này. Bạn sửa được cho tới khi BTC xác nhận
              đã chuyển. Thông tin chỉ BTC của giải xem được.
            </DialogDescription>
          </DialogHeader>
          {error ? (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="prize-bank-select">Ngân hàng</Label>
            <select
              id="prize-bank-select"
              value={bin}
              disabled={banksLoading || saving || !banks.length}
              onChange={(e) => {
                const next = banks.find((b) => b.bin === e.target.value);
                setBin(next?.bin ?? "");
                setBankName(next?.name ?? "");
                resetLookup();
              }}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus:border-amber-500"
            >
              <option value="">
                {banksLoading ? "Đang tải ngân hàng…" : bankName && !bin ? `${bankName} (chọn lại)` : "— Chọn ngân hàng —"}
              </option>
              {banks.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prize-account-number">Số tài khoản</Label>
            <Input
              id="prize-account-number"
              value={accountNumber}
              maxLength={19}
              inputMode="numeric"
              autoComplete="off"
              disabled={saving}
              onChange={(e) => {
                setAccountNumber(e.target.value.replace(/\D/g, ""));
                resetLookup();
              }}
              aria-invalid={accountNumber && !numberValid ? true : undefined}
              className={cn(fieldClass, "tabular-nums")}
            />
            {accountNumber && !numberValid ? (
              <p className="text-xs text-red-700">Số tài khoản gồm 6 đến 19 chữ số.</p>
            ) : null}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prize-account-holder">Chủ tài khoản</Label>
            <Input
              id="prize-account-holder"
              value={accountHolder}
              readOnly
              placeholder="Tự điền sau khi kiểm tra tài khoản"
              className={cn(fieldClass, "bg-muted/40")}
            />
          </div>
          <div className="space-y-1">
            {lookupError ? (
              <p role="alert" className="text-sm text-red-700">
                {lookupError}{" "}
                {!banks.length ? (
                  <button type="button" onClick={() => void fetchBanks()} className="underline">
                    Tải lại danh sách
                  </button>
                ) : bin && numberValid ? (
                  <button type="button" onClick={() => void checkBank(bin, accountNumber.trim())} className="underline">
                    Thử lại
                  </button>
                ) : null}
              </p>
            ) : null}
            <p role="status" className={cn("text-xs", verified ? "text-emerald-700" : "text-muted-foreground")}>
              {checking ? <Loader2 className="mr-1 inline h-3.5 w-3.5 animate-spin" aria-hidden /> : null}
              {status}
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)} disabled={saving}>
              Huỷ
            </Button>
            <Button
              type="submit"
              className="min-h-11 bg-amber-600 text-white hover:bg-amber-700"
              disabled={saving || checking || !canSubmit}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {saving ? "Đang lưu…" : "Gửi cho BTC"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function NotReceivedDialog({
  open,
  onOpenChange,
  reg,
  onSent,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  reg: RegistrationDto;
  onSent: (next: RegistrationPrizeDto) => void;
}) {
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      const next = await reportPrizeNotReceived(reg.id, {
        note: note.trim() || undefined,
        evidenceLinks: [`${window.location.origin}/results/${reg.eventId}`],
      });
      setNote("");
      toastSuccess("Đã gửi báo cáo tới Manager và BTC. Bạn có thể theo dõi tại mục Khiếu nại.");
      onSent(next);
    } catch (e) {
      toastError(getApiErrorMessage(e, "Không gửi được. Vui lòng thử lại."));
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !sending && onOpenChange(v)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Báo chưa nhận được tiền thưởng</DialogTitle>
          <DialogDescription>
            Báo cáo «Người chạy chưa nhận thưởng» được gửi tới Manager RaceDay và BTC của giải. Trong lúc chờ, bạn vẫn sửa
            được số tài khoản nếu nhập sai.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor={`prize-nr-note-${reg.id}`}>Ghi chú (không bắt buộc)</Label>
          <Textarea
            id={`prize-nr-note-${reg.id}`}
            value={note}
            onChange={(e) => setNote(e.target.value.slice(0, 500))}
            rows={3}
            placeholder="VD: Đã kiểm tra sao kê ngày 10/12 nhưng chưa thấy tiền"
            disabled={sending}
          />
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onOpenChange(false)} disabled={sending}>
            Huỷ
          </Button>
          <Button
            type="button"
            onClick={() => void send()}
            disabled={sending}
            className="min-h-11 bg-red-600 text-white hover:bg-red-700"
          >
            {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
            {sending ? "Đang gửi…" : "Gửi báo cáo"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
