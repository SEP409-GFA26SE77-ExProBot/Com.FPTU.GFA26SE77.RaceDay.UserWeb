"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { notificationHref } from "@/lib/notification-href";
import { useRouter } from "next/navigation";
import {
  Bell,
  BellOff,
  CheckCheck,
  ChevronRight,
  Loader2,
} from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { useAuthStore } from "@/stores/auth-store";
import {
  getMyNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type UserNotificationItem,
} from "@/api/notifications";
import { NOTIFICATIONS_UPDATED_EVENT } from "@/components/providers/FcmProvider";
import {
  formatNotificationRelativeTime,
  NotificationCategoryIcon,
} from "@/components/notifications/notification-ui";
import { isFirebaseWebConfigured, requestAndEnableWebPush } from "@/lib/firebase-client";
import { toastError, toastSuccess } from "@/lib/toast";

const DROPDOWN_LIMIT = 8;

function currentPermission(): NotificationPermission | "unsupported" {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return "unsupported";
  }
  return Notification.permission;
}

export default function PushNotificationButton() {
  const userId = useAuthStore((s) => s.user?.id);
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [permission, setPermission] = useState<NotificationPermission | "unsupported">(() =>
    currentPermission(),
  );
  const [items, setItems] = useState<UserNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [enabling, setEnabling] = useState(false);

  const loadInbox = useCallback(async () => {
    if (!userId) return;
    try {
      const data = await getMyNotifications({ page: 1, pageSize: DROPDOWN_LIMIT });
      setItems(data.items);
      setUnreadCount(data.unreadCount);
      setTotalCount(data.totalCount);
    } catch {
      /* ignore transient fetch failure on header bell */
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void Promise.resolve().then(async () => {
      if (active) await loadInbox();
    });
    const onUpdate = () => {
      void loadInbox();
    };
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate);
    return () => {
      active = false;
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate);
    };
  }, [userId, loadInbox]);

  if (!userId) {
    return null;
  }

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    setPermission(currentPermission());
    if (nextOpen) {
      setLoading(true);
      void loadInbox().finally(() => setLoading(false));
    }
  };

  const handleEnablePush = async () => {
    setEnabling(true);
    try {
      const res = await requestAndEnableWebPush(userId);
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
    if (unreadCount === 0) return;
    const nowIso = new Date().toISOString();
    setUnreadCount(0);
    setItems((prev) => prev.map((x) => ({ ...x, isRead: true, readAtUtc: x.readAtUtc ?? nowIso })));
    try {
      await markAllNotificationsRead();
      window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
    } catch {
      void loadInbox();
    }
  };

  const handleSelectItem = async (item: UserNotificationItem) => {
    if (!item.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, isRead: true, readAtUtc: new Date().toISOString() } : x)),
      );
      void markNotificationRead(item.id)
        .then(() => window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT)))
        .catch(() => {});
    }
    setOpen(false);
    const href = notificationHref(item);
    if (href) router.push(href);
  };

  const showEnableBanner = isFirebaseWebConfigured() && permission === "default";
  const showDeniedHint = isFirebaseWebConfigured() && permission === "denied";

  return (
    <DropdownMenu.Root open={open} onOpenChange={handleOpenChange}>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={unreadCount > 0 ? `Thông báo (${unreadCount} chưa đọc)` : "Thông báo"}
          className="relative inline-flex size-10 items-center justify-center rounded-lg border border-line bg-white text-ink-soft transition-colors hover:border-ink hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
        >
          <Bell className="size-4" />
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-brand px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
              {unreadCount > 9 ? "9+" : unreadCount}
            </span>
          )}
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={10}
          className="z-[60] w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-line bg-white font-brand shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-ink">Thông báo</h3>
              {totalCount > 0 && (
                <span className="rounded-full bg-wash px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                  {totalCount}
                </span>
              )}
            </div>
            {unreadCount > 0 ? (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
              >
                <CheckCheck className="size-3.5" />
                Đánh dấu đã đọc
              </button>
            ) : items.length > 0 ? (
              <span className="text-xs font-medium text-emerald-700">
                Đã đọc tất cả
              </span>
            ) : null}
          </div>

          {showEnableBanner && (
            <div className="flex items-center justify-between gap-3 border-b border-line bg-brand-tint/50 px-4 py-2.5">
              <p className="text-xs leading-snug text-ink">
                Bật thông báo trình duyệt để nhận cập nhật ngay khi có vé hoặc lịch xuất phát.
              </p>
              <button
                type="button"
                disabled={enabling}
                onClick={handleEnablePush}
                className="shrink-0 rounded-lg bg-brand px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-hover disabled:opacity-50"
              >
                {enabling ? "Đang bật..." : "Bật"}
              </button>
            </div>
          )}

          <div className="max-h-[340px] divide-y divide-line overflow-y-auto">
            {loading && items.length === 0 ? (
              <div className="flex items-center justify-center py-10 text-ink-soft">
                <Loader2 className="size-5 animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <span className="mx-auto inline-flex size-10 items-center justify-center rounded-full bg-wash text-ink-soft">
                  <Bell className="size-5" />
                </span>
                <p className="mt-3 text-sm font-semibold text-ink">Bạn chưa có thông báo nào</p>
                <p className="mt-1 text-xs text-ink-soft">
                  Cập nhật về giải chạy, vé điện tử và kết quả sẽ hiển thị tại đây.
                </p>
              </div>
            ) : (
              items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectItem(item)}
                  className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-wash/70 ${
                    item.isRead ? "bg-white" : "bg-brand-tint/25"
                  }`}
                >
                  <NotificationCategoryIcon category={item.category} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p
                        className={`text-xs leading-snug ${
                          item.isRead ? "font-medium text-ink-soft" : "font-semibold text-ink"
                        }`}
                      >
                        {item.title}
                      </p>
                      {!item.isRead && (
                        <span
                          className="mt-1 size-2 shrink-0 rounded-full bg-brand"
                          aria-label="Chưa đọc"
                        />
                      )}
                    </div>
                    {item.body && (
                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
                        {item.body}
                      </p>
                    )}
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-ink-soft/80">
                      <span>{formatNotificationRelativeTime(item.createdAtUtc)}</span>
                      {item.isRead && (
                        <span className="font-medium text-emerald-700">· Đã đọc</span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>

          {showDeniedHint && (
            <div className="flex items-center gap-2 border-t border-line bg-wash/60 px-4 py-2 text-[11px] text-ink-soft">
              <BellOff className="size-3.5 shrink-0" />
              <span>Thông báo trình duyệt đang tắt (có thể bật lại trong Cài đặt trang web).</span>
            </div>
          )}

          <div className="border-t border-line bg-wash/40 px-4 py-2.5">
            <Link
              href="/notifications"
              onClick={() => setOpen(false)}
              className="flex w-full items-center justify-center gap-1 text-xs font-semibold text-brand transition-colors hover:text-brand-hover"
            >
              Xem tất cả thông báo
              <ChevronRight className="size-3.5" />
            </Link>
          </div>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
