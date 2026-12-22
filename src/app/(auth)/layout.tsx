import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandMark from "@/components/BrandMark";
import "./auth.css";

export const metadata: Metadata = {
  description:
    "Đăng nhập hoặc tạo tài khoản RaceDay để tham gia sự kiện chạy bộ, theo dõi đăng ký và nhiều tính năng khác.",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-page">
      <aside className="auth-photo">
        <Image
          src="/images/site/auth-runner.jpg"
          alt=""
          fill
          preload
          sizes="(max-width: 1023px) 1px, 45vw"
          className="object-cover object-[30%_center]"
        />
        <div className="auth-photo-caption">
          <p className="auth-photo-line">Mỗi bước chạy, một hành trình mới.</p>
        </div>
      </aside>

      <div className="auth-main">
        <header className="auth-topbar">
          <Link href="/" className="auth-brand" aria-label="RaceDay — Trang chủ">
            <BrandMark className="size-9 text-brand" />
            <strong>
              Race<span>Day</span>
            </strong>
          </Link>
          <Link href="/" className="auth-home-btn" id="btn-auth-home">
            <ArrowLeft size={16} aria-hidden="true" />
            Về trang chủ
          </Link>
        </header>

        <main className="auth-content">{children}</main>
      </div>
    </div>
  );
}
