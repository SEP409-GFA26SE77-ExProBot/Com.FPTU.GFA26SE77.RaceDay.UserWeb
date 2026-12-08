import type { ReactNode } from "react";
import Link from "next/link";
import { PAGE_SHELL } from "@/lib/page-shell";
import TermsTableOfContents from "./TermsTableOfContents";

/** "organizer" không nằm trong LEGAL_DOCS: trang BTC chỉ mở từ link ở /events/create. */
export type LegalDocKey = "terms" | "ticket" | "photos" | "organizer";

export const LEGAL_DOCS: readonly { key: LegalDocKey; href: string; label: string }[] = [
  { key: "terms", href: "/terms", label: "Điều khoản sử dụng" },
  { key: "ticket", href: "/terms/ticket", label: "Điều khoản mua vé & hoàn tiền" },
  { key: "photos", href: "/terms/photos", label: "Điều khoản hình ảnh" },
];

export const SECTION_HEADING =
  "scroll-mt-24 rounded-sm text-lg font-bold leading-relaxed tracking-tight text-foreground focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600 sm:text-xl";

export const INLINE_LINK =
  "font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600";

type LegalDocShellProps = {
  current: LegalDocKey;
  title: string;
  version: string;
  updatedIso: string;
  updatedLabel: string;
  audience: string;
  sections: readonly { id: string; title: string }[];
  children: ReactNode;
};

/** Khung chung cho các trang pháp lý: tiêu đề, chuyển tài liệu, mục lục và nội dung. */
export default function LegalDocShell({
  current,
  title,
  version,
  updatedIso,
  updatedLabel,
  audience,
  sections,
  children,
}: LegalDocShellProps) {
  return (
    <div className={`${PAGE_SHELL} py-8 sm:py-10`}>
      <header className="mb-6 rounded-2xl border border-orange-500/15 bg-gradient-to-br from-orange-50/80 via-white to-amber-50/40 p-5 sm:mb-8 sm:p-8">
        <p className="mb-3 text-xs font-bold uppercase tracking-widest text-orange-700">
          Pháp lý
        </p>
        <h1
          id="terms-title"
          className="max-w-4xl text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl"
        >
          {title}
        </h1>
        <dl className="mt-6 flex flex-col gap-3 text-sm sm:flex-row sm:flex-wrap sm:gap-x-8 sm:gap-y-4">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <dt className="font-semibold">Trạng thái:</dt>
            <dd className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-900">
              Dự thảo phục vụ đồ án tốt nghiệp
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="font-semibold">Phiên bản:</dt>
            <dd>{version}</dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="font-semibold">Ngày cập nhật:</dt>
            <dd>
              <time dateTime={updatedIso}>{updatedLabel}</time>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="font-semibold">Đối tượng áp dụng:</dt>
            <dd>{audience}</dd>
          </div>
        </dl>
        <nav aria-label="Các điều khoản của RaceDay" className="mt-6">
          <ul className="flex flex-wrap gap-2">
            {LEGAL_DOCS.map((doc) => {
              const active = doc.key === current;
              return (
                <li key={doc.key}>
                  <Link
                    href={doc.href}
                    aria-current={active ? "page" : undefined}
                    className={
                      active
                        ? "inline-flex min-h-11 items-center rounded-full bg-orange-600 px-4 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                        : "inline-flex min-h-11 items-center rounded-full border border-orange-200 bg-white px-4 text-sm font-semibold text-orange-800 transition-colors hover:bg-orange-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600"
                    }
                  >
                    {doc.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:gap-8">
        <aside className="min-w-0 lg:sticky lg:top-24">
          <TermsTableOfContents sections={sections} />
        </aside>

        <article
          aria-labelledby="terms-title"
          className="min-w-0 divide-y divide-border rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-8 lg:p-10 [&>section]:py-8 [&>section:first-child]:pt-0 [&>section:last-child]:pb-0 [&_p]:mt-4 [&_p]:text-[15px] [&_p]:leading-7 [&_p]:text-foreground/85 sm:[&_p]:text-base sm:[&_p]:leading-8 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6 [&_ol]:mt-4 [&_ol]:list-decimal [&_ol]:space-y-2 [&_ol]:pl-6 [&_li]:text-[15px] [&_li]:leading-7 [&_li]:text-foreground/85 sm:[&_li]:text-base"
        >
          {children}
        </article>
      </div>
    </div>
  );
}
