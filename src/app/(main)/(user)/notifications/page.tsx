"use client";

import { useCallback, useEffect, useState } from "react";
import { notificationHref } from "@/lib/notification-href";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCheck,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type MyNotificationsResponse,
  type UserNotificationItem,
} from "@/api/notifications";
import { NOTIFICATIONS_UPDATED_EVENT } from "@/components/providers/FcmProvider";
import {
  formatNotificationRelativeTime,
  NotificationCategoryIcon,
} from "@/components/notifications/notification-ui";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Pagination from "@/components/ui/Pagination";
import { isFirebaseWebConfigured, requestAndEnableWebPush } from "@/lib/firebase-client";
import { PAGE_SHELL_NARROW } from "@/lib/page-shell";
import { toastError, toastSuccess } from "@/lib/toast";
import { useAuthStore } from "@/stores/auth-store";

const PAGE_SIZE = 15;

function currentPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

export default function NotificationsPage() {
  const user = useAuthStore((s) => s.user);
  const router = useRouter();
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<MyNotificationsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() =>
    currentPermission(),
  );
  const [enabling, setEnabling] = useState(false);

  const load = useCallback(
    async (silent = false) => {
      if (!user) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await getMyNotifications({
          page,
          pageSize: PAGE_SIZE,
          onlyUnread: filter === "unread",
        });
        setData(res);
      } catch (err) {
        toastError(err, "Không tải được danh sách thông báo.");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [user, page, filter],
  );

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (active) void load();
    });
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    const onUpdate = () => {
      void load(true);
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate);
    return () => window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate);
  }, [load]);

  const handleEnableBrowserPush = async () => {
    if (!user) return;
    setEnabling(true);
    try {
      const res = await requestAndEnableWebPush(user.id);
      setPermission(res.permission);
      if (res.permission === "granted" && res.token) {
        toastSuccess("Đã bật thông báo trên trình duyệt.");
      }
    } catch (err) {
      toastError(err, "Không thể bật thông báo trình duyệt.");
    } finally {
      setEnabling(false);
    }
  };

  const handleMarkAllRead = async () => {
    if (!data || data.unreadCount === 0) return;
    const nowIso = new Date().toISOString();
    setData((prev) =>
      prev
        ? {
            ...prev,
            unreadCount: 0,
            items:
              filter === "unread"
                ? []
                : prev.items.map((x) => ({
                    ...x,
                    isRead: true,
                    readAtUtc: x.readAtUtc ?? nowIso,
                  })),
            totalCount: filter === "unread" ? 0 : prev.totalCount,
          }
        : prev,
    );
    try {
      await markAllNotificationsRead();
      window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
    } catch (err) {
      toastError(err, "Không thể đánh dấu đã đọc.");
      void load(true);
    }
  };

  const handleItemClick = async (item: UserNotificationItem) => {
    if (!item.isRead) {
      setData((prev) =>
        prev
          ? {
              ...prev,
              unreadCount: Math.max(0, prev.unreadCount - 1),
              items: prev.items.map((x) =>
                x.id === item.id ? { ...x, isRead: true, readAtUtc: new Date().toISOString() } : x,
              ),
            }
          : prev,
      );
      void markNotificationRead(item.id)
        .then(() => window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT)))
        .catch(() => {});
    }
    const href = notificationHref(item);
    if (href) router.push(href);
  };

  const totalItems = data?.totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / PAGE_SIZE));
  const unreadCount = data?.unreadCount ?? 0;
  const items = data?.items ?? [];

  return (
    <div className={`${PAGE_SHELL_NARROW} space-y-6 py-8`}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-orange-100 text-orange-600">
            <Bell className="size-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-orange-600">
              Hộp thư cá nhân
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink">
              Thông báo của tôi
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 ? (
            <Button type="button" variant="outline" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="size-4 text-brand" />
              Đánh dấu đã đọc tất cả ({unreadCount})
            </Button>
          ) : items.length > 0 ? (
            <span className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
              Đã đọc tất cả
            </span>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={refreshing}
            onClick={() => void load(true)}
          >
            <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {isFirebaseWebConfigured() && permission !== "unsupported" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3">
          {permission === "granted" ? (
            <div className="flex items-center gap-2.5 text-xs font-medium text-emerald-700">
              <BellRing className="size-4 shrink-0" />
              <span>Thông báo trình duyệt đang bật — bạn sẽ nhận cảnh báo ngay cả khi thu nhỏ cửa sổ.</span>
            </div>
          ) : permission === "denied" ? (
            <div className="flex items-center gap-2.5 text-xs text-ink-soft">
              <BellOff className="size-4 shrink-0" />
              <span>
                Trình duyệt đang chặn thông báo. Hãy nhấn biểu tượng ổ khóa cạnh thanh địa chỉ để cho phép nếu muốn nhận cảnh báo ngay.
              </span>
            </div>
          ) : (
            <>
              <p className="text-xs text-ink">
                Bật thông báo trên trình duyệt để nhận nhắc nhận Race Kit, giờ xuất phát và kết quả ngay khi vừa có.
              </p>
              <Button
                type="button"
                variant="brand"
                size="sm"
                disabled={enabling}
                onClick={handleEnableBrowserPush}
              >
                {enabling ? "Đang bật..." : "Bật thông báo trình duyệt"}
              </Button>
            </>
          )}
        </div>
      )}

      <Card className="overflow-hidden shadow-none">
        <CardHeader className="border-b border-line pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Danh sách thông báo</CardTitle>
            <div className="inline-flex rounded-lg border border-line bg-wash p-1">
              <button
                type="button"
                onClick={() => {
                  setFilter("all");
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === "all"
                    ? "bg-white text-ink shadow-xs"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                Tất cả
              </button>
              <button
                type="button"
                onClick={() => {
                  setFilter("unread");
                  setPage(1);
                }}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors ${
                  filter === "unread"
                    ? "bg-white text-ink shadow-xs"
                    : "text-ink-soft hover:text-ink"
                }`}
              >
                Chưa đọc ({unreadCount})
              </button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex min-h-[220px] items-center justify-center text-ink-soft">
              <Loader2 className="size-6 animate-spin" />
            </div>
          ) : items.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-wash text-ink-soft">
                <Bell className="size-6" />
              </span>
              <p className="mt-3 text-sm font-semibold text-ink">
                {filter === "unread"
                  ? "Không còn thông báo chưa đọc"
                  : "Bạn chưa có thông báo nào"}
              </p>
              <p className="mt-1 text-xs text-ink-soft">
                Các cập nhật về duyệt giải, vé điện tử, lịch chạy và kết quả sẽ được lưu tại đây.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line">
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`flex w-full items-start gap-3.5 px-5 py-4 text-left transition-colors hover:bg-wash/60 ${
                    item.isRead ? "bg-white" : "bg-brand-tint/25"
                  }`}
                >
                  <NotificationCategoryIcon category={item.category} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p
                        className={`text-sm ${
                          item.isRead ? "font-medium text-ink-soft" : "font-semibold text-ink"
                        }`}
                      >
                        {item.title}
                      </p>
                      {item.isRead ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                          Đã đọc
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-tint px-2 py-0.5 text-[11px] font-semibold text-brand">
                          <span className="size-1.5 rounded-full bg-brand" />
                          Mới
                        </span>
                      )}
                    </div>
                    {item.body && (
                      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{item.body}</p>
                    )}
                    <p className="mt-1.5 text-[11px] text-ink-soft/80">
                      {formatNotificationRelativeTime(item.createdAtUtc)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Pagination
        page={page}
        totalPages={totalPages}
        totalItems={totalItems}
        pageSize={PAGE_SIZE}
        onChange={setPage}
        disabled={loading || refreshing}
      />
    </div>
  );
}
