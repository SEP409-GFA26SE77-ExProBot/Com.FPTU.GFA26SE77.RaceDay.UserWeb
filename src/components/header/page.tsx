"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuthStore } from "@/stores/auth-store";
import { logout } from "@/api/auth";
import { Role } from "@/interfaces/role";
import { mapAppRole } from "@/lib/role";
import { mediaDisplayUrl } from "@/lib/media-url";
import { DropdownMenu } from "radix-ui";
import { PAGE_SHELL } from "@/lib/page-shell";
import PushNotificationButton from "@/components/notifications/PushNotificationButton";
import { Button } from "@/components/ui/button";
import {
  User,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Calendar,
  Trophy,
  Camera,
  Award,
  Flag,
  CreditCard,
  Ticket,
  AlertTriangle,
  PlusCircle,
  LayoutDashboard,
  Wallet,
} from "lucide-react";
import BrandMark from "@/components/BrandMark";


interface NavLink {
  label: string;
  href: string;
  icon?: React.ComponentType<{ className?: string }>;
  roles?: string[]; // If undefined, visible to all
  authOnly?: boolean;
  guestOnly?: boolean;
}

const ACCOUNT_LINKS: NavLink[] = [
  { label: "Hồ sơ của tôi", href: "/profile", icon: User },
  { label: "Vé của tôi", href: "/my-registrations", icon: Ticket },
  { label: "Lịch sử thanh toán", href: "/payments", icon: CreditCard },
  { label: "Chứng nhận", href: "/certificates", icon: Award },
  { label: "Khiếu nại", href: "/disputes", icon: AlertTriangle },
  { label: "Giải đã đăng ký", href: "/registered-events", icon: Flag },
];

const ORGANIZER_LINKS: NavLink[] = [
  { label: "Quản lý giải của tôi", href: "/my-events", icon: LayoutDashboard },
  { label: "Ví & giải ngân", href: "/wallet", icon: Wallet },
];

const NAV_LINKS: NavLink[] = [
  { label: "Trang chủ", href: "/" },
  { label: "Giải chạy", href: "/events", icon: Calendar },
  {
    label: "Tạo giải",
    href: "/events/create",
    icon: PlusCircle,
    authOnly: true,
  },
  { label: "Kết quả", href: "/results", icon: Trophy },
  { label: "Tìm ảnh", href: "/photos", icon: Camera },
];

function UserAvatarMark({
  username,
  avatarUrl,
  sizeClass = "h-7 w-7",
  textClass = "text-xs",
}: {
  username: string | null | undefined;
  avatarUrl: string | null;
  sizeClass?: string;
  textClass?: string;
}) {
  const src = avatarUrl ? mediaDisplayUrl(avatarUrl) : null;
  const letter = username ? username.charAt(0).toUpperCase() : "U";
  if (src) {
    return (
      <span
        className={`relative inline-flex ${sizeClass} shrink-0 overflow-hidden rounded-full border border-line bg-wash`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="h-full w-full object-cover" />
      </span>
    );
  }
  return (
    <span
      className={`inline-flex ${sizeClass} shrink-0 items-center justify-center rounded-full bg-ink ${textClass} font-bold text-white`}
    >
      {letter}
    </span>
  );
}

export default function Header() {
  const pathname = usePathname();
  const user = useAuthStore((state) => state.user);
  const isLoggedIn = Boolean(user);
  const username = user?.username;
  const role = user ? mapAppRole(user.roleName) : null;
  const avatarUrl = user?.avatarUrl || null;

  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const mobileMenuButtonRef = useRef<HTMLButtonElement>(null);

  const closeMenus = () => {
    setUserMenuOpen(false);
    setMobileMenuOpen(false);
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        mobileMenuButtonRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen]);

  const handleLogout = async () => {
    await logout();
  };

  // Filter links based on user role and authentication status
  const visibleNavLinks = NAV_LINKS.filter((item) => {
    if (item.guestOnly && isLoggedIn) return false;
    if (item.authOnly && !isLoggedIn) return false;
    if (item.roles) {
      if (!isLoggedIn || !role) return false;
      return item.roles.includes(role);
    }
    return true;
  });

  const isActive = (href: string) =>
    href === "/"
      ? pathname === "/"
      : href === "/events"
        ? pathname === "/events" || /^\/events\/(?!create(?:\/|$))/.test(pathname)
        : pathname === href || pathname.startsWith(`${href}/`);

  const accountLinks =
    role === Role.ORGANIZER ? [...ACCOUNT_LINKS, ...ORGANIZER_LINKS] : ACCOUNT_LINKS;

  const mobileLink = (link: NavLink) => {
    const Icon = link.icon;
    const active = isActive(link.href);
    return (
      <Link
        key={link.href}
        href={link.href}
        aria-current={active ? "page" : undefined}
        onClick={closeMenus}
        className={`flex min-h-12 items-center gap-3 rounded-lg px-3 text-base focus-visible:outline-2 focus-visible:outline-brand ${
          active ? "bg-brand-tint font-semibold text-brand-hover" : "text-ink hover:bg-wash"
        }`}
      >
        {Icon && <Icon className="size-5 shrink-0 text-ink-soft" />}
        {link.label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b border-line bg-white font-brand">
      <div className={`${PAGE_SHELL} flex h-18 items-center gap-4 lg:gap-10`}>
        <Link
          href="/"
          aria-label="RaceDay — Trang chủ"
          onClick={closeMenus}
          className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg text-2xl font-extrabold italic tracking-tight text-ink focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
        >
          <BrandMark className="size-9 text-brand" />
          <span>
            Race<span className="text-brand">Day</span>
          </span>
        </Link>

        <nav aria-label="Điều hướng chính" className="hidden h-full items-stretch gap-7 lg:flex">
          {visibleNavLinks
            .filter((link) => link.href !== "/")
            .map((link) => (
              <Link
                key={link.href}
                href={link.href}
                aria-current={isActive(link.href) ? "page" : undefined}
                onClick={closeMenus}
                className={`flex items-center border-b-[3px] pt-[3px] text-[15px] transition-colors focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-brand ${
                  isActive(link.href)
                    ? "border-brand font-semibold text-ink"
                    : "border-transparent font-medium text-ink-soft hover:text-ink"
                }`}
              >
                {link.label}
              </Link>
            ))}
        </nav>

        <div className="ml-auto hidden items-center gap-3 lg:flex">
          {isLoggedIn ? (
            <>
            <PushNotificationButton />
            <DropdownMenu.Root open={userMenuOpen} onOpenChange={setUserMenuOpen}>
              <DropdownMenu.Trigger asChild>
                <button
                  type="button"
                  className="flex min-h-11 items-center gap-2.5 rounded-lg border border-line bg-white py-1.5 pl-2 pr-3 text-sm transition-colors hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  aria-label={`Tài khoản ${username || "của tôi"}`}
                >
                  <UserAvatarMark username={username} avatarUrl={avatarUrl} />
                  <span className="max-w-[140px] truncate font-semibold text-ink">{username}</span>
                  <ChevronDown
                    className={`size-4 text-ink-soft transition-transform duration-200 ${userMenuOpen ? "rotate-180" : ""}`}
                  />
                </button>
              </DropdownMenu.Trigger>
              <DropdownMenu.Portal>
                <DropdownMenu.Content
                  align="end"
                  sideOffset={10}
                  className="z-[60] max-h-[var(--radix-dropdown-menu-content-available-height)] w-64 overflow-y-auto rounded-xl border border-line bg-white p-1.5 font-brand shadow-lg"
                >
                  {accountLinks.map((link) => {
                    const Icon = link.icon;
                    return (
                      <DropdownMenu.Item key={link.href} asChild>
                        <Link
                          href={link.href}
                          onClick={closeMenus}
                          aria-current={isActive(link.href) ? "page" : undefined}
                          className="flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm text-ink outline-none focus:bg-wash"
                        >
                          {Icon && <Icon className="size-4 text-ink-soft" />}
                          {link.label}
                        </Link>
                      </DropdownMenu.Item>
                    );
                  })}
                  <DropdownMenu.Separator className="my-1.5 h-px bg-line" />
                  <DropdownMenu.Item asChild>
                    <button
                      type="button"
                      onClick={() => {
                        closeMenus();
                        handleLogout();
                      }}
                      className="flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-destructive outline-none focus:bg-red-50"
                    >
                      <LogOut className="size-4" />
                      Đăng xuất
                    </button>
                  </DropdownMenu.Item>
                </DropdownMenu.Content>
              </DropdownMenu.Portal>
            </DropdownMenu.Root>
            </>
          ) : (
            <>
              <Button asChild variant="ghost" size="touch" className="font-semibold text-ink">
                <Link href="/login" onClick={closeMenus}>Đăng nhập</Link>
              </Button>
              <Button asChild variant="brand" size="touch">
                <Link href="/register" onClick={closeMenus}>Đăng ký</Link>
              </Button>
            </>
          )}
        </div>

        <div className="ml-auto flex items-center gap-2 lg:hidden">
          {isLoggedIn && <PushNotificationButton />}
          {!isLoggedIn && (
            <Button asChild variant="brand" size="touch" className="px-4">
              <Link href="/login" onClick={closeMenus}>Đăng nhập</Link>
            </Button>
          )}
          <button
            ref={mobileMenuButtonRef}
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex size-11 items-center justify-center rounded-lg border border-line text-ink hover:border-ink focus-visible:outline-2 focus-visible:outline-brand"
            aria-expanded={mobileMenuOpen}
            aria-controls="mobile-navigation"
            aria-label={mobileMenuOpen ? "Đóng danh mục điều hướng" : "Mở danh mục điều hướng"}
          >
            {mobileMenuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-navigation"
          className="max-h-[calc(100dvh-4.5rem)] overflow-y-auto overscroll-contain border-t border-line bg-white px-4 pb-6 pt-3 lg:hidden"
        >
          <nav aria-label="Điều hướng trên di động" className="flex flex-col gap-1">
            {visibleNavLinks.map(mobileLink)}
          </nav>

          {isLoggedIn ? (
            <>
              <div className="mt-4 flex min-w-0 items-center gap-3 border-t border-line px-3 pb-2 pt-4">
                <UserAvatarMark username={username} avatarUrl={avatarUrl} sizeClass="h-9 w-9" textClass="text-sm" />
                <p className="min-w-0 break-words text-sm font-semibold text-ink">{username}</p>
              </div>
              <nav aria-label="Tài khoản" className="flex flex-col gap-1">
                {accountLinks.map(mobileLink)}
              </nav>
              <Button
                type="button"
                variant="brandOutline"
                size="xl"
                className="mt-4 w-full text-destructive"
                onClick={() => {
                  closeMenus();
                  handleLogout();
                }}
              >
                <LogOut className="size-4" />
                Đăng xuất
              </Button>
            </>
          ) : (
            <Button asChild variant="brandOutline" size="xl" className="mt-4 w-full">
              <Link href="/register" onClick={closeMenus}>Tạo tài khoản</Link>
            </Button>
          )}
        </div>
      )}
    </header>
  );
}
