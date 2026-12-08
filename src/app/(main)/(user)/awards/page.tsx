"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  ExternalLink,
  Gift,
  Loader2,
  LogIn,
  ReceiptText,
  Trophy,
} from "lucide-react";
import {
  confirmMyAwardReceived,
  listMyPrizeAwards,
  submitMyAwardBankInfo,
} from "@/api/prizes";
import type {
  EventPrizeAwardDto,
  RunnerPrizeAwardsPagedDto,
} from "@/dto/prize.dto";
import RunnerPageHeader from "@/components/runner/RunnerPageHeader";
import ComplaintPagination from "@/components/complaints/ComplaintPagination";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import PageLoading from "@/components/ui/PageLoading";
import { formatDateTime, formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import { prizePaymentMethodLabel, prizeStatusMeta } from "@/lib/prizes";
import { toastError, toastSuccess } from "@/lib/toast";
import { useAuthStore } from "@/stores/auth-store";

export default function RunnerAwardsPage() {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.isInitialized);

  if (!initialized) {
    return (
      <PageLoading
        title="Đang tải giải thưởng…"
        description="Kiểm tra danh sách giải thưởng và tiền thưởng của bạn."
        icon={Trophy}
      />
    );
  }

  if (!user) {
    return (
      <div className={`${PAGE_SHELL_FORM} py-12`}>
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>Đăng nhập để xem giải thưởng của bạn</CardTitle>
            <CardDescription>
              Theo dõi thành tích đạt giải, tiền thưởng đã nhận và cập nhật tài khoản nhận thưởng.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild className="bg-orange-600 text-white hover:bg-orange-700">
              <Link href="/login?from=/awards">
                <LogIn className="size-4" />
                Đăng nhập
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <RunnerAwardsContent key={user.id} />;
}

function RunnerAwardsContent() {
  const [data, setData] = useState<RunnerPrizeAwardsPagedDto | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [refreshTick, setRefreshTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Bank dialog
  const [bankTarget, setBankTarget] = useState<EventPrizeAwardDto | null>(null);
  const [bankName, setBankName] = useState("");
  const [bankAccountNumber, setBankAccountNumber] = useState("");
  const [bankAccountHolder, setBankAccountHolder] = useState("");
  const [bankNote, setBankNote] = useState("");
  const [applyAll, setApplyAll] = useState(true);
  const [savingBank, setSavingBank] = useState(false);

  // Detail / receipt / confirm dialog
  const [detailTarget, setDetailTarget] = useState<EventPrizeAwardDto | null>(
    null,
  );
  const [confirmNote, setConfirmNote] = useState("");
  const [confirming, setConfirming] = useState(false);

  const reload = useCallback(() => {
    setLoading(true);
    setRefreshTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    listMyPrizeAwards({
      status: statusFilter === "all" ? null : statusFilter,
      page,
      pageSize: 10,
    })
      .then((res) => {
        if (cancelled) return;
        setData(res);
        setError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(getApiErrorMessage(e, "Không tải được danh sách giải thưởng."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter, page, refreshTick]);

  const openBankDialog = (award: EventPrizeAwardDto) => {
    setBankTarget(award);
    setBankName(award.bankName || "");
    setBankAccountNumber(award.bankAccountNumber || "");
    setBankAccountHolder(award.bankAccountHolder || "");
    setBankNote(award.bankNote || "");
    setApplyAll(true);
  };

  const handleSaveBank = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!bankTarget || savingBank) return;
    if (
      !bankName.trim() ||
      !bankAccountNumber.trim() ||
      !bankAccountHolder.trim()
    ) {
      toastError("Vui lòng nhập đầy đủ ngân hàng, số tài khoản và chủ tài khoản.");
      return;
    }

    setSavingBank(true);
    try {
      await submitMyAwardBankInfo(bankTarget.id, {
        bankName: bankName.trim(),
        bankAccountNumber: bankAccountNumber.trim(),
        bankAccountHolder: bankAccountHolder.trim(),
        bankNote: bankNote.trim() || undefined,
        applyToAllPending: applyAll,
      });
      toastSuccess("Đã lưu tài khoản nhận thưởng. Ban tổ chức sẽ kiểm tra và chi trả.");
      setBankTarget(null);
      reload();
    } catch (err) {
      toastError(getApiErrorMessage(err, "Cập nhật tài khoản thất bại."));
    } finally {
      setSavingBank(false);
    }
  };

  const handleConfirmReceived = async (award: EventPrizeAwardDto) => {
    if (confirming) return;
    setConfirming(true);
    try {
      const updated = await confirmMyAwardReceived(
        award.id,
        confirmNote.trim() || undefined,
      );
      toastSuccess("Đã xác nhận nhận đủ giải thưởng!");
      setDetailTarget(updated);
      setConfirmNote("");
      reload();
    } catch (err) {
      toastError(getApiErrorMessage(err, "Xác nhận nhận thưởng thất bại."));
    } finally {
      setConfirming(false);
    }
  };

  return (
    <div className={`${PAGE_SHELL_FORM} py-8`}>
      <RunnerPageHeader
        title="Giải thưởng & Tiền thưởng"
        description="Xem thông báo giải thưởng bạn đạt được, tổng tiền thưởng đã nhận từ Ban tổ chức, biên lai chuyển khoản và xác nhận nhận thưởng."
      />

      {/* ─── KPI TỔNG QUAN TIỀN THƯỞNG ─── */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <Card className="border-emerald-200 bg-emerald-50/50 shadow-none">
          <CardContent className="p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
              Tổng tiền thưởng đã nhận
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums">
              +{formatPrice(data?.totalReceivedAmount ?? 0)}
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              {(data?.paidCount ?? 0) + (data?.confirmedCount ?? 0)} giải thưởng đã được BTC chi trả
            </p>
          </CardContent>
        </Card>

        <Card className="border-amber-200 bg-amber-50/50 shadow-none">
          <CardContent className="p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Đang chờ chi trả
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-amber-800 tabular-nums">
              {formatPrice(data?.pendingAmount ?? 0)}
            </p>
            <p className="mt-1 text-xs text-amber-900/80">
              {data?.awaitingBankCount
                ? `${data.awaitingBankCount} giải đang chờ bạn cập nhật STK`
                : "Ban tổ chức đang xử lý chi trả"}
            </p>
          </CardContent>
        </Card>

        <Card className="shadow-none">
          <CardContent className="p-5">
            <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Tổng số giải đạt được
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-foreground tabular-nums">
              {data?.totalAwards ?? 0} giải
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Đã xác nhận nhận: {data?.confirmedCount ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ─── THÔNG BÁO CẦN HÀNH ĐỘNG ─── */}
      {(data?.awaitingBankCount ?? 0) > 0 && (
        <Alert className="mb-5 border-amber-300 bg-amber-50/70 text-amber-950">
          <Building2 className="size-4 text-amber-700" />
          <AlertTitle>Bạn có {data?.awaitingBankCount} giải thưởng cần nhập tài khoản ngân hàng</AlertTitle>
          <AlertDescription>
            Vui lòng bấm <strong>Nhập STK nhận thưởng</strong> ở giải tương ứng bên dưới để Ban tổ chức chuyển khoản tiền thưởng cho bạn.
          </AlertDescription>
        </Alert>
      )}

      {(data?.paidCount ?? 0) > 0 && (
        <Alert className="mb-5 border-emerald-300 bg-emerald-50/70 text-emerald-950">
          <CheckCircle2 className="size-4 text-emerald-700" />
          <AlertTitle>
            Ban tổ chức đã xác nhận chi thưởng cho {data?.paidCount} giải của bạn
          </AlertTitle>
          <AlertDescription>
            Hãy kiểm tra tài khoản ngân hàng, xem biên lai và bấm <strong>Xác nhận đã nhận</strong>. Nếu chưa nhận được tiền, bạn có thể gửi khiếu nại giải thưởng kèm bằng chứng sao kê ngay bên dưới.
          </AlertDescription>
        </Alert>
      )}

      <Card className="overflow-hidden shadow-none">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <CardTitle className="text-lg">Lịch sử giải thưởng</CardTitle>
            <CardDescription>
              Mọi khoản thưởng đều hiển thị số tiền, trạng thái chi trả và chứng từ từ Ban tổ chức.
            </CardDescription>
          </div>
          <div className="space-y-1">
            <Label htmlFor="runner-award-status" className="text-xs text-muted-foreground">
              Lọc trạng thái
            </Label>
            <Select
              value={statusFilter}
              onValueChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
            >
              <SelectTrigger id="runner-award-status" className="w-52">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tất cả trạng thái</SelectItem>
                <SelectItem value="awarded">Cần nhập STK nhận thưởng</SelectItem>
                <SelectItem value="bank_submitted">Đã gửi STK · Chờ BTC chi</SelectItem>
                <SelectItem value="paid">BTC đã chi · Chờ xác nhận</SelectItem>
                <SelectItem value="confirmed">Đã xác nhận nhận đủ</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-orange-500" />
              Đang tải giải thưởng…
            </div>
          ) : error ? (
            <div className="p-6 text-center text-sm text-red-700">
              <p>{error}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-3"
                onClick={() => reload()}
              >
                Thử lại
              </Button>
            </div>
          ) : !data?.items.length ? (
            <div className="px-6 py-12 text-center">
              <Trophy className="mx-auto size-10 text-orange-500/70" />
              <h2 className="mt-3 text-base font-bold text-foreground">
                Chưa có giải thưởng nào
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Khi Ban tổ chức công bố trao giải cho bạn sau giải chạy, thông báo và số tiền thưởng sẽ xuất hiện tại đây.
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link href="/results">Xem bảng xếp hạng giải</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="divide-y divide-border">
                {data.items.map((award) => {
                  const meta = prizeStatusMeta(award.status);
                  const canEditBank =
                    award.status === "awarded" ||
                    award.status === "bank_submitted";
                  const disputeHref = `/dispute/${award.eventId}?distanceId=${award.distanceId}&category=prize_award&prizeTitle=${encodeURIComponent(award.prizeTitle)}&amount=${encodeURIComponent(formatPrice(award.cashAmount))}`;

                  return (
                    <div
                      key={award.id}
                      className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge
                            variant="outline"
                            className={`rounded-full font-semibold ${meta.badgeClass}`}
                          >
                            {meta.runnerLabel}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {award.eventName} · {award.distanceName} · Hạng #{award.rank}
                            {award.bibNumber ? ` · BIB ${award.bibNumber}` : ""}
                          </span>
                        </div>

                        <div>
                          <h3 className="text-base font-bold text-foreground">
                            {award.prizeTitle}
                          </h3>
                          <div className="mt-1 flex flex-wrap items-baseline gap-3">
                            {award.cashAmount > 0 ? (
                              <span className="text-xl font-extrabold text-emerald-700 tabular-nums">
                                +{formatPrice(award.cashAmount)}
                              </span>
                            ) : null}
                            {award.itemReward ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-semibold text-orange-800">
                                <Gift className="size-3.5" />
                                {award.itemReward}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        {award.bankAccountNumber ? (
                          <p className="text-xs text-muted-foreground">
                            STK nhận thưởng:{" "}
                            <strong className="text-foreground">
                              {award.bankName} ·{" "}
                              <span className="font-mono">
                                {award.bankAccountNumber}
                              </span>{" "}
                              ({award.bankAccountHolder})
                            </strong>
                          </p>
                        ) : null}

                        {award.paidAtUtc ? (
                          <p className="text-xs text-emerald-800">
                            BTC xác nhận chi lúc {formatDateTime(award.paidAtUtc)} ·{" "}
                            {prizePaymentMethodLabel(award.paymentMethod)}
                            {award.transferReference
                              ? ` · Mã GD: ${award.transferReference}`
                              : ""}
                          </p>
                        ) : null}
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-end">
                        {canEditBank && award.cashAmount > 0 ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openBankDialog(award)}
                            className="bg-orange-600 text-white hover:bg-orange-700"
                          >
                            <Building2 className="size-3.5" />
                            {award.bankAccountNumber
                              ? "Sửa STK nhận thưởng"
                              : "Nhập STK nhận thưởng"}
                          </Button>
                        ) : null}

                        {award.status === "paid" ? (
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setDetailTarget(award)}
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="size-3.5" />
                            Xem biên lai &amp; Xác nhận
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setDetailTarget(award)}
                          >
                            <ReceiptText className="size-3.5" />
                            Chi tiết
                          </Button>
                        )}

                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          asChild
                          className="text-xs text-muted-foreground hover:text-orange-700"
                        >
                          <Link href={disputeHref}>
                            <AlertTriangle className="size-3.5" />
                            Khiếu nại giải thưởng
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
              <ComplaintPagination
                page={page}
                pageSize={10}
                totalCount={data.totalCount}
                onChange={setPage}
                itemLabel="giải thưởng"
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* ─── DIALOG NHẬP STK NHẬN THƯỞNG ─── */}
      <Dialog
        open={Boolean(bankTarget)}
        onOpenChange={(open) => !open && !savingBank && setBankTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Thông tin tài khoản nhận thưởng</DialogTitle>
            <DialogDescription>
              {bankTarget
                ? `${bankTarget.prizeTitle} · ${bankTarget.eventName} (${formatPrice(bankTarget.cashAmount)})`
                : ""}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveBank} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="award-bank-name">
                Tên ngân hàng <span className="text-destructive">*</span>
              </Label>
              <Input
                id="award-bank-name"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                required
                maxLength={120}
                placeholder="VD: Vietcombank, Techcombank, MB Bank…"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="award-bank-number">
                Số tài khoản <span className="text-destructive">*</span>
              </Label>
              <Input
                id="award-bank-number"
                type="text"
                inputMode="numeric"
                value={bankAccountNumber}
                onChange={(e) => setBankAccountNumber(e.target.value)}
                required
                maxLength={40}
                placeholder="Nhập chính xác số tài khoản (giữ số 0 đầu nếu có)"
                className="font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="award-bank-holder">
                Tên chủ tài khoản <span className="text-destructive">*</span>
              </Label>
              <Input
                id="award-bank-holder"
                value={bankAccountHolder}
                onChange={(e) => setBankAccountHolder(e.target.value)}
                required
                maxLength={120}
                placeholder="VD: NGUYEN VAN A"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="award-bank-note">Ghi chú thêm (tùy chọn)</Label>
              <Input
                id="award-bank-note"
                value={bankNote}
                onChange={(e) => setBankNote(e.target.value)}
                maxLength={300}
                placeholder="Chi nhánh hoặc lưu ý chuyển khoản…"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={applyAll}
                onChange={(e) => setApplyAll(e.target.checked)}
                className="size-4 accent-orange-600"
              />
              Áp dụng STK này cho tất cả giải thưởng đang chờ chi của tôi
            </label>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                disabled={savingBank}
                onClick={() => setBankTarget(null)}
              >
                Hủy
              </Button>
              <Button
                type="submit"
                disabled={savingBank}
                className="bg-orange-600 text-white hover:bg-orange-700"
              >
                {savingBank ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : null}
                Lưu thông tin nhận thưởng
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG CHI TIẾT & XÁC NHẬN ĐÃ NHẬN ─── */}
      <Dialog
        open={Boolean(detailTarget)}
        onOpenChange={(open) => !open && !confirming && setDetailTarget(null)}
      >
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto">
          {detailTarget ? (
            <>
              <DialogHeader>
                <DialogTitle>{detailTarget.prizeTitle}</DialogTitle>
                <DialogDescription>
                  {detailTarget.eventName} · {detailTarget.distanceName} · Hạng #
                  {detailTarget.rank}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4 text-sm">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <p className="text-xs font-semibold uppercase text-emerald-800">
                    Giá trị giải thưởng
                  </p>
                  <p className="mt-1 text-2xl font-extrabold text-emerald-700 tabular-nums">
                    {detailTarget.cashAmount > 0
                      ? `+${formatPrice(detailTarget.cashAmount)}`
                      : "Hiện vật"}
                  </p>
                  {detailTarget.itemReward ? (
                    <p className="mt-1 text-xs font-medium text-foreground">
                      Hiện vật kèm theo: {detailTarget.itemReward}
                    </p>
                  ) : null}
                </div>

                <dl className="grid gap-3 rounded-xl bg-muted/40 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">Trạng thái</dt>
                    <dd className="mt-1 font-semibold text-foreground">
                      {prizeStatusMeta(detailTarget.status).runnerLabel}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">Ngày công bố</dt>
                    <dd className="mt-1 text-foreground">
                      {formatDateTime(detailTarget.awardedAtUtc)}
                    </dd>
                  </div>
                  {detailTarget.paidAtUtc ? (
                    <>
                      <div>
                        <dt className="text-muted-foreground">Hình thức chi trả</dt>
                        <dd className="mt-1 font-medium text-foreground">
                          {prizePaymentMethodLabel(detailTarget.paymentMethod)}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted-foreground">Thời điểm BTC chi</dt>
                        <dd className="mt-1 text-foreground">
                          {formatDateTime(detailTarget.paidAtUtc)}
                        </dd>
                      </div>
                    </>
                  ) : null}
                  {detailTarget.transferReference ? (
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">Mã giao dịch</dt>
                      <dd className="mt-1 font-mono font-semibold text-foreground">
                        {detailTarget.transferReference}
                      </dd>
                    </div>
                  ) : null}
                  {detailTarget.paidNote ? (
                    <div className="sm:col-span-2">
                      <dt className="text-muted-foreground">Ghi chú từ BTC</dt>
                      <dd className="mt-1 whitespace-pre-wrap text-foreground">
                        {detailTarget.paidNote}
                      </dd>
                    </div>
                  ) : null}
                </dl>

                {detailTarget.receiptUrl ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-foreground">
                      Biên lai chuyển khoản từ BTC
                    </p>
                    <a
                      href={detailTarget.receiptUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-600 hover:underline"
                    >
                      Mở biên lai trong tab mới
                      <ExternalLink className="size-3.5" />
                    </a>
                  </div>
                ) : null}

                {detailTarget.status === "paid" ? (
                  <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/40 p-4">
                    <Label
                      htmlFor="runner-confirm-note"
                      className="text-xs font-semibold text-emerald-900"
                    >
                      Ghi chú xác nhận đã nhận thưởng (tùy chọn)
                    </Label>
                    <Textarea
                      id="runner-confirm-note"
                      rows={2}
                      maxLength={500}
                      value={confirmNote}
                      onChange={(e) => setConfirmNote(e.target.value)}
                      placeholder="VD: Đã nhận đủ tiền thưởng vào tài khoản…"
                      className="bg-background text-xs"
                    />
                  </div>
                ) : null}

                {detailTarget.runnerConfirmedAtUtc ? (
                  <p className="text-xs font-medium text-emerald-700">
                    Bạn đã xác nhận nhận đủ thưởng lúc{" "}
                    {formatDateTime(detailTarget.runnerConfirmedAtUtc)}.
                  </p>
                ) : null}
              </div>

              <DialogFooter className="gap-2 sm:justify-between">
                <Button variant="ghost" size="sm" asChild>
                  <Link
                    href={`/dispute/${detailTarget.eventId}?distanceId=${detailTarget.distanceId}&category=prize_award&prizeTitle=${encodeURIComponent(detailTarget.prizeTitle)}&amount=${encodeURIComponent(formatPrice(detailTarget.cashAmount))}`}
                  >
                    <AlertTriangle className="size-3.5" />
                    Chưa nhận được / Khiếu nại
                  </Link>
                </Button>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setDetailTarget(null)}
                  >
                    Đóng
                  </Button>
                  {detailTarget.status === "paid" ? (
                    <Button
                      type="button"
                      disabled={confirming}
                      onClick={() => void handleConfirmReceived(detailTarget)}
                      className="bg-emerald-600 text-white hover:bg-emerald-700"
                    >
                      {confirming ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="size-4" />
                      )}
                      Xác nhận đã nhận thưởng
                    </Button>
                  ) : null}
                </div>
              </DialogFooter>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
