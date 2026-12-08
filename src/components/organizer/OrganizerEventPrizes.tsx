"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  Banknote,
  CheckCircle2,
  ExternalLink,
  Gift,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { uploadHealthCert } from "@/api/events";
import {
  cancelOrganizerPrizeAward,
  getOrganizerPrizeTiers,
  grantOrganizerPrizeAwards,
  listOrganizerPrizeAwards,
  markOrganizerPrizeAwardPaid,
  saveOrganizerPrizeTiers,
  suggestOrganizerPrizeAwards,
} from "@/api/prizes";
import type {
  EventPrizeAwardDto,
  EventPrizeSummaryDto,
  PrizeGenderGroup,
  PrizePaymentMethod,
  SavePrizeTierInput,
  SuggestedPrizeAwardDto,
} from "@/dto/prize.dto";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import ComplaintPagination from "@/components/complaints/ComplaintPagination";
import { formatDateTime, formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import {
  formatResultDuration,
  prizePaymentMethodLabel,
  prizeStatusMeta,
} from "@/lib/prizes";
import { toastError, toastSuccess } from "@/lib/toast";

export type PrizeDistanceOption = {
  id: string;
  name: string;
  distanceKm: number;
};

type TierDraft = {
  key: string;
  distanceId: string;
  genderGroup: PrizeGenderGroup;
  rank: string;
  title: string;
  cashAmount: string;
  itemReward: string;
};

function makeDraftKey() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function OrganizerEventPrizes({
  eventId,
  distances,
}: {
  eventId: string;
  distances: PrizeDistanceOption[];
}) {
  const [tiers, setTiers] = useState<TierDraft[]>([]);
  const [tiersTick, setTiersTick] = useState(0);
  const [loadingTiers, setLoadingTiers] = useState(true);
  const [savingTiers, setSavingTiers] = useState(false);

  const [awards, setAwards] = useState<EventPrizeAwardDto[]>([]);
  const [summary, setSummary] = useState<EventPrizeSummaryDto | null>(null);
  const [totalAwards, setTotalAwards] = useState(0);
  const [page, setPage] = useState(1);
  const [distanceFilter, setDistanceFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [awardsTick, setAwardsTick] = useState(0);
  const [loadingAwards, setLoadingAwards] = useState(true);

  // Suggest dialog
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [suggestLoading, setSuggestLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SuggestedPrizeAwardDto[]>([]);
  const [selectedSuggestKeys, setSelectedSuggestKeys] = useState<Set<string>>(
    new Set(),
  );
  const [granting, setGranting] = useState(false);

  // Mark Paid dialog
  const [payTarget, setPayTarget] = useState<EventPrizeAwardDto | null>(null);
  const [payMethod, setPayMethod] =
    useState<PrizePaymentMethod>("bank_transfer");
  const [payRef, setPayRef] = useState("");
  const [payReceiptUrl, setPayReceiptUrl] = useState("");
  const [payNote, setPayNote] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [markingPaid, setMarkingPaid] = useState(false);

  // Cancel dialog
  const [cancelTarget, setCancelTarget] = useState<EventPrizeAwardDto | null>(
    null,
  );
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const reloadTiers = useCallback(() => {
    setLoadingTiers(true);
    setTiersTick((t) => t + 1);
  }, []);

  const reloadAwards = useCallback(() => {
    setLoadingAwards(true);
    setAwardsTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    getOrganizerPrizeTiers(eventId)
      .then((res) => {
        if (cancelled) return;
        setTiers(
          res.items.map((t) => ({
            key: t.id,
            distanceId: t.distanceId || "all",
            genderGroup: t.genderGroup,
            rank: String(t.rank),
            title: t.title,
            cashAmount: String(t.cashAmount),
            itemReward: t.itemReward || "",
          })),
        );
      })
      .catch((e) => {
        if (!cancelled) {
          toastError(getApiErrorMessage(e, "Không tải được cơ cấu giải thưởng."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingTiers(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, tiersTick]);

  useEffect(() => {
    let cancelled = false;
    listOrganizerPrizeAwards(eventId, {
      distanceId: distanceFilter === "all" ? null : distanceFilter,
      status: statusFilter === "all" ? null : statusFilter,
      search: searchQuery || null,
      page,
      pageSize: 10,
    })
      .then((res) => {
        if (cancelled) return;
        setAwards(res.items);
        setTotalAwards(res.totalCount);
        setSummary(res.summary);
      })
      .catch((e) => {
        if (!cancelled) {
          toastError(getApiErrorMessage(e, "Không tải được danh sách trao giải."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingAwards(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, distanceFilter, statusFilter, searchQuery, page, awardsTick]);

  const plannedTotalDraft = useMemo(
    () =>
      tiers.reduce((sum, item) => {
        const n = Number(item.cashAmount.replace(/[^\d]/g, ""));
        return sum + (Number.isFinite(n) ? n : 0);
      }, 0),
    [tiers],
  );

  const addTierRow = () => {
    const defaultDist = distances[0]?.id ?? "all";
    const nextRank = tiers.length > 0 ? Math.min(tiers.length + 1, 10) : 1;
    setTiers((prev) => [
      ...prev,
      {
        key: makeDraftKey(),
        distanceId: defaultDist,
        genderGroup: "All",
        rank: String(nextRank),
        title: `Giải Hạng ${nextRank}`,
        cashAmount: "1000000",
        itemReward: "",
      },
    ]);
  };

  const handleSaveTiers = async () => {
    const payload: SavePrizeTierInput[] = [];
    for (let i = 0; i < tiers.length; i++) {
      const row = tiers[i];
      const rank = Number.parseInt(row.rank, 10);
      const cash = Number(row.cashAmount.replace(/[^\d]/g, "")) || 0;
      const title = row.title.trim();
      const itemReward = row.itemReward.trim() || null;
      if (!title) {
        toastError(`Dòng #${i + 1}: Vui lòng nhập tên hạng mục giải thưởng.`);
        return;
      }
      if (!Number.isFinite(rank) || rank < 1 || rank > 100) {
        toastError(`Dòng #${i + 1}: Hạng phải từ 1 đến 100.`);
        return;
      }
      if (cash === 0 && !itemReward) {
        toastError(
          `Dòng #${i + 1}: Cần nhập số tiền thưởng hoặc hiện vật đi kèm.`,
        );
        return;
      }
      payload.push({
        distanceId: row.distanceId === "all" ? null : row.distanceId,
        genderGroup: row.genderGroup,
        rank,
        title,
        cashAmount: cash,
        itemReward,
      });
    }

    setSavingTiers(true);
    try {
      await saveOrganizerPrizeTiers(eventId, payload);
      toastSuccess("Đã lưu cơ cấu giải thưởng.");
      reloadTiers();
      reloadAwards();
    } catch (e) {
      toastError(getApiErrorMessage(e, "Lưu cơ cấu giải thưởng thất bại."));
    } finally {
      setSavingTiers(false);
    }
  };

  const openSuggestDialog = async () => {
    setSuggestOpen(true);
    setSuggestLoading(true);
    try {
      const list = await suggestOrganizerPrizeAwards(eventId);
      setSuggestions(list);
      const defaultSelected = new Set<string>();
      for (const s of list) {
        if (!s.alreadyAwarded) {
          defaultSelected.add(`${s.prizeTierId ?? "custom"}:${s.registrationId}`);
        }
      }
      setSelectedSuggestKeys(defaultSelected);
    } catch (e) {
      toastError(
        getApiErrorMessage(e, "Không tải được đề xuất từ bảng xếp hạng."),
      );
      setSuggestions([]);
    } finally {
      setSuggestLoading(false);
    }
  };

  const handleConfirmGrant = async () => {
    const picked = suggestions.filter(
      (s) =>
        !s.alreadyAwarded &&
        selectedSuggestKeys.has(
          `${s.prizeTierId ?? "custom"}:${s.registrationId}`,
        ),
    );
    if (!picked.length) {
      toastError("Vui lòng chọn ít nhất 1 VĐV chưa được trao giải.");
      return;
    }

    setGranting(true);
    try {
      await grantOrganizerPrizeAwards(
        eventId,
        picked.map((s) => ({
          prizeTierId: s.prizeTierId,
          distanceId: s.distanceId,
          registrationId: s.registrationId,
          rank: s.rank,
          prizeTitle: s.prizeTitle,
          cashAmount: s.cashAmount,
          itemReward: s.itemReward,
        })),
      );
      toastSuccess(
        `Đã chốt trao giải cho ${picked.length} VĐV và gửi email thông báo.`,
      );
      setSuggestOpen(false);
      reloadAwards();
    } catch (e) {
      toastError(getApiErrorMessage(e, "Chốt trao giải thất bại."));
    } finally {
      setGranting(false);
    }
  };

  const openPayDialog = (award: EventPrizeAwardDto) => {
    setPayTarget(award);
    setPayMethod(award.cashAmount > 0 ? "bank_transfer" : "in_kind");
    setPayRef("");
    setPayReceiptUrl("");
    setPayNote("");
  };

  const handleUploadReceipt = async (file: File | null) => {
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const uploaded = await uploadHealthCert(file);
      setPayReceiptUrl(uploaded.fileUrl);
      toastSuccess("Đã tải lên ảnh biên lai.");
    } catch (e) {
      toastError(getApiErrorMessage(e, "Tải biên lai thất bại."));
    } finally {
      setUploadingReceipt(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!payTarget) return;
    setMarkingPaid(true);
    try {
      await markOrganizerPrizeAwardPaid(eventId, payTarget.id, {
        paymentMethod: payMethod,
        transferReference: payRef.trim() || undefined,
        receiptUrl: payReceiptUrl.trim() || undefined,
        note: payNote.trim() || undefined,
      });
      toastSuccess(
        `Đã xác nhận chi thưởng cho ${payTarget.runnerName} và gửi thông báo.`,
      );
      setPayTarget(null);
      reloadAwards();
    } catch (e) {
      toastError(getApiErrorMessage(e, "Xác nhận chi thưởng thất bại."));
    } finally {
      setMarkingPaid(false);
    }
  };

  const handleCancelAward = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await cancelOrganizerPrizeAward(
        eventId,
        cancelTarget.id,
        cancelReason.trim() || undefined,
      );
      toastSuccess("Đã hủy suất trao giải.");
      setCancelTarget(null);
      setCancelReason("");
      reloadAwards();
    } catch (e) {
      toastError(getApiErrorMessage(e, "Hủy suất trao giải thất bại."));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* ─── KPI Tổng quan Tiền ra trao giải ─── */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Quỹ thưởng dự kiến
            </p>
            <p className="mt-1 text-xl font-extrabold text-foreground tabular-nums">
              {formatPrice(summary?.plannedBudget ?? plannedTotalDraft)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.tierCount ?? tiers.length} hạng mục đã cấu hình
            </p>
          </CardContent>
        </Card>
        <Card className="shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Tổng tiền đã chốt trao
            </p>
            <p className="mt-1 text-xl font-extrabold text-orange-600 tabular-nums">
              {formatPrice(summary?.awardedTotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {summary?.awardCount ?? 0} suất trao giải đang hiệu lực
            </p>
          </CardContent>
        </Card>
        <Card className="border-emerald-200 bg-emerald-50/40 shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Tiền ra · Đã chi thưởng
            </p>
            <p className="mt-1 text-xl font-extrabold text-emerald-700 tabular-nums">
              {formatPrice(summary?.paidTotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-emerald-800/80">
              {(summary?.paidCount ?? 0) + (summary?.confirmedCount ?? 0)} suất đã chi
              {summary?.confirmedCount
                ? ` (${summary.confirmedCount} VĐV đã xác nhận)`
                : ""}
            </p>
          </CardContent>
        </Card>
        <Card className="border-amber-200 bg-amber-50/40 shadow-none">
          <CardContent className="p-4">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Còn phải chi trả
            </p>
            <p className="mt-1 text-xl font-extrabold text-amber-800 tabular-nums">
              {formatPrice(summary?.pendingPayTotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-amber-900/80">
              {summary?.bankSubmittedCount ?? 0} VĐV đã gửi STK chờ chuyển
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ─── KHỐI 1: CƠ CẤU GIẢI THƯỞNG ─── */}
      <Card className="shadow-none">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Gift className="size-4 text-orange-600" />
              1. Cơ cấu giải thưởng &amp; Định mức tiền thưởng
            </CardTitle>
            <CardDescription>
              Thiết lập tiền thưởng (VND) và hiện vật theo từng cự ly, giới tính và thứ hạng. Khoản chi trao giải thực hiện ngoài cổng thanh toán và được thống kê vào chi phí giải trên Ví BTC.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={addTierRow}
            >
              <Plus className="size-4" />
              Thêm hạng mục
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={savingTiers}
              onClick={() => void handleSaveTiers()}
              className="bg-orange-600 text-white hover:bg-orange-700"
            >
              {savingTiers ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              Lưu cơ cấu
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {loadingTiers ? (
            <div className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-orange-500" />
              Đang tải cơ cấu giải thưởng…
            </div>
          ) : tiers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Chưa có hạng mục giải thưởng nào. Bấm{" "}
              <strong className="text-foreground">Thêm hạng mục</strong> để khai báo Top 1, 2, 3 và số tiền thưởng cho từng cự ly.
            </div>
          ) : (
            <div className="space-y-2.5">
              {tiers.map((row, idx) => (
                <div
                  key={row.key}
                  className="grid gap-2.5 rounded-xl border border-border/80 bg-muted/20 p-3 md:grid-cols-12 md:items-end"
                >
                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-[11px] text-muted-foreground">
                      Cự ly
                    </Label>
                    <Select
                      value={row.distanceId}
                      onValueChange={(v) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, distanceId: v } : x,
                          ),
                        )
                      }
                    >
                      <SelectTrigger className="h-9 bg-background text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">Toàn giải</SelectItem>
                        {distances.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name} ({d.distanceKm}km)
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-[11px] text-muted-foreground">
                      Nhóm
                    </Label>
                    <Select
                      value={row.genderGroup}
                      onValueChange={(v) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? { ...x, genderGroup: v as PrizeGenderGroup }
                              : x,
                          ),
                        )
                      }
                    >
                      <SelectTrigger className="h-9 bg-background text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="All">Chung (Nam &amp; Nữ)</SelectItem>
                        <SelectItem value="Male">Nam</SelectItem>
                        <SelectItem value="Female">Nữ</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1 md:col-span-1">
                    <Label className="text-[11px] text-muted-foreground">
                      Hạng
                    </Label>
                    <Input
                      type="number"
                      min={1}
                      max={100}
                      value={row.rank}
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, rank: e.target.value } : x,
                          ),
                        )
                      }
                      className="h-9 bg-background text-xs"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-3">
                    <Label className="text-[11px] text-muted-foreground">
                      Tên giải thưởng
                    </Label>
                    <Input
                      value={row.title}
                      maxLength={150}
                      placeholder="VD: Giải Nhất 21K Nam"
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx ? { ...x, title: e.target.value } : x,
                          ),
                        )
                      }
                      className="h-9 bg-background text-xs"
                    />
                  </div>

                  <div className="space-y-1 md:col-span-2">
                    <Label className="text-[11px] text-muted-foreground">
                      Tiền thưởng (VND)
                    </Label>
                    <Input
                      inputMode="numeric"
                      value={row.cashAmount}
                      placeholder="0"
                      onChange={(e) =>
                        setTiers((prev) =>
                          prev.map((x, i) =>
                            i === idx
                              ? {
                                  ...x,
                                  cashAmount: e.target.value.replace(
                                    /[^\d]/g,
                                    "",
                                  ),
                                }
                              : x,
                          ),
                        )
                      }
                      className="h-9 bg-background text-xs tabular-nums"
                    />
                  </div>

                  <div className="flex items-end gap-1.5 md:col-span-2">
                    <div className="min-w-0 flex-1 space-y-1">
                      <Label className="text-[11px] text-muted-foreground">
                        Hiện vật (tùy chọn)
                      </Label>
                      <Input
                        value={row.itemReward}
                        maxLength={300}
                        placeholder="Cúp, đồng hồ…"
                        onChange={(e) =>
                          setTiers((prev) =>
                            prev.map((x, i) =>
                              i === idx
                                ? { ...x, itemReward: e.target.value }
                                : x,
                            ),
                          )
                        }
                        className="h-9 bg-background text-xs"
                      />
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() =>
                        setTiers((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Xóa hạng mục"
                      className="shrink-0 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-end pt-1 text-xs text-muted-foreground">
                Tổng tiền thưởng theo cấu hình đang sửa:{" "}
                <strong className="ml-1.5 text-sm text-orange-600 tabular-nums">
                  {formatPrice(plannedTotalDraft)}
                </strong>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ─── KHỐI 2: DANH SÁCH TRAO GIẢI & XÁC NHẬN CHI THƯỞNG ─── */}
      <Card className="overflow-hidden shadow-none">
        <CardHeader className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Award className="size-4 text-orange-600" />
                2. Danh sách nhận giải &amp; Trạng thái chi thưởng
              </CardTitle>
              <CardDescription>
                Chốt người đạt giải từ BXH để hệ thống gửi thông báo + yêu cầu nhập STK cho VĐV, sau đó xác nhận khi BTC hoàn tất chuyển khoản/trao thưởng ngoài.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => reloadAwards()}
                disabled={loadingAwards}
              >
                <RefreshCw
                  className={`size-3.5 ${loadingAwards ? "animate-spin" : ""}`}
                />
                Làm mới
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => void openSuggestDialog()}
                className="bg-gradient-to-r from-orange-500 to-red-600 text-white"
              >
                <Sparkles className="size-4" />
                Đề xuất &amp; Chốt từ BXH
              </Button>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Cự ly</Label>
              <Select
                value={distanceFilter}
                onValueChange={(v) => {
                  setDistanceFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-44">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả cự ly</SelectItem>
                  {distances.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Trạng thái</Label>
              <Select
                value={statusFilter}
                onValueChange={(v) => {
                  setStatusFilter(v);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-52">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tất cả trạng thái</SelectItem>
                  <SelectItem value="awarded">Chờ VĐV nhập STK</SelectItem>
                  <SelectItem value="bank_submitted">
                    Đã có STK · Chờ chi
                  </SelectItem>
                  <SelectItem value="paid">BTC đã chi thưởng</SelectItem>
                  <SelectItem value="confirmed">VĐV đã xác nhận nhận</SelectItem>
                  <SelectItem value="cancelled">Đã hủy</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSearchQuery(searchInput.trim());
                setPage(1);
              }}
              className="flex min-w-52 flex-1 items-end gap-2"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <Label className="text-xs text-muted-foreground">
                  Tìm VĐV / BIB / Giải thưởng
                </Label>
                <Input
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Nhập tên VĐV hoặc số BIB…"
                />
              </div>
              <Button type="submit" variant="outline" size="sm" className="h-9">
                <Search className="size-4" />
                Tìm
              </Button>
            </form>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loadingAwards ? (
            <div className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-orange-500" />
              Đang tải danh sách trao giải…
            </div>
          ) : awards.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              Chưa có bản ghi trao giải nào. Sau khi lưu cơ cấu giải thưởng và có VĐV hoàn thành trên BXH, bấm{" "}
              <strong className="text-foreground">Đề xuất &amp; Chốt từ BXH</strong>.
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableHead className="pl-6">VĐV / BIB</TableHead>
                      <TableHead>Giải thưởng &amp; Cự ly</TableHead>
                      <TableHead className="text-right">Tiền thưởng</TableHead>
                      <TableHead>TK nhận thưởng (VĐV)</TableHead>
                      <TableHead>Trạng thái</TableHead>
                      <TableHead className="pr-6 text-right">Thao tác</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {awards.map((award) => {
                      const meta = prizeStatusMeta(award.status);
                      const canPay =
                        award.status === "awarded" ||
                        award.status === "bank_submitted";
                      return (
                        <TableRow key={award.id}>
                          <TableCell className="pl-6 py-4">
                            <div className="font-semibold text-foreground">
                              {award.runnerName}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              BIB {award.bibNumber || "—"} · {award.runnerEmail}
                            </div>
                          </TableCell>
                          <TableCell className="whitespace-normal">
                            <div className="font-medium text-foreground">
                              {award.prizeTitle}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {award.distanceName} · Hạng #{award.rank}
                              {award.itemReward ? ` · ${award.itemReward}` : ""}
                            </div>
                          </TableCell>
                          <TableCell className="text-right font-bold text-orange-600 tabular-nums">
                            {award.cashAmount > 0
                              ? formatPrice(award.cashAmount)
                              : "Hiện vật"}
                          </TableCell>
                          <TableCell className="max-w-56 whitespace-normal text-xs">
                            {award.bankAccountNumber ? (
                              <div className="space-y-0.5">
                                <div className="font-semibold text-foreground">
                                  {award.bankName}
                                </div>
                                <div className="font-mono text-foreground">
                                  {award.bankAccountNumber}
                                </div>
                                <div className="text-muted-foreground">
                                  {award.bankAccountHolder}
                                </div>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">
                                Chưa cập nhật STK
                              </span>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`rounded-full font-medium ${meta.badgeClass}`}
                            >
                              {meta.label}
                            </Badge>
                            {award.paidAtUtc ? (
                              <div className="mt-1 text-[11px] text-muted-foreground">
                                Chi lúc {formatDateTime(award.paidAtUtc)}
                                {award.transferReference
                                  ? ` · Mã ${award.transferReference}`
                                  : ""}
                              </div>
                            ) : null}
                            {award.receiptUrl ? (
                              <a
                                href={award.receiptUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:underline"
                              >
                                Xem biên lai
                                <ExternalLink className="size-3" />
                              </a>
                            ) : null}
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <div className="flex justify-end gap-1.5">
                              {canPay ? (
                                <>
                                  <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => openPayDialog(award)}
                                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                                  >
                                    <Banknote className="size-3.5" />
                                    Xác nhận đã chi
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => {
                                      setCancelTarget(award);
                                      setCancelReason("");
                                    }}
                                    className="text-muted-foreground hover:text-destructive"
                                  >
                                    <XCircle className="size-4" />
                                  </Button>
                                </>
                              ) : award.status === "confirmed" ? (
                                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                                  <CheckCircle2 className="size-4" />
                                  Hoàn tất
                                </span>
                              ) : (
                                <span className="text-xs text-muted-foreground">
                                  {prizePaymentMethodLabel(award.paymentMethod)}
                                </span>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>
              <ComplaintPagination
                page={page}
                pageSize={10}
                totalCount={totalAwards}
                onChange={setPage}
                itemLabel="suất trao giải"
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* ─── DIALOG ĐỀ XUẤT TỪ BXH ─── */}
      <Dialog open={suggestOpen} onOpenChange={setSuggestOpen}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Đề xuất VĐV đạt giải từ Bảng xếp hạng</DialogTitle>
            <DialogDescription>
              Hệ thống tự khớp các VĐV đã hoàn thành hợp lệ (Finished) theo cơ cấu giải thưởng bạn đã lưu. Sau khi chốt, VĐV sẽ nhận email thông báo số tiền thưởng và hướng dẫn nhập STK.
            </DialogDescription>
          </DialogHeader>

          {suggestLoading ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="size-5 animate-spin text-orange-500" />
              Đang đối chiếu bảng xếp hạng…
            </div>
          ) : suggestions.length === 0 ? (
            <div className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Chưa tìm thấy VĐV nào khớp cơ cấu giải thưởng. Hãy kiểm tra bạn đã lưu{" "}
              <strong className="text-foreground">Cơ cấu giải thưởng</strong> và đã có VĐV hoàn thành trên bảng xếp hạng.
            </div>
          ) : (
            <div className="space-y-2">
              {suggestions.map((s) => {
                const key = `${s.prizeTierId ?? "custom"}:${s.registrationId}`;
                const checked = selectedSuggestKeys.has(key);
                return (
                  <label
                    key={key}
                    className={`flex items-start gap-3 rounded-xl border p-3 text-sm ${
                      s.alreadyAwarded
                        ? "border-border bg-muted/40 opacity-70"
                        : checked
                          ? "border-orange-400 bg-orange-50/50"
                          : "border-border bg-background"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={s.alreadyAwarded}
                      checked={checked}
                      onChange={(e) => {
                        setSelectedSuggestKeys((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(key);
                          else next.delete(key);
                          return next;
                        });
                      }}
                      className="mt-1 size-4 accent-orange-600"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {s.prizeTitle} · Hạng #{s.rank} ({s.distanceName})
                        </span>
                        <span className="font-bold text-orange-600 tabular-nums">
                          {s.cashAmount > 0
                            ? formatPrice(s.cashAmount)
                            : "Hiện vật"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {s.runnerName} · BIB {s.bibNumber || "—"} · Thành tích{" "}
                        {formatResultDuration(s.resultSeconds)}
                        {s.itemReward ? ` · Hiện vật: ${s.itemReward}` : ""}
                      </div>
                      {s.alreadyAwarded ? (
                        <span className="mt-1 inline-block text-[11px] font-semibold text-emerald-700">
                          Đã chốt trao giải trước đó
                        </span>
                      ) : null}
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setSuggestOpen(false)}
            >
              Đóng
            </Button>
            <Button
              type="button"
              disabled={granting || selectedSuggestKeys.size === 0}
              onClick={() => void handleConfirmGrant()}
              className="bg-orange-600 text-white hover:bg-orange-700"
            >
              {granting ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Award className="size-4" />
              )}
              Chốt trao giải ({selectedSuggestKeys.size})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG XÁC NHẬN ĐÃ CHI THƯỞNG ─── */}
      <Dialog
        open={Boolean(payTarget)}
        onOpenChange={(open) => !open && !markingPaid && setPayTarget(null)}
      >
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Xác nhận đã chi trả giải thưởng</DialogTitle>
            <DialogDescription>
              {payTarget
                ? `${payTarget.runnerName} (BIB ${payTarget.bibNumber || "—"}) · ${payTarget.prizeTitle} · ${formatPrice(payTarget.cashAmount)}`
                : ""}
            </DialogDescription>
          </DialogHeader>

          {payTarget?.bankAccountNumber ? (
            <div className="rounded-xl border border-sky-200 bg-sky-50/70 p-3 text-xs">
              <p className="font-bold text-sky-900">
                Thông tin TK nhận thưởng VĐV đã gửi:
              </p>
              <p className="mt-1 text-foreground">
                {payTarget.bankName} —{" "}
                <strong className="font-mono">
                  {payTarget.bankAccountNumber}
                </strong>{" "}
                — {payTarget.bankAccountHolder}
              </p>
              {payTarget.bankNote ? (
                <p className="mt-0.5 text-muted-foreground">
                  Ghi chú VĐV: {payTarget.bankNote}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Hình thức trao thưởng</Label>
              <Select
                value={payMethod}
                onValueChange={(v) => setPayMethod(v as PrizePaymentMethod)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">
                    Chuyển khoản ngân hàng (ngoài hệ thống)
                  </SelectItem>
                  <SelectItem value="cash">Trao tiền mặt trực tiếp</SelectItem>
                  <SelectItem value="in_kind">Chỉ trao hiện vật</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prize-pay-ref">
                Mã giao dịch / Số chứng từ (tùy chọn)
              </Label>
              <Input
                id="prize-pay-ref"
                value={payRef}
                maxLength={120}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="VD: FT261203123456"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prize-pay-receipt">
                Ảnh / Link biên lai chuyển khoản (khuyến nghị)
              </Label>
              <div className="flex gap-2">
                <Input
                  id="prize-pay-receipt"
                  value={payReceiptUrl}
                  onChange={(e) => setPayReceiptUrl(e.target.value)}
                  placeholder="https://... hoặc bấm tải ảnh lên"
                />
                <label className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-semibold hover:bg-muted">
                  {uploadingReceipt ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Upload className="size-3.5" />
                  )}
                  Tải ảnh
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    className="sr-only"
                    disabled={uploadingReceipt}
                    onChange={(e) =>
                      void handleUploadReceipt(e.target.files?.[0] ?? null)
                    }
                  />
                </label>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prize-pay-note">Ghi chú gửi VĐV (tùy chọn)</Label>
              <Textarea
                id="prize-pay-note"
                rows={3}
                maxLength={500}
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="VD: BTC đã chuyển khoản thưởng vào STK Vietcombank..."
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={markingPaid}
              onClick={() => setPayTarget(null)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              disabled={markingPaid || uploadingReceipt}
              onClick={() => void handleMarkPaid()}
              className="bg-emerald-600 text-white hover:bg-emerald-700"
            >
              {markingPaid ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <CheckCircle2 className="size-4" />
              )}
              Xác nhận đã chi &amp; báo VĐV
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG HỦY SUẤT THƯỞNG ─── */}
      <Dialog
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => !open && !cancelling && setCancelTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Hủy suất trao giải?</DialogTitle>
            <DialogDescription>
              Hủy suất thưởng {cancelTarget?.prizeTitle} của{" "}
              {cancelTarget?.runnerName}. Chỉ thực hiện được khi chưa chi trả.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="prize-cancel-reason">Lý do hủy</Label>
            <Textarea
              id="prize-cancel-reason"
              rows={3}
              maxLength={500}
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              placeholder="VD: VĐV bị DQ sau khi xử lý khiếu nại..."
            />
          </div>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={cancelling}
              onClick={() => setCancelTarget(null)}
            >
              Đóng
            </Button>
            <Button
              type="button"
              variant="destructive"
              disabled={cancelling}
              onClick={() => void handleCancelAward()}
            >
              {cancelling ? (
                <Loader2 className="size-4 animate-spin" />
              ) : null}
              Xác nhận hủy
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
