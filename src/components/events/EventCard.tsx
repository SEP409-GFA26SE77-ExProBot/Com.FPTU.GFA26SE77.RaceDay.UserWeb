"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { ArrowRight, MapPin } from "lucide-react";
import { RaceEventListItemDto } from "@/dto/event.dto";
import {
  formatPrice,
  formatDate,
  getRegistrationStatusLabel,
} from "@/lib/format";
import {
  getPublicEventStatusLabel,
  getPublicEventStatusBadgeClass,
  isPublicRegistrationLive,
} from "@/lib/event-lifecycle";
import { mediaDisplayUrl } from "@/lib/media-url";
import type { RaceStatus } from "@/dto/race-status.dto";
import { getRegistrationDisplayStatus } from "@/lib/race-status";

interface EventCardProps {
  event: RaceEventListItemDto;
  /**
   * `event` — badge theo trạng thái giải (trang khám phá).
   * `registration` — badge theo trạng thái ĐK của user (giải đã đăng ký).
   */
  statusMode?: "event" | "registration";
  /** Status đăng ký của user trên giải này (dùng khi statusMode = registration) */
  myRegistrationStatus?: string | null;
  myRaceStatus?: RaceStatus | null;
  /** Id đơn ĐK — dùng để deep-link tiếp tục thanh toán / chờ duyệt */
  registrationId?: string | null;
}

/** Badge trên ảnh: nền đặc để không lẫn vào banner */
const BADGE_BASE =
  "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-bold";

const SURFACE_TYPE_LABELS = new Set([
  "road",
  "trail",
  "ultra",
  "track",
  "other",
  "mixed",
]);

/** Chip cự ly trên card list — ưu tiên distances → labels → distanceKms. */
function listDistanceChipLabels(event: RaceEventListItemDto): string[] {
  const distances = event.distances || [];
  if (distances.length) {
    return distances
      .map((d) => {
        const name = (d.name || "").trim();
        if (name) return name;
        return d.distanceKm > 0 ? `${d.distanceKm}K` : "";
      })
      .filter(Boolean);
  }

  const fromTypes = (event.distanceTypes || [])
    .map((t) => (t || "").trim())
    .filter((t) => t && !SURFACE_TYPE_LABELS.has(t.toLowerCase()));
  if (fromTypes.length) return [...new Set(fromTypes)];

  return (event.distanceKms || [])
    .filter((km) => Number.isFinite(km) && km > 0)
    .map((km) => `${km}K`);
}

function myRegPrimaryLabel(status: string, raceStatus?: RaceStatus | null): string {
  return getRegistrationStatusLabel(status, raceStatus);
}

function overlayRegStatusClass(status: string): string {
  switch ((status || "").toLowerCase()) {
    case "pending_payment":
      return "bg-amber-500 text-zinc-950";
    case "pending_approval":
      return "bg-sky-600 text-white";
    case "confirmed":
    case "finished":
    case "running":
      return "bg-orange-600 text-white";
    case "dns":
    case "dnf":
      return "bg-zinc-600 text-white";
    case "dq":
    case "rejected":
      return "bg-red-600 text-white";
    case "cancelled":
      return "bg-zinc-700 text-white";
    default:
      return "bg-zinc-950 text-white";
  }
}

export default function EventCard({
  event,
  statusMode = "event",
  myRegistrationStatus = null,
  myRaceStatus = null,
  registrationId = null,
}: EventCardProps) {
  const [failedBanner, setFailedBanner] = useState<string | null>(null);
  const distances = event.distances || [];
  const fromList =
    typeof event.minPrice === "number" && Number.isFinite(event.minPrice)
      ? event.minPrice
      : null;
  const fromDistances = distances.length
    ? Math.min(...distances.map((d) => Number(d.basePrice ?? d.price) || 0))
    : 0;
  const lowestPrice = fromList != null ? fromList : fromDistances;

  const totalCapacity =
    distances.reduce((s, d) => s + d.capacity, 0) || event.totalRunners || 0;
  // List API không trả distances[].registeredCount — dùng activeRunners.
  const registeredFromDistances = distances.reduce(
    (s, d) => s + (d.registeredCount ?? 0),
    0
  );
  const totalRegistered =
    distances.length > 0
      ? registeredFromDistances
      : (event.activeRunners ?? 0);
  const slotsLeft = Math.max(0, totalCapacity - totalRegistered);
  const eventStatusKey = (event.status || "").toLowerCase().replace(/_/g, "-");
  const publicLabel = getPublicEventStatusLabel(event);
  const regLive = isPublicRegistrationLive(event);
  const showRegBadge =
    statusMode === "registration" && Boolean(myRegistrationStatus);
  const regStatus = (myRegistrationStatus || "").toLowerCase();
  const href =
    statusMode === "registration" &&
    registrationId &&
    regStatus === "pending_payment"
      ? `/events/${event.id}/payment?regId=${registrationId}`
      : statusMode === "registration" &&
          registrationId &&
          regStatus === "pending_approval"
        ? `/events/${event.id}/pending?regId=${registrationId}`
        : statusMode === "registration" &&
            registrationId &&
            (regStatus === "confirmed" || regStatus === "finished")
          ? `/my-registrations/${registrationId}`
          : publicLabel === "Đang diễn ra" || eventStatusKey === "in-progress"
            ? `/race-day?eventId=${event.id}`
            : `/events/${event.id}`;

  const isLive = publicLabel === "Đang diễn ra" || eventStatusKey === "in-progress";
  const actionLabel =
    showRegBadge && regStatus === "pending_payment"
      ? "Tiếp tục thanh toán"
      : showRegBadge && regStatus === "pending_approval"
        ? "Theo dõi hồ sơ"
        : showRegBadge && (regStatus === "confirmed" || regStatus === "finished")
          ? "Xem vé của bạn"
          : isLive
            ? "Vào ngày thi đấu"
            : null;
  const organizerName = event.organizer?.name || event.organizerName;

  return (
    <Link
      href={href}
      className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-white font-brand text-ink transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-ink">
        {event.bannerImage && failedBanner !== event.bannerImage ? (
          <Image
            src={mediaDisplayUrl(event.bannerImage)}
            alt=""
            fill
            className="object-cover transition-transform duration-500 ease-out motion-safe:group-hover:scale-[1.03]"
            sizes="(max-width: 639px) 100vw, (max-width: 1279px) 50vw, 33vw"
            onError={() => setFailedBanner(event.bannerImage!)}
          />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center px-4 text-center text-2xl font-extrabold italic text-white/70">
            RaceDay
          </span>
        )}

        <div className="absolute left-3 right-3 top-3 flex flex-wrap gap-1.5">
          {showRegBadge ? (
            <span
              className={`${BADGE_BASE} ${overlayRegStatusClass(
                getRegistrationDisplayStatus({ status: myRegistrationStatus!, raceStatus: myRaceStatus })
              )}`}
            >
              {myRegPrimaryLabel(myRegistrationStatus!, myRaceStatus)}
            </span>
          ) : (
            <span className={`${BADGE_BASE} ${getPublicEventStatusBadgeClass(publicLabel)}`}>
              {publicLabel}
            </span>
          )}

          {eventStatusKey === "in-progress" && (
            <span className={`${BADGE_BASE} bg-ink text-white`}>LIVE · Vào SOS</span>
          )}

          {statusMode === "event" && eventStatusKey === "sold-out" && (
            <span className={`${BADGE_BASE} bg-amber-400 text-ink`}>0 chỗ trống</span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4">
        <p className="text-sm font-semibold text-brand">
          {event.date ? formatDate(event.date) : "Ngày thi đấu đang cập nhật"}
        </p>
        <h3 className="mt-1 break-words text-lg font-bold leading-snug underline-offset-4 group-hover:underline">
          {event.name}
        </h3>
        <p className="mt-2 flex items-start gap-1.5 text-sm text-ink-soft">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          <span className="min-w-0 break-words">{event.location || "Địa điểm đang cập nhật"}</span>
        </p>
        {organizerName && (
          <p className="mt-1 break-words text-sm text-ink-soft">{organizerName}</p>
        )}

        <ul aria-label="Cự ly" className="mt-3 flex flex-wrap gap-1.5">
          {listDistanceChipLabels(event).map((label) => (
            <li key={label} className="rounded border border-line px-2 py-0.5 text-xs font-semibold">
              {label}
            </li>
          ))}
        </ul>

        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-line pt-3">
            <span className="text-base font-extrabold tabular-nums">
              {lowestPrice > 0 ? `Từ ${formatPrice(lowestPrice)}` : "Xem chi tiết"}
            </span>
            <span className="text-xs tabular-nums text-ink-soft">
              {statusMode === "event" && regLive && slotsLeft > 0
                ? `Còn ${slotsLeft.toLocaleString("vi-VN")} chỗ`
                : `${totalRegistered.toLocaleString("vi-VN")} / ${(event.totalRunners ?? totalCapacity).toLocaleString("vi-VN")} VĐV`}
            </span>
          </div>
          {actionLabel && (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-brand">
              {actionLabel}
              <ArrowRight aria-hidden="true" className="size-4 shrink-0" />
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
