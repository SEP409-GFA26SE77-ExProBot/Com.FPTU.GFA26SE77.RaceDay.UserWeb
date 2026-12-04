"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { getPackagePurchase, cancelPackagePurchase } from "@/api/event-packages";
import {
  createPackageCheckout,
  syncPayment,
  cancelPendingPayment,
  mockCancel,
  getPaymentStatus,
  mockPay,
} from "@/api/payments";
import { VietQrCheckout } from "@/components/payment/VietQrCheckout";
import { PayOsEmbedded } from "@/components/payment/PayOsEmbedded";
import type { PackagePurchaseDto } from "@/dto/event-package.dto";
import type { CheckoutResponseDto } from "@/dto/payment.dto";
import { formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { useOrganizerErrorState } from "@/lib/use-organizer-error-state";

type Order =
  | { kind: "pay"; purchase: PackagePurchaseDto; checkout: CheckoutResponseDto; mock: boolean }
  | { kind: "redirect"; href: string };

function packageReturnPath(purchaseId: string, paymentId?: string): string {
  const query = new URLSearchParams({ purchaseId });
  if (paymentId) query.set("paymentId", paymentId);
  return `/events/create/package-return?${query}`;
}

function toAbsoluteUrl(url: string): string {
  if (url.startsWith("http://") || url.startsWith("https://")) return url;
  return `${window.location.origin}${url.startsWith("/") ? "" : "/"}${url}`;
}

function paidRedirect(purchase: PackagePurchaseDto): Order | null {
  if (purchase.createdEventId) {
    return { kind: "redirect", href: `/organizer/events/${purchase.createdEventId}/profile` };
  }
  if ((purchase.status || "").toLowerCase() === "paid") {
    return { kind: "redirect", href: packageReturnPath(purchase.id) };
  }
  return null;
}

async function fetchOrder(purchaseId: string): Promise<Order> {
  const purchase = await getPackagePurchase(purchaseId);
  const done = paidRedirect(purchase);
  if (done) return done;
  if ((purchase.status || "").toLowerCase() !== "pending_payment") {
    throw new Error(
      "Đơn mua gói không còn chờ thanh toán. Vui lòng tạo gói mới hoặc kiểm tra Giải của tôi.",
    );
  }

  const origin = window.location.origin;
  let checkout: CheckoutResponseDto;
  try {
    // API tái dùng link đang chờ của đơn này, nên tải lại không tạo giao dịch mới.
    checkout = await createPackageCheckout({
      packagePurchaseId: purchase.id,
      returnUrl: `${origin}${packageReturnPath(purchase.id)}`,
      cancelUrl: `${origin}/events/create`,
    });
  } catch (e) {
    // Có thể đơn vừa được thanh toán xong trong lúc tải lại.
    const latest = await getPackagePurchase(purchaseId).catch(() => null);
    const paid = latest ? paidRedirect(latest) : null;
    if (paid) return paid;
    throw e;
  }
  if (!checkout.checkoutUrl && !checkout.qrCode) {
    throw new Error("Không nhận được liên kết thanh toán.");
  }

  const status = await getPaymentStatus().catch(() => null);
  return {
    kind: "pay",
    purchase,
    mock: String(status?.payOsMode || "").toLowerCase() === "mock",
    checkout: {
      ...checkout,
      checkoutUrl: checkout.checkoutUrl ? toAbsoluteUrl(checkout.checkoutUrl) : "",
      amount: checkout.amount ?? purchase.totalAmount,
    },
  };
}

// Gộp các lần gọi trùng đang chạy (StrictMode chạy effect hai lần) để không tạo hai link.
const inFlight = new Map<string, Promise<Order>>();

function loadOrder(purchaseId: string): Promise<Order> {
  let request = inFlight.get(purchaseId);
  if (!request) {
    request = fetchOrder(purchaseId).finally(() => inFlight.delete(purchaseId));
    inFlight.set(purchaseId, request);
  }
  return request;
}

export default function PackagePaymentClient() {
  const router = useRouter();
  const purchaseId = useSearchParams().get("purchaseId") || "";

  useEffect(() => {
    if (!purchaseId) router.replace("/events/create");
  }, [purchaseId, router]);

  if (!purchaseId) return null;
  return <PackagePayment key={purchaseId} purchaseId={purchaseId} />;
}

function PackagePayment({ purchaseId }: { purchaseId: string }) {
  const router = useRouter();
  const [, setError] = useOrganizerErrorState();
  const [order, setOrder] = useState<Extract<Order, { kind: "pay" }> | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [paid, setPaid] = useState(false);
  const [mockPaying, setMockPaying] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const cancellingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    loadOrder(purchaseId).then(
      (result) => {
        if (cancelled) return;
        if (result.kind === "redirect") router.replace(result.href);
        else setOrder(result);
      },
      (e) => {
        if (!cancelled) setLoadError(getApiErrorMessage(e, "Không mở được trang thanh toán."));
      },
    );
    return () => { cancelled = true; };
  }, [purchaseId, attempt, router]);

  const paymentId = order?.checkout.paymentId || "";
  const useNativeVietQr = Boolean(order?.checkout.qrCode);

  const finishPaid = useCallback(() => setPaid(true), []);

  useEffect(() => {
    if (!paid) return;
    const id = window.setTimeout(() => {
      router.replace(packageReturnPath(purchaseId, paymentId));
    }, 800);
    return () => window.clearTimeout(id);
  }, [paid, purchaseId, paymentId, router]);

  // Poll VietQR sync
  useEffect(() => {
    if (paid || !useNativeVietQr || !paymentId) return;
    let cancelled = false;
    const tick = async () => {
      try {
        const p = await syncPayment(paymentId);
        if (!cancelled && String(p.status).toLowerCase() === "paid") finishPaid();
      } catch { /* wait next tick */ }
    };
    const id = window.setInterval(tick, 3500);
    void tick();
    return () => { cancelled = true; window.clearInterval(id); };
  }, [paid, useNativeVietQr, paymentId, finishPaid]);

  /** Thoát tạm: giữ đơn pending → Lịch sử thanh toán có «Tiếp tục» */
  const keepPendingAndLeave = useCallback(() => {
    router.push("/payments");
  }, [router]);

  /** Hủy thanh toán: hủy payment + purchase → form tạo gói sạch */
  const cancelAndWipe = useCallback(async () => {
    if (cancellingRef.current) return;
    cancellingRef.current = true;
    setCancelling(true);
    try {
      if (paymentId) {
        try {
          await cancelPendingPayment(paymentId);
        } catch {
          try {
            await mockCancel(paymentId);
          } catch {
            /* ignore */
          }
        }
      }
      try {
        await cancelPackagePurchase(purchaseId);
      } catch {
        /* đã hủy / không còn pending */
      }
    } finally {
      router.replace("/events/create");
    }
  }, [paymentId, purchaseId, router]);

  const confirmMockPaid = async () => {
    if (!paymentId || mockPaying) return;
    setMockPaying(true);
    try {
      await mockPay(paymentId);
      finishPaid();
    } catch (e) {
      setError(getApiErrorMessage(e, "Giả lập thanh toán thất bại."));
    } finally {
      setMockPaying(false);
    }
  };

  if (loadError) {
    return (
      <div className="flex flex-col items-center py-20 text-center" role="alert">
        <AlertCircle className="h-12 w-12 text-red-500" />
        <p className="mt-4 max-w-md text-sm text-muted-foreground">{loadError}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => { setLoadError(null); setAttempt((n) => n + 1); }}
            className="min-h-11 rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-5 text-sm font-bold text-white"
          >
            Thử lại
          </button>
          <Link
            href="/events/create"
            className="inline-flex min-h-11 items-center rounded-full border border-border px-5 text-sm font-bold text-foreground hover:border-orange-300"
          >
            Về trang chọn gói
          </Link>
        </div>
      </div>
    );
  }

  if (paid) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10">
          <CheckCircle2 className="h-12 w-12 text-emerald-500" />
        </div>
        <h2 className="mt-5 text-xl font-bold text-foreground">Thanh toán thành công!</h2>
        <p className="mt-2 text-sm text-muted-foreground">Đang tạo giải nháp của bạn…</p>
        <Loader2 className="mt-3 h-5 w-5 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="mt-3 text-sm text-muted-foreground">Đang mở trang thanh toán…</p>
      </div>
    );
  }

  const { purchase, checkout, mock } = order;
  const amountToPay = checkout.amount ?? purchase.totalAmount;

  return (
    <div className="space-y-5">
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-orange-500">Thanh toán gói</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
          Thanh toán gói tổ chức
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Quét mã QR hoặc chuyển khoản bên dưới. Sau khi xong giải nháp sẽ được tạo tự động.
        </p>
      </div>
      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_280px]">
          <div className="min-w-0 border-b border-border lg:border-b-0 lg:border-r">
            {useNativeVietQr ? (
              <VietQrCheckout
                qrCode={checkout.qrCode}
                accountNumber={checkout.accountNumber}
                accountName={checkout.accountName}
                bin={checkout.bin}
                transferDescription={checkout.transferDescription}
                amount={amountToPay}
                polling
              />
            ) : (
              <PayOsEmbedded
                key={checkout.checkoutUrl}
                checkoutUrl={checkout.checkoutUrl}
                returnUrl={`${window.location.origin}${packageReturnPath(purchaseId)}`}
                onSuccess={finishPaid}
                onCancel={cancelAndWipe}
                onExit={keepPendingAndLeave}
                className="h-[min(480px,62vh)] w-full bg-white"
              />
            )}
          </div>
          <aside className="space-y-4 bg-muted/20 p-5">
            <h2 className="text-sm font-bold text-foreground">Chi tiết đơn hàng</h2>
            <div className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Tổ chức</span>
                <span className="min-w-0 break-words text-right font-medium text-foreground">{purchase.orgName}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Thời hạn</span>
                <span className="font-medium text-foreground">{purchase.durationMonths} tháng</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-muted-foreground">Quy mô</span>
                <span className="font-medium text-foreground">{purchase.participantCap} VĐV</span>
              </div>
              {purchase.promoCode && (
                <div className="flex justify-between gap-3">
                  <span className="text-muted-foreground">Mã giảm giá</span>
                  <span className="font-semibold text-emerald-600">{purchase.promoCode}</span>
                </div>
              )}
            </div>
            <div className="h-px bg-border" />
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-sm font-bold text-foreground">Tổng</span>
              <span className="text-xl font-extrabold text-orange-600">{formatPrice(amountToPay)}</span>
            </div>
            <p className="text-[11px] leading-relaxed text-muted-foreground">
              {mock
                ? "Đang dùng PayOS mock (dev): QR không trừ tiền thật — bấm nút giả lập bên dưới."
                : "PayOS xác nhận xong sẽ tự chuyển trang. «Thoát tạm» giữ đơn chờ thanh toán; «Hủy thanh toán» hủy đơn và về form trống."}
            </p>

            {mock && checkout.paymentId ? (
              <button
                type="button"
                onClick={() => void confirmMockPaid()}
                disabled={mockPaying || cancelling}
                className="w-full rounded-xl bg-gradient-to-r from-orange-500 to-red-600 py-2.5 text-sm font-bold text-white shadow-sm disabled:opacity-50"
              >
                {mockPaying ? (
                  <span className="inline-flex items-center justify-center gap-2">
                    <Loader2 className="h-4 w-4 animate-spin" /> Đang giả lập…
                  </span>
                ) : (
                  "Giả lập thanh toán thành công"
                )}
              </button>
            ) : null}

            <button
              type="button"
              onClick={keepPendingAndLeave}
              disabled={cancelling}
              className="w-full rounded-xl border border-border py-2.5 text-sm font-semibold text-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              Thoát tạm — tiếp tục sau
            </button>

            <button
              type="button"
              onClick={() => void cancelAndWipe()}
              disabled={cancelling}
              className="w-full rounded-xl border border-border py-2.5 text-sm font-semibold text-muted-foreground hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
            >
              {cancelling ? (
                <span className="inline-flex items-center justify-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" /> Đang hủy…
                </span>
              ) : (
                "Hủy thanh toán"
              )}
            </button>
          </aside>
        </div>
      </div>
    </div>
  );
}
