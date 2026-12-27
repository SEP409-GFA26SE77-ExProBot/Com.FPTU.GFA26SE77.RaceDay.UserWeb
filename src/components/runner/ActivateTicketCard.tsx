"use client";

import { useState } from "react";
import { Loader2, QrCode } from "lucide-react";
import { activateTicket } from "@/api/events";
import type { RegistrationDto } from "@/dto/event.dto";
import { getApiErrorMessage } from "@/lib/error";
import { toastError, toastSuccess } from "@/lib/toast";
import { Button } from "@/components/ui/button";

/** Vé đã duyệt nhưng chưa có QR: VĐV bấm «Kích hoạt vé» thì server mới sinh mã QR check-in. */
export default function ActivateTicketCard({
  reg,
  onActivated,
}: {
  reg: Pick<RegistrationDto, "id" | "fullName">;
  onActivated: (reg: RegistrationDto) => void;
}) {
  const [busy, setBusy] = useState(false);

  const activate = async () => {
    setBusy(true);
    try {
      onActivated(await activateTicket(reg.id));
      toastSuccess("Đã kích hoạt vé. Mã QR check-in đã sẵn sàng.");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Không kích hoạt được vé. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex w-full flex-col items-center gap-3 rounded-2xl border border-orange-200 bg-orange-50 p-5 text-center">
      <QrCode className="h-8 w-8 text-orange-600" aria-hidden />
      <div className="space-y-1">
        <p className="text-sm font-bold text-orange-950">Vé chưa kích hoạt</p>
        <p className="mx-auto max-w-sm text-sm text-orange-900">
          Kích hoạt vé để tạo mã QR check-in. Nhân viên chỉ quét được vé sau khi bạn kích hoạt.
        </p>
      </div>
      <Button
        type="button"
        onClick={() => void activate()}
        disabled={busy}
        aria-label={`Kích hoạt vé của ${reg.fullName}`}
        className="min-h-11 rounded-xl bg-orange-600 px-6 font-bold text-white hover:bg-orange-700"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        {busy ? "Đang kích hoạt…" : "Kích hoạt vé"}
      </Button>
    </div>
  );
}
