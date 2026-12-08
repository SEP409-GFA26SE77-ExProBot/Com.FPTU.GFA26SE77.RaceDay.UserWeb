"use client";

import Link from "next/link";
import { Suspense, useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Tabs } from "radix-ui";
import {
  ArrowUpRight,
  CalendarDays,
  Camera,
  Eye,
  LogIn,
  MessageSquareText,
  X,
} from "lucide-react";
import { getMyComplaints } from "@/api/complaints";
import { getRecentJoinedEvents } from "@/api/disputes";
import { getEvents, getMyRegistrations } from "@/api/events";
import { listMyPhotoDisputesPaged } from "@/api/photos";
import {
  COMPLAINT_STATUSES,
  type ComplaintCategory,
  type ComplaintStatus,
} from "@/dto/complaint.dto";
import type { PhotoDisputeDto } from "@/dto/photo.dto";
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
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
import ComplaintCategoryBadge from "@/components/complaints/ComplaintCategoryBadge";
import ComplaintStatusBadge from "@/components/complaints/ComplaintStatusBadge";
import ComplaintPagination from "@/components/complaints/ComplaintPagination";
import {
  ComplaintEmpty,
  ComplaintError,
  ComplaintLoading,
} from "@/components/complaints/ComplaintFeedback";
import { useComplaintResource } from "@/components/complaints/use-complaint-resource";
import ZoomablePhoto from "@/components/photos/ZoomablePhoto";
import {
  COMPLAINT_CATEGORY_OPTIONS,
  complaintDetailHref,
  formatComplaintDate,
} from "@/lib/complaints";
import { mediaDisplayUrl } from "@/lib/media-url";
import { PAGE_SHELL_NARROW } from "@/lib/page-shell";
import { useAuthStore } from "@/stores/auth-store";

function photoDisputeStatusBadge(status: string) {
  switch ((status || "").toLowerCase()) {
    case "approved":
      return {
        label: "Đã duyệt",
        cls: "border-emerald-200 bg-emerald-50 text-emerald-800",
      };
    case "rejected":
      return {
        label: "Từ chối",
        cls: "border-red-200 bg-red-50 text-red-700",
      };
    default:
      return {
        label: "Chờ Photographer xử lý",
        cls: "border-amber-200 bg-amber-50 text-amber-900",
      };
  }
}

export default function DisputesPage() {
  return (
    <Suspense fallback={<ComplaintLoading />}>
      <DisputesGate />
    </Suspense>
  );
}

function DisputesGate() {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.isInitialized);
  if (!initialized) return <ComplaintLoading />;
  if (!user)
    return (
      <div className={`${PAGE_SHELL_NARROW} py-12`}>
        <Card>
          <CardHeader>
            <CardTitle>Đăng nhập để xem khiếu nại</CardTitle>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/login?from=/disputes">
                <LogIn />
                Đăng nhập
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  return <RunnerComplaints key={user.id} />;
}

function RunnerComplaints() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const activeTab = searchParams.get("tab") === "photo" ? "photo" : "event";

  // Tab 1: Event complaints (to Organizer)
  const [page, setPage] = useState(1);
  const [eventPage, setEventPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState<ComplaintStatus | "all">(
    "all",
  );
  const [categoryFilter, setCategoryFilter] = useState<
    ComplaintCategory | "all"
  >("all");

  // Tab 2: Photo disputes (to Photographer)
  const [photoPage, setPhotoPage] = useState(1);
  const [photoStatus, setPhotoStatus] = useState<string>("all");
  const [photoKind, setPhotoKind] = useState<string>("all");
  const [previewDispute, setPreviewDispute] = useState<PhotoDisputeDto | null>(
    null,
  );

  const fetchList = useCallback(
    () =>
      getMyComplaints(page, 10, {
        status: statusFilter === "all" ? null : statusFilter,
        category: categoryFilter === "all" ? null : categoryFilter,
      }),
    [page, statusFilter, categoryFilter],
  );
  const fetchRecent = useCallback(
    () => getRecentJoinedEvents(eventPage, 4),
    [eventPage],
  );
  const fetchPhotoDisputes = useCallback(
    () =>
      listMyPhotoDisputesPaged({
        status: photoStatus === "all" ? null : photoStatus,
        kind: photoKind === "all" ? null : photoKind,
        page: photoPage,
        pageSize: 10,
      }),
    [photoPage, photoStatus, photoKind],
  );

  const list = useComplaintResource(
    `mine:${page}:${statusFilter}:${categoryFilter}`,
    fetchList,
  );
  const recent = useComplaintResource(`recent:${eventPage}`, fetchRecent);
  const registrations = useComplaintResource(
    "registrations",
    getMyRegistrations,
  );
  const photoList = useComplaintResource(
    `photo-disputes:${photoPage}:${photoStatus}:${photoKind}`,
    fetchPhotoDisputes,
  );
  const publicEvents = useComplaintResource("public-events-map", getEvents);

  const eventNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of registrations.data ?? []) {
      if (r.eventId && r.eventName) map.set(r.eventId, r.eventName);
    }
    for (const e of publicEvents.data ?? []) {
      if (e.id && e.name && !map.has(e.id)) map.set(e.id, e.name);
    }
    return map;
  }, [registrations.data, publicEvents.data]);

  const changeTab = (next: string) => {
    const qs = new URLSearchParams(searchParams.toString());
    if (next === "photo") qs.set("tab", "photo");
    else qs.delete("tab");
    const q = qs.toString();
    router.replace(q ? `/disputes?${q}` : "/disputes", { scroll: false });
  };

  const eventFiltered = statusFilter !== "all" || categoryFilter !== "all";
  const photoFiltered = photoStatus !== "all" || photoKind !== "all";

  return (
    <div className={`${PAGE_SHELL_NARROW} space-y-6 py-8`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
            <MessageSquareText className="size-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-600">
              Hỗ trợ vận động viên
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">
              Khiếu nại của tôi
            </h1>
          </div>
        </div>
      </div>

      <Tabs.Root value={activeTab} onValueChange={changeTab} className="space-y-6">
        <Tabs.List
          aria-label="Phân loại khiếu nại"
          className="flex flex-wrap gap-2 border-b border-border pb-2"
        >
          <Tabs.Trigger
            value="event"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-orange-600 data-[state=active]:bg-orange-500/15 data-[state=active]:text-orange-700"
          >
            <MessageSquareText className="size-4" aria-hidden="true" />
            Khiếu nại giải (BTC)
            {list.data ? (
              <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs font-bold tabular-nums">
                {list.data.totalCount}
              </span>
            ) : null}
          </Tabs.Trigger>
          <Tabs.Trigger
            value="photo"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-muted-foreground transition hover:bg-muted focus-visible:outline-2 focus-visible:outline-orange-600 data-[state=active]:bg-orange-500/15 data-[state=active]:text-orange-700"
          >
            <Camera className="size-4" aria-hidden="true" />
            Khiếu nại ảnh (Photographer)
            {photoList.data ? (
              <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs font-bold tabular-nums">
                {photoList.data.totalCount}
              </span>
            ) : null}
          </Tabs.Trigger>
        </Tabs.List>

        {/* ─── TAB 1: KHIẾU NẠI GIẢI (GỬI BTC) ─── */}
        <Tabs.Content value="event" className="space-y-7 focus-visible:outline-none">
          <Card className="overflow-hidden shadow-none">
            <CardHeader className="space-y-4">
              <div>
                <CardTitle>Danh sách khiếu nại gửi Ban tổ chức</CardTitle>
                <CardDescription>
                  Chọn tiêu đề để xem nội dung biểu mẫu và phản hồi từ Ban tổ chức.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="runner-complaint-category"
                    className="text-xs text-muted-foreground"
                  >
                    Loại khiếu nại
                  </Label>
                  <Select
                    value={categoryFilter}
                    onValueChange={(value) => {
                      setCategoryFilter(value as ComplaintCategory | "all");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      id="runner-complaint-category"
                      className="w-52"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả loại</SelectItem>
                      {COMPLAINT_CATEGORY_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="runner-complaint-status"
                    className="text-xs text-muted-foreground"
                  >
                    Trạng thái
                  </Label>
                  <Select
                    value={statusFilter}
                    onValueChange={(value) => {
                      setStatusFilter(value as ComplaintStatus | "all");
                      setPage(1);
                    }}
                  >
                    <SelectTrigger
                      id="runner-complaint-status"
                      className="w-44"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả trạng thái</SelectItem>
                      {COMPLAINT_STATUSES.map((st) => (
                        <SelectItem key={st} value={st}>
                          {st === "Pending"
                            ? "Chờ xử lý"
                            : st === "Accepted"
                              ? "Chấp nhận"
                              : "Từ chối"}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {eventFiltered && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setCategoryFilter("all");
                      setStatusFilter("all");
                      setPage(1);
                    }}
                  >
                    <X className="size-4" />
                    Xóa bộ lọc
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {list.loading ? (
                <ComplaintLoading />
              ) : list.error ? (
                <div className="p-5">
                  <ComplaintError message={list.error} onRetry={list.reload} />
                </div>
              ) : !list.data?.items.length ? (
                <ComplaintEmpty
                  message={
                    eventFiltered
                      ? "Không có khiếu nại nào khớp với bộ lọc hiện tại."
                      : "Các khiếu nại gửi tới Ban tổ chức sẽ xuất hiện tại đây."
                  }
                />
              ) : (
                <>
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50 hover:bg-muted/50">
                        <TableHead className="pl-6">Loại</TableHead>
                        <TableHead>Giải chạy</TableHead>
                        <TableHead>Tiêu đề</TableHead>
                        <TableHead className="pr-6 text-right">
                          Trạng thái
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {list.data.items.map((complaint) => (
                        <TableRow key={complaint.id}>
                          <TableCell className="pl-6 py-4">
                            <ComplaintCategoryBadge
                              category={complaint.category}
                              compact
                            />
                          </TableCell>
                          <TableCell className="max-w-56 whitespace-normal py-4 text-muted-foreground">
                            <div>{complaint.eventName}</div>
                            <div className="text-xs opacity-80">
                              {complaint.distanceName}
                            </div>
                          </TableCell>
                          <TableCell className="min-w-48 whitespace-normal font-medium">
                            <Link
                              href={complaintDetailHref(complaint.id)}
                              className="inline-flex items-center gap-2 hover:text-orange-600 hover:underline"
                            >
                              {complaint.title}
                              <ArrowUpRight className="size-3.5 shrink-0" />
                            </Link>
                            <div className="mt-1 text-xs font-normal text-muted-foreground">
                              {formatComplaintDate(complaint.createdAtUtc)}
                            </div>
                          </TableCell>
                          <TableCell className="pr-6 text-right">
                            <ComplaintStatusBadge status={complaint.status} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <ComplaintPagination
                    page={page}
                    pageSize={10}
                    totalCount={list.data.totalCount}
                    onChange={setPage}
                  />
                </>
              )}
            </CardContent>
          </Card>

          <section className="space-y-4" aria-labelledby="recent-events-heading">
            <div>
              <h2 id="recent-events-heading" className="text-lg font-semibold">
                Gửi khiếu nại mới tới Ban tổ chức
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Chọn cự ly của giải bạn đã tham gia trong 1 tháng gần đây, sau đó chọn loại biểu mẫu phù hợp (Kết quả, BIB/Kit, Đường chạy, Giải thưởng…).
              </p>
            </div>
            {recent.loading || registrations.loading ? (
              <ComplaintLoading />
            ) : recent.error || registrations.error ? (
              <ComplaintError
                message={
                  recent.error ||
                  registrations.error ||
                  "Không tải được các giải đã tham gia."
                }
                onRetry={() => {
                  recent.reload();
                  registrations.reload();
                }}
              />
            ) : !recent.data?.items.length ? (
              <Card className="shadow-none">
                <CardContent className="pt-6 text-sm text-muted-foreground">
                  Bạn chưa có đăng ký đã xác nhận hoặc đã hoàn thành cho giải diễn
                  ra trong 1 tháng gần đây.{" "}
                  <Button variant="link" asChild>
                    <Link href="/registered-events">Xem giải đã đăng ký</Link>
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-2">
                  {recent.data.items.map((event) => {
                    const owned = (registrations.data ?? []).filter(
                      (registration) =>
                        registration.eventId === event.id &&
                        ["confirmed", "finished"].includes(
                          registration.status.toLowerCase(),
                        ),
                    );
                    return (
                      <Card key={event.id} className="shadow-none">
                        <CardHeader className="pb-3">
                          <CardTitle className="text-base leading-snug">
                            {event.name}
                          </CardTitle>
                          <CardDescription>{event.location}</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                          <p className="flex items-center gap-2 text-xs text-muted-foreground">
                            <CalendarDays className="size-3.5" />
                            {new Date(
                              `${event.date}T00:00:00`,
                            ).toLocaleDateString("vi-VN")}
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {owned.map((registration) => (
                              <Button
                                key={registration.id}
                                variant="outline"
                                size="sm"
                                asChild
                              >
                                <Link
                                  href={`/dispute/${event.id}?distanceId=${registration.distanceId}`}
                                >
                                  Chọn form ·{" "}
                                  {registration.distanceName ||
                                    `${registration.distanceKm ?? ""} km`}
                                  <ArrowUpRight />
                                </Link>
                              </Button>
                            ))}
                          </div>
                          {!owned.length && (
                            <p className="text-xs text-muted-foreground">
                              Không có đăng ký phù hợp để gửi khiếu nại.
                            </p>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
                <ComplaintPagination
                  page={eventPage}
                  pageSize={4}
                  totalCount={recent.data.totalCount}
                  onChange={setEventPage}
                  itemLabel="giải chạy"
                />
              </>
            )}
          </section>
        </Tabs.Content>

        {/* ─── TAB 2: KHIẾU NẠI ẢNH (GỬI PHOTOGRAPHER) ─── */}
        <Tabs.Content value="photo" className="space-y-5 focus-visible:outline-none">
          <Card className="overflow-hidden shadow-none">
            <CardHeader className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <CardTitle>Khiếu nại ảnh &amp; Phản hồi từ Photographer</CardTitle>
                  <CardDescription>
                    Theo dõi các yêu cầu sửa BIB gắn nhầm hoặc yêu cầu gỡ ảnh riêng tư và phản hồi từ đội ngũ nhiếp ảnh.
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" asChild>
                  <Link href="/photos">
                    <Camera className="size-4" />
                    Mở trang Tìm ảnh
                  </Link>
                </Button>
              </div>

              <div className="flex flex-wrap items-end gap-3">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="photo-dispute-kind"
                    className="text-xs text-muted-foreground"
                  >
                    Loại yêu cầu
                  </Label>
                  <Select
                    value={photoKind}
                    onValueChange={(value) => {
                      setPhotoKind(value);
                      setPhotoPage(1);
                    }}
                  >
                    <SelectTrigger id="photo-dispute-kind" className="w-52">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả loại</SelectItem>
                      <SelectItem value="wrong-tag">Báo gắn sai BIB</SelectItem>
                      <SelectItem value="removal">Yêu cầu gỡ ảnh riêng tư</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="photo-dispute-status"
                    className="text-xs text-muted-foreground"
                  >
                    Trạng thái
                  </Label>
                  <Select
                    value={photoStatus}
                    onValueChange={(value) => {
                      setPhotoStatus(value);
                      setPhotoPage(1);
                    }}
                  >
                    <SelectTrigger id="photo-dispute-status" className="w-44">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Tất cả trạng thái</SelectItem>
                      <SelectItem value="open">Chờ xử lý</SelectItem>
                      <SelectItem value="approved">Đã duyệt</SelectItem>
                      <SelectItem value="rejected">Từ chối</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {photoFiltered && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setPhotoKind("all");
                      setPhotoStatus("all");
                      setPhotoPage(1);
                    }}
                  >
                    <X className="size-4" />
                    Xóa bộ lọc
                  </Button>
                )}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              {photoList.loading ? (
                <ComplaintLoading />
              ) : photoList.error ? (
                <div className="p-5">
                  <ComplaintError
                    message={photoList.error}
                    onRetry={photoList.reload}
                  />
                </div>
              ) : !photoList.data?.items.length ? (
                <ComplaintEmpty
                  message={
                    photoFiltered
                      ? "Không có khiếu nại ảnh nào khớp bộ lọc hiện tại."
                      : "Bạn chưa gửi khiếu nại ảnh nào. Mở trang Tìm ảnh để báo ảnh gắn sai BIB hoặc yêu cầu gỡ ảnh."
                  }
                />
              ) : (
                <>
                  <div className="divide-y divide-border">
                    {photoList.data.items.map((d) => {
                      const badge = photoDisputeStatusBadge(d.status);
                      const kindLabel =
                        d.kind === "removal"
                          ? "Yêu cầu gỡ ảnh (riêng tư)"
                          : "Báo gắn sai BIB";
                      const thumb = d.photoUrl ? mediaDisplayUrl(d.photoUrl) : "";
                      const evName = eventNameById.get(d.eventId) || "Giải chạy";

                      return (
                        <div
                          key={d.id}
                          className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start"
                        >
                          <div className="shrink-0">
                            {thumb ? (
                              <button
                                type="button"
                                onClick={() => setPreviewDispute(d)}
                                className="group relative block h-24 w-32 overflow-hidden rounded-xl border border-border bg-muted"
                                aria-label="Phóng to ảnh khiếu nại"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={thumb}
                                  alt="Ảnh khiếu nại"
                                  className="h-full w-full object-cover transition group-hover:scale-105"
                                />
                                <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
                                  <Eye className="size-4" />
                                </span>
                              </button>
                            ) : (
                              <div className="flex h-24 w-32 items-center justify-center rounded-xl border border-dashed border-border bg-muted/40 text-xs text-muted-foreground">
                                Ảnh đã ẩn
                              </div>
                            )}
                          </div>

                          <div className="min-w-0 flex-1 space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="rounded-full">
                                  {kindLabel}
                                </Badge>
                                <span className="text-xs font-medium text-muted-foreground">
                                  {evName}
                                </span>
                                <span className="font-mono text-[11px] text-muted-foreground">
                                  #{d.photoId.slice(0, 8)}
                                </span>
                              </div>
                              <Badge
                                variant="outline"
                                className={`rounded-full font-semibold ${badge.cls}`}
                              >
                                {badge.label}
                              </Badge>
                            </div>

                            <p className="text-sm text-foreground">
                              <span className="font-semibold">Lý do bạn gửi:</span>{" "}
                              {d.reason || "—"}
                            </p>

                            {d.reviewNote ? (
                              <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/60 px-3.5 py-2.5 text-sm text-foreground">
                                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                                  Phản hồi từ Photographer
                                </p>
                                <p className="mt-1 whitespace-pre-wrap text-sm">
                                  {d.reviewNote}
                                </p>
                              </div>
                            ) : d.status === "open" ? (
                              <p className="text-xs text-muted-foreground">
                                Đang chờ Photographer kiểm tra và phản hồi.
                              </p>
                            ) : null}

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs text-muted-foreground">
                              <span>
                                Gửi lúc {formatComplaintDate(d.createdAtUtc)}
                                {d.reviewedAtUtc
                                  ? ` · Xử lý lúc ${formatComplaintDate(d.reviewedAtUtc)}`
                                  : ""}
                              </span>
                              {thumb ? (
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => setPreviewDispute(d)}
                                  className="h-8 px-2.5 text-xs"
                                >
                                  <Eye className="size-3.5" />
                                  Phóng to ảnh
                                </Button>
                              ) : null}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <ComplaintPagination
                    page={photoPage}
                    pageSize={10}
                    totalCount={photoList.data.totalCount}
                    onChange={setPhotoPage}
                    itemLabel="khiếu nại ảnh"
                  />
                </>
              )}
            </CardContent>
          </Card>
        </Tabs.Content>
      </Tabs.Root>

      {/* Dialog phóng to ảnh khiếu nại */}
      <Dialog
        open={Boolean(previewDispute)}
        onOpenChange={(open) => !open && setPreviewDispute(null)}
      >
        <DialogContent className="max-w-4xl overflow-hidden p-0">
          <DialogHeader className="border-b border-border px-5 py-4">
            <DialogTitle>Xem ảnh khiếu nại</DialogTitle>
            <DialogDescription>
              {previewDispute?.kind === "removal"
                ? "Yêu cầu gỡ ảnh (lý do riêng tư)"
                : "Báo gắn sai BIB"}{" "}
              · #{previewDispute?.photoId.slice(0, 8)}
            </DialogDescription>
          </DialogHeader>
          <div className="h-[min(65vh,540px)] bg-zinc-950">
            {previewDispute?.photoUrl ? (
              <ZoomablePhoto
                src={mediaDisplayUrl(previewDispute.photoUrl)}
                alt="Ảnh khiếu nại"
                className="h-full"
              />
            ) : null}
          </div>
          {previewDispute?.reviewNote ? (
            <div className="border-t border-border bg-muted/30 px-5 py-3 text-sm">
              <span className="font-semibold">Phản hồi từ Photographer: </span>
              {previewDispute.reviewNote}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
