import Link from "next/link";
import { PAGE_SHELL } from "@/lib/page-shell";
import BrandMark from "@/components/BrandMark";

const COLUMNS = [
  {
    title: "Khám phá",
    links: [
      { label: "Tất cả sự kiện", href: "/events" },
      { label: "Kết quả thi đấu", href: "/results" },
      { label: "Tìm ảnh theo BIB", href: "/photos" },
      { label: "Vé của tôi", href: "/my-registrations" },
    ],
  },
  {
    title: "Hỗ trợ",
    links: [
      { label: "Quy trình tham gia", href: "/#how-it-works" },
      { label: "Liên hệ chúng tôi", href: "mailto:support@raceday.vn" },
      { label: "Điều khoản dịch vụ", href: "/terms" },
    ],
  },
];

const LINK_CLASS =
  "inline-flex min-h-11 items-center rounded text-sm text-gray-300 underline-offset-4 hover:text-white hover:underline focus-visible:outline-2 focus-visible:outline-white";

export default function Footer() {
  return (
    <footer className="bg-ink font-brand text-white">
      <div className={PAGE_SHELL}>
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 py-12 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
          <div>
            <Link
              href="/"
              className="inline-flex min-h-11 items-center gap-2 rounded text-2xl font-extrabold italic tracking-tight focus-visible:outline-2 focus-visible:outline-white"
            >
              <BrandMark className="size-9 text-orange-400" />
              <span>
                Race<span className="text-orange-400">Day</span>
              </span>
            </Link>
            <p className="mt-2 max-w-xs text-sm leading-relaxed text-gray-300">
              Nền tảng khám phá và đăng ký các giải chạy trên khắp Việt Nam, từ marathon đến chạy địa hình.
            </p>
          </div>

          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="mb-2 text-sm font-bold">{column.title}</h2>
              <ul>
                {column.links.map((link) => (
                  <li key={link.href}>
                    <Link href={link.href} className={LINK_CLASS}>
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div>
            <h2 className="mb-2 text-sm font-bold">Liên hệ</h2>
            <address className="text-sm not-italic leading-relaxed text-gray-300">
              Đại học FPT, Lô E2a-7, Đường D1, Long Thạnh Mỹ, TP. Thủ Đức, TP.HCM
            </address>
            <a href="mailto:raceday.system@gmail.com" className={`${LINK_CLASS} break-all`}>
              raceday.system@gmail.com
            </a>
          </div>
        </div>

        <p className="border-t border-white/15 py-6 text-xs text-gray-400">
          © {new Date().getFullYear()} RaceDay. Đồng hành cùng cộng đồng chạy bộ Việt Nam.
        </p>
      </div>
    </footer>
  );
}
