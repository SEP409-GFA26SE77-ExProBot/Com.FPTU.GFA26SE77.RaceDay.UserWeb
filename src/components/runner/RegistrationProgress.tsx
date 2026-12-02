"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, PackageCheck, PackageX, Trophy } from "lucide-react";
import type { RegistrationDto } from "@/dto/event.dto";
import {
  PRIZE_NOT_RECEIVED_TITLE,
  buildRaceProgress,
  canShowKitNotReceived,
  canShowPrizeNotReceived,
} from "@/lib/race-progress";
import { reportKitNotReceived } from "@/api/events";
import { createEventReport, getMyEventReports } from "@/api/event-reports";
import { createComplaint } from "@/api/complaints";
import { getApiErrorMessage } from "@/lib/error";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

function clock(utc: string | null): string {
  if (!utc) return "";
  const d = new Date(utc);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", hour12: false });
}

const STOP_LABEL = { dns: "Không xuất phát", dnf: "Không hoàn thành", dq: "Truất quyền thi đấu" } as const;

/**
 * Tiến trình dạng chấm tròn trong thẻ «Đăng ký của tôi»: Xác nhận → Check-in → Running → Hoàn thành → Công bố,
 * kèm trạng thái nhận kit, nút «Chưa nhận kit» và «Chưa nhận thưởng?». DNS: thanh bị làm mờ.
 */
export default function RegistrationProgress({
  reg,
  onChanged,
}: {
  reg: RegistrationDto;
  onChanged: (patch: Partial<RegistrationDto>) => void;
}) {
  const progress = buildRaceProgress(reg);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const dns = progress.stopped === "dns";

  const showPrize = canShowPrizeNotReceived(reg);
  const [prizeOpen, setPrizeOpen] = useState(false);
  const [prizeNote, setPrizeNote] = useState("");
  const [prizeSending, setPrizeSending] = useState(false);
  const [prizeReported, setPrizeReported] = useState(false);
  /** Báo cáo Manager đã tạo ở lần gửi trước (lần gửi lại chỉ tạo phần khiếu nại BTC còn thiếu). */
  const [managerReportDone, setManagerReportDone] = useState(false);

  // Đã từng báo «chưa nhận thưởng» cho giải này thì ẩn nút.
  useEffect(() => {
    if (!showPrize) return;
    let cancelled = false;
    getMyEventReports(reg.eventId)
      .then((res) => {
        if (!cancelled && res.items.some((r) => r.title === PRIZE_NOT_RECEIVED_TITLE)) setPrizeReported(true);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [showPrize, reg.eventId]);

  const sendPrize = async () => {
    setPrizeSending(true);
    const evidence = [`${window.location.origin}/results/${reg.eventId}`];
    const content = [
      `VĐV ${reg.fullName}${reg.bibNumber ? ` (BIB ${reg.bibNumber})` : ""} đã hoàn thành cự ly ${reg.distanceName ?? ""} tại giải ${reg.eventName ?? ""} nhưng chưa nhận được thưởng.`,
      prizeNote.trim() ? `Ghi chú: ${prizeNote.trim()}` : "",
      `Mã đăng ký: ${reg.id}`,
    ]
      .filter(Boolean)
      .join("\n");
    try {
      if (!managerReportDone) {
        await createEventReport(reg.eventId, {
          category: "organization",
          title: PRIZE_NOT_RECEIVED_TITLE,
          content,
          evidenceLinks: evidence,
        });
        setManagerReportDone(true);
      }
      await createComplaint({
        eventId: reg.eventId,
        distanceId: reg.distanceId,
        title: PRIZE_NOT_RECEIVED_TITLE,
        content,
        evidenceLinks: evidence,
      });
      setPrizeReported(true);
      setPrizeOpen(false);
      setPrizeNote("");
      toastSuccess("Đã gửi báo cáo tới Manager và BTC. Bạn có thể theo dõi tại mục Khiếu nại.");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Không gửi được. Vui lòng thử lại."));
    } finally {
      setPrizeSending(false);
    }
  };

  const send = async () => {
    setSending(true);
    try {
      const res = await reportKitNotReceived(reg.id, note.trim() || undefined);
      onChanged({ kitNotReceivedReportedAtUtc: res.reportedAtUtc, canReportKitNotReceived: false });
      setOpen(false);
      setNote("");
      toastSuccess("Đã báo BTC. Nhân sự sẽ liên hệ bạn để xử lý.");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Không gửi được. Vui lòng thử lại."));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-2">
      <div className="relative">
        <ol
          aria-label="Tiến trình ngày đua"
          aria-hidden={dns || undefined}
          className={cn("grid grid-cols-5", dns && "pointer-events-none select-none opacity-60 blur-[2px]")}
        >
          {progress.steps.map((step, i) => {
            const isCurrent = i === progress.current && !progress.stopped;
            const stoppedHere = progress.stopped && i === progress.current;
            const last = i === progress.steps.length - 1;
            return (
              <li
                key={step.key}
                className="relative flex min-w-0 flex-col items-center text-center"
                aria-current={isCurrent ? "step" : undefined}
              >
                {!last ? (
                  <span
                    aria-hidden
                    className={cn("absolute left-1/2 top-[13px] h-0.5 w-full", step.done ? "bg-emerald-500" : "bg-muted")}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-xs font-bold",
                    step.done
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : stoppedHere
                        ? "border-red-500 bg-white text-red-700 ring-4 ring-red-100"
                        : isCurrent
                          ? "border-orange-400 bg-white text-orange-700 ring-4 ring-orange-100"
                          : "border-muted-foreground/30 bg-white text-muted-foreground"
                  )}
                >
                  {step.done ? <Check className="h-4 w-4" aria-hidden /> : i + 1}
                </span>
                <p
                  className={cn(
                    "mt-1 w-full truncate px-0.5 text-[11px] font-semibold",
                    step.done ? "text-emerald-700" : stoppedHere ? "text-red-700" : isCurrent ? "text-orange-700" : "text-muted-foreground"
                  )}
                >
                  {step.label}
                </p>
                {step.atUtc && step.done ? (
                  <p className="w-full truncate text-[10px] text-muted-foreground">{clock(step.atUtc)}</p>
                ) : null}
              </li>
            );
          })}
        </ol>
        {dns ? (
          <p className="absolute inset-0 flex items-center justify-center text-xs font-bold text-red-700">
            Không xuất phát (DNS)
          </p>
        ) : null}
      </div>

      {progress.stopped && !dns ? (
        <p className="text-xs font-semibold text-red-700">{progress.stopped.toUpperCase()} · {STOP_LABEL[progress.stopped]}</p>
      ) : null}

      {!progress.stopped && reg.status === "confirmed" ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {reg.kitCollectedAtUtc ? (
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
              <PackageCheck className="h-3.5 w-3.5" aria-hidden /> Đã nhận kit · {clock(reg.kitCollectedAtUtc)}
            </span>
          ) : reg.checkedInAtUtc ? (
            <span className="text-muted-foreground">Đã check-in · chờ nhận kit</span>
          ) : null}
          {reg.kitNotReceivedReportedAtUtc && (reg.raceStatus ?? "not_started") === "not_started" ? (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
              <PackageX className="h-3.5 w-3.5" aria-hidden /> Đã báo chưa nhận kit · BTC đang xử lý
            </span>
          ) : null}
          {canShowKitNotReceived(reg) ? (
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <PackageX className="h-3.5 w-3.5" aria-hidden />
              Chưa nhận kit
            </button>
          ) : null}
        </div>
      ) : null}

      {showPrize ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {prizeReported ? (
            <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
              <Trophy className="h-3.5 w-3.5" aria-hidden /> Đã báo chưa nhận thưởng · Manager và BTC đang xử lý
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setPrizeOpen(true)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <Trophy className="h-3.5 w-3.5" aria-hidden />
              Chưa nhận thưởng?
            </button>
          )}
        </div>
      ) : null}

      <Dialog open={prizeOpen} onOpenChange={(v) => !prizeSending && setPrizeOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo chưa nhận thưởng</DialogTitle>
            <DialogDescription>
              Báo cáo «{PRIZE_NOT_RECEIVED_TITLE}» sẽ được gửi tự động tới Manager RaceDay và BTC của giải. Bạn có thể
              theo dõi phản hồi của BTC tại mục Khiếu nại.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`prize-note-${reg.id}`}>Ghi chú (không bắt buộc)</Label>
            <Textarea
              id={`prize-note-${reg.id}`}
              value={prizeNote}
              onChange={(e) => setPrizeNote(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="VD: Chưa nhận huy chương / phần quà hạng"
              disabled={prizeSending}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setPrizeOpen(false)} disabled={prizeSending}>
              Huỷ
            </Button>
            <Button type="button" onClick={() => void sendPrize()} disabled={prizeSending} className="bg-amber-600 text-white hover:bg-amber-700">
              {prizeSending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {prizeSending ? "Đang gửi…" : "Gửi báo cáo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={(v) => !sending && setOpen(v)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Báo chưa nhận kit</DialogTitle>
            <DialogDescription>
              BTC ghi nhận bạn đã nhận kit lúc {clock(reg.kitCollectedAtUtc ?? null)}. Nếu bạn chưa nhận được, hãy báo để
              nhân sự kiểm tra. Bạn chỉ gửi được một lần, trước giờ xuất phát.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor={`kit-note-${reg.id}`}>Ghi chú (không bắt buộc)</Label>
            <Textarea
              id={`kit-note-${reg.id}`}
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 500))}
              rows={3}
              placeholder="VD: Chưa nhận áo / thiếu BIB / người khác nhận hộ nhầm"
              disabled={sending}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={sending}>
              Huỷ
            </Button>
            <Button type="button" onClick={() => void send()} disabled={sending} className="bg-amber-600 text-white hover:bg-amber-700">
              {sending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
              {sending ? "Đang gửi…" : "Gửi báo cáo"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
