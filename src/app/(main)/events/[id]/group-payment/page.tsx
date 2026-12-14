"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, CreditCard, Loader2, Lock } from "lucide-react";
import {
  createGroupCheckout,
  getPaymentStatus,
  mockCancel,
  mockPay,
  syncPayment,
} from "@/api/payments";
import { cancelRegistrationGroup, getRegistrationGroup } from "@/api/registration-groups";
import type { CheckoutResponseDto } from "@/dto/payment.dto";
import type { RegistrationGroupDto } from "@/dto/registration-group.dto";
import { formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import { clearGroupDraft, distanceBadgeLabel } from "@/lib/registration-group";
import { BASE_URL } from "@/config/global-config";
import { PayOsEmbedded } from "@/components/payment/PayOsEmbedded";
import { VietQrCheckout } from "@/components/payment/VietQrCheckout";
import PaymentSuccessLoading from "@/components/payment/PaymentSuccessLoading";
import { DistanceBadge } from "@/components/registration-group/RunnerInfoForm";

type State = "booting" | "checkout" | "success" | "error";

function toAbsoluteCheckoutUrl(url: string): string {
  if (/^https?:\/\//.test(url) || typeof window === "undefined") return url;
  const apiBase = (process.env.NEXT_PUBLIC_API_URL || BASE_URL).replace(/\/$/, "");
  if (apiBase && url.startsWith("/")) return `${apiBase}${url}`;
  return `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

const groupPaymentKey = (groupId: string) => `group_payment_${groupId}`;

function GroupPaymentContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const eventId = String(params.id);
  const groupId = searchParams.get("groupId") || "";
  const abandon = searchParams.get("abandon") === "1";

  const [group, setGroup] = useState<RegistrationGroupDto | null>(null);
  const [checkout, setCheckout] = useState<CheckoutResponseDto | null>(null);
  const [state, setState] = useState<State>("booting");
  const [error, setError] = useState<string | null>(null);
  const [returnUrl, setReturnUrl] = useState("");
  const [payOsMock, setPayOsMock] = useState(false);
  const [mockPaying, setMockPaying] = useState(false);
  const startedRef = useRef(false);
  const cancellingRef = useRef(false);

  const goConfirmation = useCallback(
    (paymentId?: string) => {
      const q = paymentId ? `&paymentId=${paymentId}` : "";
      router.push(`/events/${eventId}/group-confirmation?groupId=${groupId}${q}`);
    },
    [router, eventId, groupId]
  );

  /** Hủy thanh toán = hủy cả nhóm, nhả chỗ. */
  const cancelGroup = useCallback(async () => {
    if (cancellingRef.current) return;
    cancellingRef.current = true;
    try {
      if (checkout?.paymentId) await mockCancel(checkout.paymentId).catch(() => undefined);
      if (groupId) await cancelRegistrationGroup(groupId).catch(() => undefined);
    } finally {
      clearGroupDraft(eventId);
      router.push(`/events/${eventId}`);
    }
  }, [checkout?.paymentId, groupId, eventId, router]);

  useEffect(() => {
    if (abandon) void cancelGroup();
  }, [abandon, cancelGroup]);

  useEffect(() => {
    if (abandon || !groupId) return;
    let alive = true;
    (async () => {
      try {
        getPaymentStatus()
          .then((st) => alive && setPayOsMock(String(st.payOsMode || "").toLowerCase() === "mock"))
          .catch(() => undefined);

        const g = await getRegistrationGroup(groupId);
        if (!alive) return;
        setGroup(g);
        if (g.status === "paid" || g.status === "partially_refunded") {
          goConfirmation();
          return;
        }
        if (g.status !== "pending_payment") {
          setError("Đơn nhóm đã hủy hoặc hết thời gian giữ chỗ. Vui lòng đăng ký lại.");
          setState("error");
          return;
        }
        if (startedRef.current) return;
        startedRef.current = true;

        const origin = window.location.origin;
        const nextReturn = `${origin}/events/${eventId}/group-confirmation?groupId=${groupId}`;
        const res = await createGroupCheckout({
          groupId,
          returnUrl: nextReturn,
          cancelUrl: `${origin}/events/${eventId}/group-payment?groupId=${groupId}&abandon=1`,
        });
        if (!alive) return;
        if (!res.checkoutUrl && !res.qrCode)
          throw new Error("Không nhận được liên kết thanh toán từ PayOS.");
        try {
          sessionStorage.setItem(groupPaymentKey(groupId), res.paymentId);
        } catch {
          /* ignore */
        }
        setReturnUrl(nextReturn);
        setCheckout({
          ...res,
          checkoutUrl: res.checkoutUrl ? toAbsoluteCheckoutUrl(res.checkoutUrl) : "",
          amount: res.amount ?? g.totalAmount,
        });
        setState("checkout");
      } catch (e) {
        if (!alive) return;
        setError(getApiErrorMessage(e, "Không thể mở cổng thanh toán. Vui lòng thử lại."));
        setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [groupId, eventId, abandon, goConfirmation]);

  const paymentId = checkout?.paymentId || null;
  const nativeQr = Boolean(checkout?.qrCode);

  useEffect(() => {
    if (state !== "checkout" || !nativeQr || !paymentId) return;
    let stop = false;
    const tick = async () => {
      try {
        const p = await syncPayment(paymentId);
        if (!stop && String(p.status).toLowerCase() === "paid") {
          setState("success");
          setTimeout(() => goConfirmation(paymentId), 600);
        }
      } catch {
        /* lần sau */
      }
    };
    const id = window.setInterval(tick, 3500);
    void tick();
    return () => {
      stop = true;
      window.clearInterval(id);
    };
  }, [state, nativeQr, paymentId, goConfirmation]);

  const confirmMockPaid = async () => {
    if (!paymentId || mockPaying) return;
    setMockPaying(true);
    setError(null);
    try {
      await mockPay(paymentId);
      setState("success");
      setTimeout(() => goConfirmation(paymentId), 500);
    } catch (e) {
      setError(getApiErrorMessage(e, "Giả lập thanh toán thất bại."));
    } finally {
      setMockPaying(false);
    }
  };

  if (!groupId) {
    return (
      <div className={`${PAGE_SHELL_FORM} space-y-3 py-16 text-center`}>
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <p className="text-sm text-muted-foreground">Thiếu mã nhóm.</p>
        <Link
          href={`/events/${eventId}`}
          className="text-sm font-semibold text-orange-600 hover:underline"
        >
          Quay lại trang giải
        </Link>
      </div>
    );
  }

  if (state === "booting") {
    return (
      <div
        role="status"
        className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center"
      >
        <div className="relative mb-6">
          <div className="h-20 w-20 animate-spin motion-reduce:animate-[spin_3s_linear_infinite] rounded-full border-4 border-orange-500/20 border-t-orange-500" />
          <div className="absolute inset-0 flex items-center justify-center">
            <CreditCard className="h-7 w-7 text-orange-500" />
          </div>
        </div>
        <h2 className="mb-1 text-xl font-bold">Đang mở thanh toán nhóm…</h2>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5" /> Bảo mật PayOS SSL
        </div>
      </div>
    );
  }

  if (state === "success") {
    return <PaymentSuccessLoading description="Đang xác nhận đơn nhóm và cấp số BIB / mã QR cho từng người…" />;
  }

  if (state === "error" || !checkout) {
    return (
      <div className={`${PAGE_SHELL_FORM} space-y-4 py-16 text-center`}>
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="text-xl font-extrabold">Không mở được thanh toán</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">{error}</p>
        <Link
          href={`/events/${eventId}/register-group`}
          className={`inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2`}
        >
          <ArrowLeft className="h-4 w-4" /> Về form đăng ký nhóm
        </Link>
      </div>
    );
  }

  const amount = checkout.amount ?? group?.totalAmount ?? 0;

  return (
    <div className={`${PAGE_SHELL_FORM} py-6 sm:py-8`}>
      <div className="mb-5">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Thanh toán đơn nhóm</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          1 mã QR cho cả {group?.memberCount ?? group?.members.length} người. Giữ chỗ đến khi hết hạn
          thanh toán.
        </p>
      </div>
      {error ? (
        <div role="alert" className="mb-4 flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
          <p className="text-sm text-red-600">{error}</p>
        </div>
      ) : null}

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_300px]">
          <div className="min-w-0 border-b border-border lg:border-b-0 lg:border-r">
            {nativeQr ? (
              <VietQrCheckout
                qrCode={checkout.qrCode}
                accountNumber={checkout.accountNumber}
                accountName={checkout.accountName}
                bin={checkout.bin}
                transferDescription={checkout.transferDescription}
                amount={amount}
                polling
              />
            ) : (
              <PayOsEmbedded
                key={checkout.checkoutUrl}
                checkoutUrl={checkout.checkoutUrl}
                returnUrl={returnUrl}
                onSuccess={() => {
                  setState("success");
                  setTimeout(() => goConfirmation(paymentId || undefined), 600);
                }}
                onCancel={() => void cancelGroup()}
                onExit={() => router.push(`/events/${eventId}`)}
                className="h-[min(480px,62vh)] w-full bg-white"
              />
            )}
          </div>

          <aside className="space-y-4 bg-muted/20 p-5">
            <h2 className="text-sm font-bold">Thông tin đơn nhóm</h2>
            <p className="line-clamp-2 text-sm font-medium">{group?.eventName}</p>
            <ul className="space-y-2 text-sm">
              {group?.members.map((m) => (
                <li key={m.id} className="flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate" title={m.fullName}>
                    {m.fullName}
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <DistanceBadge label={distanceBadgeLabel(m.distanceKm, m.distanceName)} />
                    <span className="w-20 text-right text-xs font-semibold tabular-nums">
                      {formatPrice(m.price ?? m.distancePrice ?? 0)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
            <div className="h-px bg-border" />
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-bold">Tổng</span>
              <span className="text-xl font-extrabold tabular-nums text-orange-600">{formatPrice(amount)}</span>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {payOsMock
                ? "Đang dùng PayOS mock (dev): bấm nút giả lập bên dưới để coi như đã thanh toán."
                : "PayOS xác nhận xong sẽ tự chuyển trang. «Hủy thanh toán» hủy cả nhóm và nhả chỗ."}
            </p>
            {payOsMock ? (
              <button
                type="button"
                onClick={() => void confirmMockPaid()}
                disabled={mockPaying}
                className={`min-h-11 w-full rounded-xl bg-gradient-to-r from-orange-500 to-red-600 py-2.5 text-sm font-bold text-white transition outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`}
              >
                {mockPaying ? "Đang giả lập…" : "Giả lập thanh toán thành công"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => void cancelGroup()}
              className={`min-h-11 w-full rounded-xl border border-border bg-card py-2.5 text-sm font-semibold text-muted-foreground transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50`}
            >
              Hủy thanh toán
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}

export default function GroupPaymentPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
          <span className="sr-only">Đang tải…</span>
        </div>
      }
    >
      <GroupPaymentContent />
    </Suspense>
  );
}
