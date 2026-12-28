"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { AlertCircle, CheckCircle2, Clock, Loader2, Ticket, Users } from "lucide-react";
import { getRegistrationGroup } from "@/api/registration-groups";
import { syncPayment } from "@/api/payments";
import type { RegistrationDto } from "@/dto/event.dto";
import type { RegistrationGroupDto } from "@/dto/registration-group.dto";
import { formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL } from "@/lib/page-shell";
import { buildCheckInQrValue } from "@/lib/registration-qr";
import { clearGroupDraft, distanceBadgeLabel } from "@/lib/registration-group";
import { maskIdNumber } from "@/lib/registration-form";
import ActivateTicketCard from "@/components/runner/ActivateTicketCard";
import PaymentSuccessLoading from "@/components/payment/PaymentSuccessLoading";
import { DistanceBadge } from "@/components/registration-group/RunnerInfoForm";

const POLL_MS = 1500;
const POLL_CAP_MS = 30000;

function settled(g: RegistrationGroupDto) {
  return (
    g.status !== "pending_payment" &&
    g.members.every((m) => m.status !== "pending_payment")
  );
}

function MemberTicket({
  m,
  onActivated,
}: {
  m: RegistrationDto;
  onActivated: (reg: RegistrationDto) => void;
}) {
  const qrValue = buildCheckInQrValue(m);
  const confirmed = m.status === "confirmed" || m.status === "finished";
  return (
    <article className="flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {m.isProxy ? "Đăng ký hộ" : "Vé của bạn"}
          </p>
          <h2 className="break-words text-lg font-extrabold text-foreground">{m.fullName}</h2>
        </div>
        <div className="shrink-0">
          <DistanceBadge label={distanceBadgeLabel(m.distanceKm, m.distanceName)} />
        </div>
      </div>
      <p className="break-all text-xs text-muted-foreground">
        CCCD {maskIdNumber(m.idNumber || "")} · {m.email}
      </p>

      {m.requiresTicketClaim && (confirmed || m.status === "pending_approval") ? (
        <p className="mt-4 rounded-xl bg-muted p-3 text-sm">
          {m.bibNumber ? <strong className="mr-1 text-orange-700">BIB {m.bibNumber}.</strong> : null}
          {m.claimedAtUtc ? "Đã nhận vé vào tài khoản cá nhân. VĐV tự check-in bằng tài khoản đó." : "Chờ VĐV nhận vé qua email."}
          {m.status === "pending_approval" && " Hồ sơ đang chờ BTC duyệt."}
        </p>
      ) : confirmed ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {qrValue ? (
            <div className="rounded-xl border border-border bg-white p-2">
              <QRCodeSVG
                value={qrValue}
                size={104}
                level="M"
                role="img"
                aria-label={`Mã QR check-in của ${m.fullName}`}
              />
            </div>
          ) : m.canActivateTicket ? (
            <ActivateTicketCard reg={m} onActivated={onActivated} />
          ) : null}
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Số BIB
            </p>
            <p className="text-3xl font-black tracking-tight tabular-nums text-orange-600">
              {m.bibNumber || "—"}
            </p>
            <p className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Đã xác nhận
            </p>
          </div>
        </div>
      ) : m.status === "pending_approval" ? (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
          <Clock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Chờ BTC duyệt hồ sơ sức khỏe. Sau khi duyệt sẽ có BIB và nút «Tôi muốn check-in» để hiện mã QR.</span>
        </div>
      ) : (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {m.status === "pending_payment"
              ? "Đang xác nhận thanh toán…"
              : m.status === "rejected"
                ? `BTC từ chối${m.rejectionReason ? `: ${m.rejectionReason}` : ""}`
                : "Đã hủy"}
          </span>
        </div>
      )}
      <Link
        href={m.requiresTicketClaim ? "/my-registrations/groups" : `/my-registrations/${m.id}`}
        className={`mt-4 inline-flex min-h-8 items-center gap-1 self-start rounded text-xs font-semibold text-orange-600 hover:underline outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50`}
      >
        <Ticket className="h-3.5 w-3.5" /> Chi tiết vé
      </Link>
    </article>
  );
}

function GroupConfirmationContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const eventId = String(params.id);
  const groupId = searchParams.get("groupId") || "";
  const paymentIdParam = searchParams.get("paymentId");

  const [group, setGroup] = useState<RegistrationGroupDto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!groupId) return;
    startedAt.current = Date.now();
    let stop = false;
    let paymentId = paymentIdParam;
    if (!paymentId) {
      try {
        paymentId = sessionStorage.getItem(`group_payment_${groupId}`);
      } catch {
        /* ignore */
      }
    }

    const tick = async () => {
      try {
        if (paymentId) await syncPayment(paymentId).catch(() => undefined);
        const g = await getRegistrationGroup(groupId);
        if (stop) return;
        setGroup(g);
        if (settled(g)) {
          clearGroupDraft(eventId);
          return;
        }
        if (Date.now() - startedAt.current > POLL_CAP_MS) {
          setTimedOut(true);
          return;
        }
        window.setTimeout(tick, POLL_MS);
      } catch (e) {
        if (!stop) setError(getApiErrorMessage(e, "Không tải được đơn nhóm."));
      }
    };
    void tick();
    return () => {
      stop = true;
    };
  }, [groupId, paymentIdParam, eventId]);

  if (error || !groupId) {
    return (
      <div className={`${PAGE_SHELL} py-16 text-center space-y-3`}>
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <p className="text-sm text-muted-foreground">{error || "Thiếu mã nhóm."}</p>
        <div className="flex flex-wrap justify-center gap-4 text-sm font-semibold">
          <Link href="/registered-events" className="text-orange-600 hover:underline">
            Vé của tôi
          </Link>
          <Link href={`/events/${eventId}`} className="text-muted-foreground hover:text-foreground">
            Về trang giải
          </Link>
        </div>
      </div>
    );
  }

  if (!group || (!settled(group) && !timedOut)) {
    return <PaymentSuccessLoading description="Đang xác nhận đơn nhóm và cấp số BIB cho từng người…" />;
  }

  const confirmedCount = group.members.filter(
    (m) => m.status === "confirmed" || m.status === "finished"
  ).length;
  const waiting = group.members.filter((m) => m.status === "pending_approval").length;
  const paid = group.status === "paid";
  const partialRefund = group.status === "partially_refunded";

  return (
    <div className={`${PAGE_SHELL} py-8`}>
      {/* Chưa «paid» (đang xử lý / hết thời gian chờ) thì không dùng màu thành công. */}
      <div
        className={`mb-6 rounded-2xl border p-5 ${
          paid ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"
        }`}
      >
        <div className="flex items-start gap-3">
          {paid ? (
            <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-600" />
          ) : (
            <Clock className="h-7 w-7 shrink-0 text-amber-600" />
          )}
          <div className="min-w-0">
            <h1
              className={`text-xl font-extrabold sm:text-2xl ${paid ? "text-emerald-900" : "text-amber-900"}`}
            >
              {paid ? "Đăng ký nhóm thành công!" : "Đơn nhóm đang xử lý"}
            </h1>
            <p className={`mt-1 text-sm ${paid ? "text-emerald-800" : "text-amber-800"}`}>
              {group.eventName} · <Users className="inline h-3.5 w-3.5" /> {group.members.length}{" "}
              người · {formatPrice(group.totalAmount)}
            </p>
            <p className={`mt-1 text-sm ${paid ? "text-emerald-800" : "text-amber-800"}`}>
              {confirmedCount} vé đã có BIB
              {waiting > 0 ? `, ${waiting} người chờ BTC duyệt sức khỏe` : ""}. Vé được gửi về email
              của từng người và nằm trong «Vé của tôi».
            </p>
            {partialRefund ? (
              <p className="mt-1 text-sm font-semibold text-amber-900">
                Có người trong nhóm không giữ được chỗ vì thanh toán sau khi hết thời gian giữ chỗ. Phần
                tiền của người đó sẽ được hoàn sau khi quản trị viên duyệt.
              </p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {group.members.map((m) => (
          <MemberTicket
            key={m.id}
            m={m}
            onActivated={(next) =>
              setGroup((g) => g && { ...g, members: g.members.map((x) => (x.id === next.id ? { ...x, ...next } : x)) })
            }
          />
        ))}
      </div>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link
          href="/registered-events"
          className={`inline-flex min-h-11 items-center rounded-full bg-orange-500 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2`}
        >
          Vé của tôi
        </Link>
        <Link
          href={`/events/${eventId}`}
          className={`inline-flex min-h-11 items-center rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold transition hover:border-orange-400 hover:text-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50`}
        >
          Về trang giải
        </Link>
      </div>
    </div>
  );
}

export default function GroupConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
          <span className="sr-only">Đang tải…</span>
        </div>
      }
    >
      <GroupConfirmationContent />
    </Suspense>
  );
}
