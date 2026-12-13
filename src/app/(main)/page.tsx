"use client";
import { getAuthUser, useAuthStore } from "@/stores/auth-store";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import Form from "next/form";
import { ArrowRight, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getApiErrorMessage } from "@/lib/error";
import { getDiscoverableEvents, getMyRegistrations } from "@/api/events";
import { RaceEventListItemDto } from "@/dto/event.dto";
import EventCard from "@/components/events/EventCard";
import EventCardSkeleton from "@/components/events/EventCardSkeleton";
import { PAGE_SHELL } from "@/lib/page-shell";
import { isPublicRegistrationLive } from "@/lib/event-lifecycle";
import { DISTANCE_BUCKETS } from "@/lib/distance-buckets";

const STEPS = [
  {
    title: "Tìm giải chạy",
    description:
      "Chọn cự ly và địa điểm thi đấu phù hợp từ danh sách giải chạy trên toàn quốc.",
  },
  {
    title: "Đăng ký và thanh toán",
    description:
      "Điền thông tin VĐV, chọn cự ly và thanh toán. Theo dõi trạng thái duyệt tại Vé của tôi.",
  },
  {
    title: "Nhận BIB và vào đường đua",
    description:
      "Nhận mã QR vé điện tử, check-in nhận race kit và chinh phục vạch đích vào ngày thi đấu.",
  },
];

const RUNNER_LINKS = [
  { label: "Vé và mã QR", description: "Sẵn sàng cho ngày thi đấu", href: "/my-registrations" },
  { label: "Kết quả thi đấu", description: "Theo dõi thành tích của bạn", href: "/results" },
  { label: "Ảnh trên đường chạy", description: "Tìm khoảnh khắc theo BIB", href: "/photos" },
  { label: "Hồ sơ cá nhân", description: "Cập nhật thông tin của bạn", href: "/profile" },
];

const FIELD_CLASS =
  "h-12 w-full min-w-0 rounded-lg border border-line bg-white px-4 text-base text-ink placeholder:text-ink-soft focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand";

export default function Home() {
  const [featuredEvents, setFeaturedEvents] = useState<RaceEventListItemDto[]>([]);
  const [myRegByEventId, setMyRegByEventId] = useState<Map<string, string>>(
    new Map()
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const viewerId = useAuthStore((s) => s.user?.id ?? null);

  useEffect(() => {
    let isMounted = true;
    async function loadEvents() {
      try {
        // Backend bỏ giải do chính người xem tổ chức (user_id từ token)
        const events = await getDiscoverableEvents(viewerId);
        if (isMounted) {
          setError(null);
          // Chỉ hiện giải đang mở đăng ký (status + cửa sổ giờ), gần ngày chạy nhất trước
          const openEvents = events
            .filter((e) => isPublicRegistrationLive(e))
            .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
          setFeaturedEvents(openEvents.slice(0, 4));
        }
      } catch (e) {
        if (isMounted) {
          setFeaturedEvents([]);
          setError(getApiErrorMessage(e, "Chưa thể tải các giải chạy. Vui lòng thử lại."));
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadEvents();
    return () => {
      isMounted = false;
    };
  }, [loadAttempt, viewerId]);

  useEffect(() => {
    let cancelled = false;
    if (!getAuthUser()) {
      setMyRegByEventId(new Map());
      return;
    }
    (async () => {
      try {
        const regs = await getMyRegistrations();
        if (cancelled) return;
        const map = new Map<string, string>();
        const rank = (s: string) => {
          if (s === "confirmed" || s === "finished") return 3;
          if (s === "pending_approval") return 2;
          if (s === "pending_payment") return 1;
          return 0;
        };
        for (const r of Array.isArray(regs) ? regs : []) {
          if (r.status === "rejected" || r.status === "cancelled") continue;
          const id = String(r.eventId);
          const prev = map.get(id);
          if (!prev || rank(r.status) > rank(prev)) map.set(id, r.status);
        }
        setMyRegByEventId(map);
      } catch {
        if (!cancelled) setMyRegByEventId(new Map());
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="flex flex-col bg-white font-brand text-ink">
      <section aria-labelledby="hero-title" className={`${PAGE_SHELL} pt-3 sm:pt-5`}>
        <div className="relative flex min-h-[380px] items-end overflow-hidden rounded-2xl bg-ink sm:min-h-[440px] lg:min-h-[500px]">
          <Image
            src="/images/site/hero-runners.jpg"
            alt="Các vận động viên đang chạy trên đường phố trong một giải marathon"
            fill
            preload
            sizes="(max-width: 1400px) 100vw, 1336px"
            className="object-cover object-[60%_center]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/50 to-black/10 lg:bg-gradient-to-r lg:from-black/85 lg:via-black/55 lg:to-black/10" />
          <div className="relative w-full px-5 pb-20 pt-10 sm:px-10 sm:pb-24">
            <h1
              id="hero-title"
              className="max-w-3xl text-balance text-4xl font-extrabold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl"
            >
              Đường đua tiếp theo. Dấu ấn của bạn.
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-gray-100 sm:text-lg">
              Từ 5K đầu tiên đến marathon đầy thử thách. Khám phá giải chạy khắp Việt Nam, đăng ký và chuẩn bị cho ngày thi đấu cùng RaceDay.
            </p>
          </div>
        </div>

        <Form
          action="/events"
          role="search"
          className="relative mx-3 -mt-12 grid gap-3 rounded-xl border border-line bg-white p-3 shadow-[0_12px_32px_-12px_rgba(17,24,39,0.25)] sm:mx-8 sm:grid-cols-[1fr_13rem_auto] sm:p-4 lg:mx-auto lg:max-w-4xl"
        >
          <label className="min-w-0">
            <span className="sr-only">Tên giải hoặc địa điểm</span>
            <input name="q" type="search" placeholder="Tên giải hoặc địa điểm" className={FIELD_CLASS} />
          </label>
          <label>
            <span className="sr-only">Cự ly</span>
            <select name="tag" defaultValue="" className={FIELD_CLASS}>
              <option value="">Mọi cự ly</option>
              {DISTANCE_BUCKETS.map((bucket) => (
                <option key={bucket.key} value={bucket.key}>
                  {bucket.label}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="brand" size="xl">
            <Search aria-hidden="true" className="size-4" />
            Tìm giải
          </Button>
        </Form>
      </section>

      <section aria-labelledby="open-events-title" className="pb-14 pt-12 sm:pb-20 sm:pt-16">
        <div className={PAGE_SHELL}>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
            <h2 id="open-events-title" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Giải đang mở đăng ký
            </h2>
            <Link
              href="/events"
              className="inline-flex min-h-11 items-center gap-1.5 rounded text-sm font-semibold text-brand underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-brand"
            >
              Xem tất cả giải chạy
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4" aria-busy="true">
              {[...Array(4)].map((_, i) => (
                <EventCardSkeleton key={i} />
              ))}
            </div>
          ) : error ? (
            <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-8 text-center">
              <p className="text-sm text-red-800">{error}</p>
              <Button
                type="button"
                variant="brandOutline"
                size="touch"
                onClick={() => {
                  setLoading(true);
                  setLoadAttempt((attempt) => attempt + 1);
                }}
                className="mt-4"
              >
                Thử lại
              </Button>
            </div>
          ) : featuredEvents.length === 0 ? (
            <div className="rounded-xl bg-wash px-6 py-12 text-center">
              <h3 className="text-lg font-bold">Chưa có giải đang mở đăng ký</h3>
              <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">
                Hãy quay lại sau, hoặc xem lại kết quả các giải đã diễn ra.
              </p>
              <Button asChild variant="brandOutline" size="touch" className="mt-5">
                <Link href="/results">Xem kết quả thi đấu</Link>
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featuredEvents.map((event) => (
                <EventCard
                  key={event.id}
                  event={event}
                  myRegistrationStatus={myRegByEventId.get(String(event.id)) ?? null}
                />
              ))}
            </div>
          )}
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="steps-title" className="scroll-mt-24 bg-wash py-14 sm:py-20">
        <div className={PAGE_SHELL}>
          <h2 id="steps-title" className="text-2xl font-extrabold tracking-tight sm:text-3xl">
            Từ đăng ký đến ngày thi đấu
          </h2>
          <ol className="mt-8 grid gap-8 md:grid-cols-3 md:gap-10">
            {STEPS.map((step, index) => (
              <li key={step.title} className="border-t-2 border-ink pt-5">
                <p aria-hidden="true" className="text-4xl font-extrabold tabular-nums text-brand">
                  {index + 1}
                </p>
                <h3 className="mt-3 text-lg font-bold">{step.title}</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-ink-soft">{step.description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section aria-labelledby="after-title" className="py-14 sm:py-20">
        <div className={`${PAGE_SHELL} grid gap-10 lg:grid-cols-[1fr_1.4fr] lg:gap-20`}>
          <div>
            <h2 id="after-title" className="text-balance text-2xl font-extrabold tracking-tight sm:text-3xl">
              Mọi thứ cho hành trình của bạn
            </h2>
            <p className="mt-3 max-w-md leading-relaxed text-ink-soft">
              Chuẩn bị trước ngày đua và lưu giữ những cột mốc đáng nhớ sau vạch đích.
            </p>
            <Button asChild variant="brand" size="xl" className="mt-6">
              <Link href="/register">Tạo tài khoản VĐV</Link>
            </Button>
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {RUNNER_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="group flex min-h-20 items-center justify-between gap-4 py-4 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <span className="min-w-0">
                    <span className="block text-lg font-bold group-hover:text-brand">{link.label}</span>
                    <span className="block text-sm text-ink-soft">{link.description}</span>
                  </span>
                  <ArrowRight
                    aria-hidden="true"
                    className="size-5 shrink-0 text-ink-soft transition-transform group-hover:text-brand motion-safe:group-hover:translate-x-1"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
