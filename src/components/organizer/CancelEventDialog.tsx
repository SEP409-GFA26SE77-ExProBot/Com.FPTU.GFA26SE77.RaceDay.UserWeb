"use client";

import { useState } from "react";
import { AlertTriangle, Ban, Loader2 } from "lucide-react";
import { cancelRaceEvent } from "@/api/cancel-event";
import { formatPrice } from "@/lib/format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toastError, toastSuccess } from "@/lib/toast";

/**
 * Hộp xác nhận Huỷ giải (BTC): POST /event/organizer/{eventId}/cancel, có hiệu lực ngay.
 * Vé đã thanh toán được hoàn 100% tiền vé qua Manager (phí gói giải không hoàn); chặn khi đã mở check-in.
 */
export default function CancelEventDialog({
  open,
  onOpenChange,
  eventId,
  eventName,
  onCancelled,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: string;
  eventName?: string;
  onCancelled?: () => void;
}) {
  const [reason, setReason] = useState("");
  const [confirmName, setConfirmName] = useState("");
  const [busy, setBusy] = useState(false);

  const nameOk =
    !eventName || confirmName.trim().toLowerCase() === eventName.trim().toLowerCase();
  const canSubmit = reason.trim().length >= 10 && nameOk;

  const close = (next: boolean) => {
    if (busy) return;
    if (!next) {
      setReason("");
      setConfirmName("");
    }
    onOpenChange(next);
  };

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    try {
      const res = await cancelRaceEvent(eventId, reason.trim());
      toastSuccess(
        `Đã huỷ giải. ${res.refundCount} vé chuyển sang Manager hoàn tiền (${formatPrice(res.refundTotal)}), đã gửi email cho ${res.notifiedCount} VĐV.`
      );
      setBusy(false);
      close(false);
      onCancelled?.();
    } catch (e) {
      toastError(e, "Huỷ giải thất bại.");
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-red-600">
            <Ban className="h-4 w-4" /> Huỷ giải
          </DialogTitle>
          <DialogDescription>
            Thao tác này không hoàn tác được.
          </DialogDescription>
        </DialogHeader>

        <div className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/5 p-3 text-xs text-red-700">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <ul className="list-disc space-y-1 pl-4">
            <li>Giải chuyển sang <strong>Đã huỷ</strong> ngay, không cần admin duyệt. Đăng ký đóng ngay.</li>
            <li>Đơn chờ thanh toán bị huỷ. VĐV đã thanh toán được hoàn 100% tiền vé; phí gói giải không được hoàn.</li>
            <li>Mỗi VĐV nhận email kèm link vé để nhập số tài khoản. Manager RaceDay duyệt và chuyển khoản hoàn tiền.</li>
            <li>Không huỷ được khi đã tới giờ mở check-in.</li>
          </ul>
        </div>

        <div className="grid gap-2">
          <Label htmlFor="cancel-event-reason" className="text-xs font-semibold">
            Lý do huỷ (gửi kèm thông báo cho VĐV)
          </Label>
          <Textarea
            id="cancel-event-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="VD: Không được cấp phép tổ chức do thời tiết xấu…"
            rows={3}
          />
        </div>

        {eventName ? (
          <div className="grid gap-2">
            <Label
              htmlFor="cancel-event-confirm-name"
              className="block text-xs font-semibold leading-snug"
            >
              Nhập tên giải <strong className="break-words">{eventName}</strong> để xác nhận
            </Label>
            <Input
              id="cancel-event-confirm-name"
              value={confirmName}
              onChange={(e) => setConfirmName(e.target.value)}
              autoComplete="off"
            />
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => close(false)} disabled={busy}>
            Quay lại
          </Button>
          <Button variant="destructive" disabled={!canSubmit || busy} onClick={() => void submit()}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Xác nhận huỷ giải
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
