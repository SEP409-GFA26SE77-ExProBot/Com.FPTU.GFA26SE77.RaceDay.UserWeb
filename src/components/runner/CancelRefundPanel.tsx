"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Ban, Landmark, Loader2 } from "lucide-react";
import type { RegistrationDto } from "@/dto/event.dto";
import type { BankAccountDto, RefundRequestDto } from "@/dto/finance.dto";
import { listMyRefundRequests, saveRefundBankAccount } from "@/api/finance";
import RefundBankAccountFields, { emptyRefundBank, isRefundBankReady } from "@/components/runner/RefundBankAccountFields";
import { getApiErrorMessage } from "@/lib/error";
import { formatPrice, getRefundStatusLabel } from "@/lib/format";
import { toastSuccess } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Vé của giải bị BTC huỷ: «Giải đã bị huỷ» + lý do, và yêu cầu hoàn 100% tiền vé do Finance tạo.
 * Dòng tiền do Manager nắm: VĐV nhập STK ở đây, Manager duyệt và chuyển khoản (VietQR), trạng thái cập nhật lại.
 */
export default function CancelRefundPanel({ reg }: { reg: RegistrationDto }) {
  const [refund, setRefund] = useState<RefundRequestDto | null | undefined>(undefined);
  const [open, setOpen] = useState(false);
  const [bank, setBank] = useState<BankAccountDto>(emptyRefundBank);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const list = await listMyRefundRequests();
      setRefund((Array.isArray(list) ? list : []).find((r) => r.registrationId === reg.id) ?? null);
    } catch {
      setRefund(null);
    }
  }, [reg.id]);

  useEffect(() => {
    if (reg.eventCancelled) void load();
  }, [reg.eventCancelled, load]);

  if (!reg.eventCancelled) return null;

  const hasBank = Boolean(refund?.bankAccount?.accountNumber);
  const canEditBank = refund?.status === "requested";

  const save = async () => {
    if (!refund || !isRefundBankReady(bank)) return;
    setSaving(true);
    setError(null);
    try {
      setRefund(await saveRefundBankAccount(refund.id, bank));
      toastSuccess("Đã lưu tài khoản nhận hoàn tiền.");
      setOpen(false);
    } catch (e) {
      setError(getApiErrorMessage(e, "Không lưu được tài khoản nhận hoàn."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-start gap-2.5 rounded-xl border border-red-300 bg-red-50 px-3 py-3 text-sm text-red-800">
        <Ban className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        <div className="min-w-0 space-y-0.5">
          <p className="font-bold">Giải đã bị BTC huỷ · vé đã huỷ</p>
          {reg.eventCancellationReason ? (
            <p className="text-xs leading-relaxed">Lý do: {reg.eventCancellationReason}</p>
          ) : null}
        </div>
      </div>

      {refund === undefined ? (
        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Đang tải yêu cầu hoàn tiền…
        </p>
      ) : refund ? (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-3 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <Landmark className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1 space-y-1">
              <p className="font-bold">
                Hoàn 100% tiền vé · <span className="tabular-nums">{formatPrice(Number(refund.amount || 0))}</span>
                <span className="ml-2 rounded-full border border-amber-300 bg-white px-2 py-0.5 text-[11px] font-bold">
                  {getRefundStatusLabel(refund.status)}
                </span>
              </p>
              <p className="text-xs leading-relaxed">
                {refund.status === "refunded"
                  ? "RaceDay đã chuyển khoản hoàn tiền cho bạn."
                  : hasBank
                    ? `Tài khoản nhận: ${refund.bankAccount?.bankName} · ${refund.bankAccount?.accountNumber} · ${refund.bankAccount?.accountHolderName}. RaceDay sẽ duyệt và chuyển khoản.`
                    : "Nhập số tài khoản ngân hàng để RaceDay duyệt và chuyển khoản hoàn tiền cho bạn."}
              </p>
              {refund.receiptUrl ? (
                <a href={refund.receiptUrl} target="_blank" rel="noreferrer" className="text-xs font-bold underline">
                  Xem biên nhận chuyển khoản
                </a>
              ) : null}
              {canEditBank ? (
                <button
                  type="button"
                  onClick={() => {
                    setBank(emptyRefundBank);
                    setError(null);
                    setOpen(true);
                  }}
                  className={
                    hasBank
                      ? "mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-amber-400 bg-white/70 px-3 text-xs font-bold hover:bg-white"
                      : "mt-1 inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-bold text-white hover:bg-amber-700"
                  }
                >
                  <Landmark className="h-3.5 w-3.5" aria-hidden />
                  {hasBank ? "Sửa STK" : "Nhập TK nhận hoàn tiền"}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Chưa thấy yêu cầu hoàn tiền cho vé này (vé miễn phí hoặc hệ thống đang xử lý). Xem thêm ở{" "}
          <Link href="/payments" className="font-bold underline">
            Lịch sử thanh toán
          </Link>
          .
        </p>
      )}

      <Dialog open={open} onOpenChange={(v) => !saving && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tài khoản nhận hoàn tiền vé</DialogTitle>
            <DialogDescription>
              RaceDay hoàn {formatPrice(Number(refund?.amount || 0))} (100% tiền vé) vào tài khoản này sau khi duyệt. Bạn
              sửa được cho tới khi yêu cầu được duyệt.
            </DialogDescription>
          </DialogHeader>
          <RefundBankAccountFields value={bank} onChange={setBank} disabled={saving} idPrefix={`cancel-refund-${reg.id}`} />
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setOpen(false)} disabled={saving}>
              Huỷ
            </Button>
            <Button
              type="button"
              className="min-h-11 bg-amber-600 text-white hover:bg-amber-700"
              onClick={() => void save()}
              disabled={saving || !isRefundBankReady(bank)}
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              Lưu tài khoản
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
