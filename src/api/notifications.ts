import api from "@/config/axios";

export interface PushTokenSummary {
  id: string;
  platform: string;
  deviceLabel: string | null;
  tokenSuffix: string;
  lastSeenAtUtc: string;
}

export interface MyPushTokensResponse {
  isFcmConfigured: boolean;
  devices: PushTokenSummary[];
}

export interface UserNotificationItem {
  id: string;
  eventId: string | null;
  category: string;
  title: string;
  body: string;
  clickUrl: string | null;
  isRead: boolean;
  readAtUtc: string | null;
  createdAtUtc: string;
}

export interface MyNotificationsResponse {
  unreadCount: number;
  totalCount: number;
  page: number;
  pageSize: number;
  items: UserNotificationItem[];
}

export function listMyPushTokens(): Promise<MyPushTokensResponse> {
  return api.get("/api/v1/iam/me/push-tokens");
}

export function registerPushToken(
  token: string,
  platform: "web" | "android" | "ios" = "web",
  deviceLabel?: string,
): Promise<PushTokenSummary> {
  return api.post("/api/v1/iam/me/push-tokens", { token, platform, deviceLabel });
}

export function unregisterPushToken(token: string): Promise<{ removed: number }> {
  return api.post("/api/v1/iam/me/push-tokens/remove", { token });
}

export function getMyNotifications(params?: {
  page?: number;
  pageSize?: number;
  onlyUnread?: boolean;
}): Promise<MyNotificationsResponse> {
  const page = params?.page ?? 1;
  const pageSize = params?.pageSize ?? 20;
  const onlyUnread = params?.onlyUnread ?? false;
  return api.get(
    `/api/v1/event/notifications/me?page=${page}&pageSize=${pageSize}&onlyUnread=${onlyUnread}`,
  );
}

export function markNotificationRead(notificationId: string): Promise<{ marked: boolean }> {
  return api.post(`/api/v1/event/notifications/${notificationId}/read`, {});
}

export function markAllNotificationsRead(): Promise<{ markedCount: number }> {
  return api.post("/api/v1/event/notifications/read-all", {});
}
