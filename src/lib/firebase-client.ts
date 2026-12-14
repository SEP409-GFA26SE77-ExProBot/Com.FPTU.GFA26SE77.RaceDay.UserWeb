import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getMessaging, getToken, isSupported, onMessage, type Messaging, type MessagePayload } from "firebase/messaging";
import { registerPushToken, unregisterPushToken } from "@/api/notifications";

const TOKEN_STORAGE_KEY = "rd_fcm_token";
const USER_STORAGE_KEY = "rd_fcm_user";

/** Đảm bảo mỗi lần tải trang / login luôn upsert token 1 lần lên BE (tránh lệch DB nếu DB reset). */
let syncedInPageLoadForUser: string | null = null;

function readFirebaseConfig() {
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const storageBucket = process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim();
  const messagingSenderId = process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim();
  const appId = process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim();
  const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY?.trim();

  if (!apiKey || !projectId || !messagingSenderId || !appId || !vapidKey) {
    return null;
  }

  return {
    firebase: {
      apiKey,
      ...(authDomain ? { authDomain } : {}),
      projectId,
      ...(storageBucket ? { storageBucket } : {}),
      messagingSenderId,
      appId,
    },
    vapidKey,
  };
}

export function isFirebaseWebConfigured(): boolean {
  return readFirebaseConfig() !== null;
}

function getOrCreateApp(): FirebaseApp | null {
  const cfg = readFirebaseConfig();
  if (!cfg) return null;
  const existing = getApps();
  if (existing.length > 0) return existing[0];
  return initializeApp(cfg.firebase);
}

async function getMessagingInstance(): Promise<Messaging | null> {
  if (typeof window === "undefined") return null;
  const cfg = readFirebaseConfig();
  if (!cfg) return null;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;
  const app = getOrCreateApp();
  return app ? getMessaging(app) : null;
}

function buildDeviceLabel(): string {
  if (typeof navigator === "undefined") return "Web Browser";
  const ua = navigator.userAgent;
  if (ua.includes("Edg/")) return "Microsoft Edge (Web)";
  if (ua.includes("Chrome/")) return "Google Chrome (Web)";
  if (ua.includes("Firefox/")) return "Mozilla Firefox (Web)";
  if (ua.includes("Safari/")) return "Safari (Web)";
  return "Web Browser";
}

export async function syncWebPushTokenIfGranted(
  userId: string,
  forceSync = false,
): Promise<string | null> {
  if (typeof window === "undefined" || typeof Notification === "undefined") return null;
  if (Notification.permission !== "granted") return null;

  const cfg = readFirebaseConfig();
  if (!cfg) return null;

  const messaging = await getMessagingInstance();
  if (!messaging || !("serviceWorker" in navigator)) return null;

  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;

  const token = await getToken(messaging, {
    vapidKey: cfg.vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token) return null;

  const prevToken = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  const prevUser = sessionStorage.getItem(USER_STORAGE_KEY);
  const alreadySyncedThisLoad = syncedInPageLoadForUser === userId && prevToken === token && prevUser === userId;

  if (forceSync || !alreadySyncedThisLoad) {
    await registerPushToken(token, "web", buildDeviceLabel());
    sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    sessionStorage.setItem(USER_STORAGE_KEY, userId);
    syncedInPageLoadForUser = userId;
  }

  return token;
}

export async function requestAndEnableWebPush(userId: string): Promise<{
  permission: NotificationPermission | "unsupported";
  token: string | null;
}> {
  if (typeof window === "undefined" || typeof Notification === "undefined") {
    return { permission: "unsupported", token: null };
  }

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();

  if (permission !== "granted") {
    return { permission, token: null };
  }

  const token = await syncWebPushTokenIfGranted(userId, true);
  return { permission, token };
}

export async function unregisterCachedWebPushToken(): Promise<void> {
  if (typeof window === "undefined") return;
  syncedInPageLoadForUser = null;
  const token = sessionStorage.getItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  sessionStorage.removeItem(USER_STORAGE_KEY);
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } catch {
    /* ignore cleanup failure on logout */
  }
}

export async function subscribeForegroundPush(
  callback: (payload: MessagePayload) => void,
): Promise<() => void> {
  const messaging = await getMessagingInstance();
  if (!messaging) return () => {};
  return onMessage(messaging, callback);
}
