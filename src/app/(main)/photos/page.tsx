import type { Metadata } from "next";
import { headers } from "next/headers";
import { resolveStoredFileUrl } from "@/lib/media-url";
import { backendOrigin } from "@/lib/server-auth";
import PhotosClient from "./PhotosClient";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type SearchParams = Promise<{
  eventId?: string;
  bib?: string;
  photoId?: string;
  page?: string;
}>;

type PublicPhotoShare = {
  id: string;
  eventId: string;
  url: string;
  bibs?: string[];
};

type PublicEventSummary = {
  id?: string;
  name?: string;
  title?: string;
};

async function fetchJsonSafe<T>(url: string): Promise<T | null> {
  try {
    const res = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function resolvePublicRequestOrigin(): Promise<string> {
  const configured = (process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
  if (configured) return configured;
  try {
    const h = await headers();
    const host = h.get("x-forwarded-host") || h.get("host") || "";
    const proto = h.get("x-forwarded-proto") || "https";
    if (host) return `${proto}://${host}`;
  } catch {
    /* ignore */
  }
  return "";
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const sp = await searchParams;
  const photoId = (sp.photoId || "").trim();
  const bibHint = (sp.bib || "").trim();
  let eventId = (sp.eventId || "").trim();

  const origin = backendOrigin();
  const photo =
    origin && UUID_RE.test(photoId)
      ? await fetchJsonSafe<PublicPhotoShare>(
          `${origin}/api/v1/photo/public/photos/${photoId}`,
        )
      : null;

  if (!eventId && photo?.eventId) {
    eventId = photo.eventId;
  }

  const event =
    origin && UUID_RE.test(eventId)
      ? await fetchJsonSafe<PublicEventSummary>(
          `${origin}/api/v1/event/${eventId}`,
        )
      : null;

  const eventName = (event?.title || event?.name || "RaceDay").trim();
  const bibs = photo?.bibs?.filter(Boolean).join(", ") || bibHint;
  const ogImage = photo?.url ? resolveStoredFileUrl(photo.url) : "";

  const title = photo
    ? `BIB ${bibs || "RaceDay"} — ${eventName}`
    : "Tìm ảnh theo BIB | RaceDay";
  const description = photo
    ? `Xem và tải ảnh RaceDay chính thức tại ${eventName}${bibs ? ` (BIB ${bibs})` : ""}.`
    : "Tìm kiếm, xem và tải ảnh giải chạy RaceDay theo số BIB.";

  const siteOrigin = await resolvePublicRequestOrigin();
  const qs = new URLSearchParams();
  if (eventId) qs.set("eventId", eventId);
  if (bibs) qs.set("bib", bibs.split(",")[0].trim());
  if (photoId) qs.set("photoId", photoId);
  const canonicalUrl = siteOrigin
    ? `${siteOrigin}/photos${qs.toString() ? `?${qs.toString()}` : ""}`
    : undefined;

  return {
    title: { absolute: title },
    description,
    openGraph: {
      title,
      description,
      type: "website",
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
      ...(ogImage ? { images: [{ url: ogImage, alt: title }] } : {}),
    },
    twitter: {
      card: ogImage ? "summary_large_image" : "summary",
      title,
      description,
      ...(ogImage ? { images: [ogImage] } : {}),
    },
  };
}

export default function PhotosPage() {
  return <PhotosClient />;
}
