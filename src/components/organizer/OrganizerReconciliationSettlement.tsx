"use client";

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  RefreshCw,
  Scale,
} from "lucide-react";
import {
  FINANCE_USE_MOCK,
  getOrganizerEventReconciliation,
  getOrganizerEventSettlement,
  reconcileOrganizerEvent,
} from "@/api/finance";
import type {
  EventReconciliationDto,
  EventSettlementDto,
} from "@/dto/finance.dto";
import {
  formatDateTime,
  formatPrice,
  getPaymentStatusLabel,
  getPayoutStatusLabel,
  getRefundStatusLabel,
  getRegistrationStatusLabel,
} from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { toastError, toastSuccess } from "@/lib/toast";
import Pagination from "@/components/ui/Pagination";

const PAGE_SIZE = 10;

function settlementStatusBadge(status: string) {
  switch (status) {
    case "settled":
      return {
        label: "Đã quyết toán",
        cls: "border-emerald-300 bg-emerald-50 text-emerald-800",
      };
    case "awaiting_settlement":
      return {
        label: "Chờ quyết toán sau giải",
        cls: "border-amber-300 bg-amber-50 text-amber-900",
      };
    case "payout_in_progress":
      return {
        label: "Đang giải ngân",
        cls: "border-sky-300 bg-sky-50 text-sky-800",
      };
    case "advance_open":
      return {
        label: "Đang mở tạm ứng (trước giải 4 tuần)",
        cls: "border-orange-300 bg-orange-50 text-orange-800",
      };
    case "no_revenue":
      return {
        label: "Chưa phát sinh doanh thu",
        cls: "border-border bg-muted text-muted-foreground",
      };
    default:
      return {
        label: "Đang tích lũy",
        cls: "border-border bg-muted text-muted-foreground",
      };
  }
}

function matchBadge(matchStatus: string) {
  switch (matchStatus) {
    case "matched":
      return { label: "Khớp", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" };
    case "pending_refund":
      return { label: "Chờ hoàn tiền", cls: "bg-amber-50 text-amber-800 border-amber-200" };
    case "stale_pending":
      return { label: "Chờ cổng thanh toán quá hạn", cls: "bg-slate-50 text-slate-700 border-slate-200" };
    default:
      return { label: "Lệch dữ liệu", cls: "bg-red-50 text-red-700 border-red-200" };
  }
}

export default function OrganizerReconciliationSettlement({
  eventId,
  onLedgerUpdated,
}: {
  eventId: string;
  onLedgerUpdated?: () => void;
}) {
  const [reconciliation, setReconciliation] =
    useState<EventReconciliationDto | null>(null);
  const [settlement, setSettlement] = useState<EventSettlementDto | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [reconciling, setReconciling] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    if (FINANCE_USE_MOCK) {
      return () => {
        active = false;
      };
    }
    Promise.all([
      getOrganizerEventReconciliation(eventId, page, PAGE_SIZE),
      getOrganizerEventSettlement(eventId),
    ])
      .then(([rec, setl]) => {
        if (!active) return;
        setReconciliation(rec);
        setSettlement(setl);
        setError(null);
      })
      .catch((e) => {
        if (!active) return;
        setError(getApiErrorMessage(e, "Không tải được dữ liệu đối soát & quyết toán."));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [eventId, page]);

  const handleRunReconcile = async () => {
    if (FINANCE_USE_MOCK || reconciling) return;
    setReconciling(true);
    try {
      const updated = await reconcileOrganizerEvent(eventId);
      setReconciliation(updated);
      const setl = await getOrganizerEventSettlement(eventId);
      setSettlement(setl);
      setPage(1);
      onLedgerUpdated?.();
      toastSuccess(
        updated.isBalanced
          ? "Đã đối soát xong — sổ cái khớp hoàn toàn với cổng thanh toán."
          : `Đã đối soát — còn ${updated.discrepancyCount} cảnh báo cần lưu ý.`
      );
    } catch (e) {
      toastError(e, "Đối soát thất bại.");
    } finally {
      setReconciling(false);
    }
  };

  if (FINANCE_USE_MOCK) {
    return null;
  }

  if (loading && !reconciliation && !settlement) {
    return (
      <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin text-orange-500" />
          Đang tải bảng đối soát & quyết toán…
        </div>
      </section>
    );
  }

  const settleMeta = settlement
    ? settlementStatusBadge(settlement.settlementStatus)
    : null;
  const totalPages = reconciliation
    ? Math.max(1, Math.ceil(reconciliation.totalItems / reconciliation.pageSize))
    : 1;

  return (
    <div className="space-y-4">
      {error ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}

      {settlement ? (
        <section className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-foreground">
                <Scale className="h-4 w-4 text-orange-500" />
                Bảng quyết toán giải
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Tổng hợp doanh thu qua cổng thanh toán, phí nền tảng ({settlement.platformFeePercent}%), hoàn tiền VĐV và lịch sử giải ngân.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {settleMeta ? (
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${settleMeta.cls}`}
                >
                  {settleMeta.label}
                </span>
              ) : null}
              <button
                type="button"
                disabled={reconciling}
                onClick={() => void handleRunReconcile()}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-800 hover:bg-orange-100 disabled:opacity-50"
              >
                {reconciling ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                {reconciling ? "Đang đối soát…" : "Chạy đối soát với cổng thanh toán"}
              </button>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {(
              [
                ["Doanh thu gộp", formatPrice(settlement.grossRevenue)],
                [
                  `Phí nền tảng (${settlement.platformFeePercent}%)`,
                  formatPrice(settlement.platformFeeAmount),
                ],
                ["Đã hoàn VĐV", formatPrice(settlement.refundedTotal)],
                ["Thực nhận của BTC", formatPrice(settlement.netToOrganizer)],
                ["Đã giải ngân", formatPrice(settlement.withdrawnTotal)],
                ["Giải ngân chờ duyệt", formatPrice(settlement.payoutPending)],
                ["Đang tạm giữ", formatPrice(settlement.escrowHeld)],
                [
                  "Yêu cầu hoàn tiền đang chờ",
                  `${settlement.pendingRefundCount} đơn · ${formatPrice(settlement.pendingRefundAmount)}`,
                ],
              ] as const
            ).map(([label, val]) => (
              <div
                key={label}
                className="rounded-xl border border-border/50 bg-background/60 p-3"
              >
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  {label}
                </p>
                <p className="mt-1 text-sm font-extrabold text-foreground">
                  {val}
                </p>
              </div>
            ))}
          </div>

          {settlement.payouts.length > 0 ? (
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Các đợt giải ngân thuộc kỳ quyết toán
              </p>
              <div className="overflow-x-auto rounded-xl border border-border/60">
                <table className="w-full min-w-[640px] border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase text-muted-foreground">
                      <th className="px-3 py-2 font-semibold">Ngày tạo</th>
                      <th className="px-3 py-2 font-semibold">Số tiền</th>
                      <th className="px-3 py-2 font-semibold">Trạng thái</th>
                      <th className="px-3 py-2 font-semibold">Ghi chú</th>
                      <th className="px-3 py-2 font-semibold">Biên nhận</th>
                    </tr>
                  </thead>
                  <tbody>
                    {settlement.payouts.map((po) => (
                      <tr key={po.id} className="border-b border-border/50 last:border-0">
                        <td className="px-3 py-2 whitespace-nowrap">
                          {formatDateTime(po.createdAtUtc)}
                        </td>
                        <td className="px-3 py-2 font-bold text-foreground whitespace-nowrap">
                          {formatPrice(po.amount)}
                        </td>
                        <td className="px-3 py-2">{getPayoutStatusLabel(po.status)}</td>
                        <td className="px-3 py-2 text-muted-foreground">
                          {po.rejectReason ? `Từ chối: ${po.rejectReason}` : po.note || "—"}
                        </td>
                        <td className="px-3 py-2">
                          {po.receiptUrl ? (
                            <a
                              href={po.receiptUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-orange-700 hover:underline"
                            >
                              Biên nhận <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            "—"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      {reconciliation ? (
        <section className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-foreground">
                Đối soát chi tiết giao dịch thanh toán ↔ đăng ký
              </h3>
              <p className="text-xs text-muted-foreground">
                Cổng thanh toán đã thu: <strong>{formatPrice(reconciliation.payOsPaidTotal)}</strong> ({reconciliation.paidOrderCount} vé giữ hiệu lực, {reconciliation.refundedOrderCount} vé đã hoàn) · Sổ cái:{" "}
                <strong>{formatPrice(reconciliation.ledgerGrossRevenue)}</strong>
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${
                reconciliation.isBalanced
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
            >
              {reconciliation.isBalanced ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" /> Khớp sổ cái
                </>
              ) : (
                <>
                  <AlertTriangle className="h-3.5 w-3.5" />{" "}
                  {reconciliation.discrepancyCount} cảnh báo đối soát
                </>
              )}
            </span>
          </div>

          {reconciliation.discrepancies.length > 0 ? (
            <div className="space-y-2 rounded-xl border border-amber-300/80 bg-amber-50/70 p-3 text-xs text-amber-950">
              {reconciliation.discrepancies.map((d, idx) => (
                <div key={`${d.code}-${d.paymentId ?? idx}`} className="flex flex-wrap items-start justify-between gap-2">
                  <span>
                    <strong>[{d.code}]</strong> {d.message}
                    {d.runnerName ? ` (${d.runnerName})` : ""}
                  </span>
                  <span className="font-mono font-bold">{formatPrice(d.amount)}</span>
                </div>
              ))}
            </div>
          ) : null}

          {reconciliation.items.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
              Chưa có giao dịch thanh toán nào cho giải này.
            </p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-xl border border-border/60">
                <table className="w-full min-w-[780px] border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-border bg-muted/40 text-left text-[11px] uppercase text-muted-foreground">
                      <th className="px-3 py-2 font-semibold">Mã đơn</th>
                      <th className="px-3 py-2 font-semibold">VĐV</th>
                      <th className="px-3 py-2 font-semibold">Cự ly</th>
                      <th className="px-3 py-2 font-semibold">Số tiền</th>
                      <th className="px-3 py-2 font-semibold">Thanh toán</th>
                      <th className="px-3 py-2 font-semibold">Đăng ký</th>
                      <th className="px-3 py-2 font-semibold">Hoàn tiền</th>
                      <th className="px-3 py-2 font-semibold">Đối soát</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reconciliation.items.map((row) => {
                      const mb = matchBadge(row.matchStatus);
                      return (
                        <tr
                          key={row.paymentId}
                          className="border-b border-border/50 last:border-0"
                        >
                          <td className="px-3 py-2 font-mono font-semibold whitespace-nowrap">
                            #{row.orderCode}
                          </td>
                          <td className="px-3 py-2">
                            <p className="font-semibold text-foreground">
                              {row.runnerName}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {row.runnerEmail}
                            </p>
                          </td>
                          <td className="px-3 py-2">{row.distanceName}</td>
                          <td className="px-3 py-2 font-bold whitespace-nowrap">
                            {formatPrice(row.amount)}
                          </td>
                          <td className="px-3 py-2">
                            {getPaymentStatusLabel((row.paymentStatus || "").toLowerCase())}
                          </td>
                          <td className="px-3 py-2">
                            {getRegistrationStatusLabel(row.registrationStatus)}
                          </td>
                          <td className="px-3 py-2">
                            {row.refundStatus ? getRefundStatusLabel(row.refundStatus) : "—"}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-bold ${mb.cls}`}
                              title={row.note || undefined}
                            >
                              {mb.label}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {totalPages > 1 ? (
                <Pagination
                  page={reconciliation.page}
                  totalPages={totalPages}
                  totalItems={reconciliation.totalItems}
                  pageSize={reconciliation.pageSize}
                  onChange={setPage}
                />
              ) : null}
            </>
          )}
        </section>
      ) : null}
    </div>
  );
}
