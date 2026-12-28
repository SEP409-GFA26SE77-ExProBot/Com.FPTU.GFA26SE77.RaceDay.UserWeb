"use client";

import Link from "next/link";
import { Camera, Clock, CreditCard, ExternalLink, QrCode, XCircle } from "lucide-react";
import type { RaceEventDto, RegistrationDto } from "@/dto/event.dto";
import { formatDateTime, getRegistrationStatusColor, getRegistrationStatusLabel } from "@/lib/format";
import { mediaDisplayUrl } from "@/lib/media-url";
import { isResultPublished } from "@/lib/race-progress";
import { isHoldExpired } from "@/lib/ticket-groups";

/** Các phần dùng chung của thẻ vé lẻ và thẻ nhóm trên trang «Vé của tôi». */

export const TICKET_CARD =
  "rounded-2xl border border-border bg-card overflow-hidden shadow-sm hover:border-orange-500/30 transition-colors [&_a]:min-h-11 [&_button]:min-h-11 [&_a]:rounded-xl [&_button]:rounded-xl";

const ACTION = "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold";

export function TicketBanner({ event }: { event?: RaceEventDto }) {
  return (
    <div className="relative sm:w-40 h-28 sm:min-h-[8.5rem] sm:h-auto shrink-0 bg-muted">
      {event?.bannerImage ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={mediaDisplayUrl(event.bannerImage)}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <div
          className="absolute inset-0"
          style={{ background: "linear-gradient(135deg, #f97316 0%, #ea580c 40%, #dc2626 100%)" }}
        />
      )}
    </div>
  );
}

export function ticketStatusLabel(reg: RegistrationDto): string {
  return reg.raceStatus === "dns" ? "DNS" : getRegistrationStatusLabel(reg.status, reg.raceStatus);
}

export function ticketStatusColor(reg: RegistrationDto): string {
  return reg.raceStatus === "dns"
    ? "border-red-300 bg-red-50 text-red-700"
    : getRegistrationStatusColor(reg.status, reg.raceStatus);
}

export function TicketStatusBadge({ reg, withBib = true }: { reg: RegistrationDto; withBib?: boolean }) {
  const label = ticketStatusLabel(reg);
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold ${ticketStatusColor(reg)}`}
    >
      {withBib && reg.bibNumber ? `BIB ${reg.bibNumber} · ${label}` : label}
    </span>
  );
}

/** Giữ chỗ + thanh toán của vé chờ thanh toán. Vé nhóm trỏ tới thanh toán chung của cả nhóm. */
export function TicketPaymentAction({ reg }: { reg: RegistrationDto }) {
  const expired = isHoldExpired(reg);
  const href = expired
    ? `/events/${reg.eventId}`
    : reg.groupId
      ? `/events/${reg.eventId}/group-payment?groupId=${reg.groupId}`
      : `/events/${reg.eventId}/payment?regId=${reg.id}`;
  return (
    <>
      {expired ? (
        <p className="w-full text-xs text-amber-800">Hết giữ chỗ — đăng ký lại để giữ slot mới.</p>
      ) : reg.slotHeldUntilUtc ? (
        <p className="w-full text-xs text-muted-foreground">Giữ chỗ đến {formatDateTime(reg.slotHeldUntilUtc)}</p>
      ) : null}
      <Link
        href={href}
        className="inline-flex items-center gap-1.5 rounded-full bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white"
      >
        {expired ? null : <CreditCard className="h-3.5 w-3.5" aria-hidden />}
        {expired ? "Đăng ký lại" : reg.groupId ? "Thanh toán nhóm" : "Thanh toán"}
      </Link>
    </>
  );
}

/** Liên kết theo trạng thái của một vé. `named`: thêm tên VĐV cho trình đọc màn hình khi nhiều vé nằm cạnh nhau. */
export function TicketLinks({ reg, named = false }: { reg: RegistrationDto; named?: boolean }) {
  const suffix = named ? <span className="sr-only"> của {reg.fullName}</span> : null;
  return (
    <>
      {reg.status === "pending_approval" && (
        <Link
          href={`/events/${reg.eventId}/pending?regId=${reg.id}`}
          className={`${ACTION} border-amber-200 bg-amber-50 text-amber-900`}
        >
          <Clock className="h-3.5 w-3.5" aria-hidden />
          <span>Xem chờ duyệt{suffix}</span>
        </Link>
      )}
      {reg.status === "rejected" && (
        <Link href={`/my-registrations/${reg.id}`} className={`${ACTION} border-red-200 bg-red-50 text-red-800`}>
          <XCircle className="h-3.5 w-3.5" aria-hidden />
          <span>Chi tiết từ chối{suffix}</span>
        </Link>
      )}
      {reg.status === "confirmed" && (
        <Link href={`/my-registrations/${reg.id}`} className={`${ACTION} hover:bg-muted`}>
          <QrCode className="h-3.5 w-3.5" aria-hidden />
          <span>{reg.canActivateTicket ? "Tôi muốn check-in" : reg.qrPayload ? "Xem vé & QR" : "Xem vé"}{suffix}</span>
        </Link>
      )}
      {reg.bibNumber && isResultPublished(reg) && (
        <Link
          href={`/photos?eventId=${reg.eventId}&bib=${encodeURIComponent(reg.bibNumber)}`}
          className={`${ACTION} hover:bg-muted`}
        >
          <Camera className="h-3.5 w-3.5" aria-hidden />
          <span>Tìm ảnh{suffix}</span>
        </Link>
      )}
    </>
  );
}

export function PaymentHistoryLink() {
  return (
    <Link href="/payments" className={`${ACTION} hover:bg-muted`}>
      Lịch sử TT
    </Link>
  );
}

export function EventDetailLink({ eventId }: { eventId: string }) {
  return (
    <Link href={`/events/${eventId}`} className={`${ACTION} hover:bg-muted`}>
      <ExternalLink className="h-3.5 w-3.5" aria-hidden />
      Chi tiết giải
    </Link>
  );
}
