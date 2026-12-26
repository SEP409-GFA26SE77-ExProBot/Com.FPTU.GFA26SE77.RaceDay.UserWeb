"use client";

import { useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { login } from "@/api/auth";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { getZodFieldErrors } from "@/lib/error";
import { toastError } from "@/lib/toast";
import { LoginSchema } from "@/dto/auth.dto";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPath = searchParams.get("from") || "/";
  const fromPath =
    requestedPath.startsWith("/") &&
    !requestedPath.startsWith("//") &&
    !requestedPath.includes("\\")
      ? requestedPath
      : "/";

  const [form, setForm] = useState<{ username: string; password: string }>({
    username: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [mustChangePasswordHint, setMustChangePasswordHint] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = LoginSchema.safeParse(form);
    if (!parsed.success) {
      setFieldErrors(getZodFieldErrors(parsed.error));
      return;
    }
    setLoading(true);
    setFieldErrors({});
    try {
      const res = await login(parsed.data);
      if (res.mustChangePassword) {
        setMustChangePasswordHint(true);
        return;
      }
      router.push(fromPath);
    } catch (err) {
      toastError(err, "Tên đăng nhập/email hoặc mật khẩu không chính xác.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-card">
      {/* Card header */}
      <div className="auth-card-header">
        <h1 className="auth-title">Chào mừng trở lại</h1>
        <p className="auth-subtitle">Đăng nhập vào tài khoản RaceDay của bạn</p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        {/* Username / Email */}
        <div className="auth-field">
          <label htmlFor="login-username" className="auth-label">
            Tên đăng nhập
          </label>
          <input
            id="login-username"
            name="username"
            type="text"
            autoComplete="username"
            placeholder="Nhập tên đăng nhập"
            value={form.username}
            onChange={handleChange}
            className={`auth-input${fieldErrors.username ? " auth-input--error" : ""}`}
            disabled={loading}
            aria-invalid={Boolean(fieldErrors.username)}
            aria-describedby={
              fieldErrors.username ? "login-username-error" : undefined
            }
          />
          {fieldErrors.username ? (
            <p id="login-username-error" className="auth-field-error">
              {fieldErrors.username}
            </p>
          ) : null}
        </div>

        {/* Password */}
        <div className="auth-field">
          <div className="auth-label-row">
            <label htmlFor="login-password" className="auth-label">
              Mật khẩu
            </label>
          </div>
          <div className="auth-input-wrapper">
            <input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Nhập mật khẩu của bạn"
              value={form.password}
              onChange={handleChange}
              className={`auth-input auth-input--with-icon${
                fieldErrors.password ? " auth-input--error" : ""
              }`}
              disabled={loading}
              aria-invalid={Boolean(fieldErrors.password)}
              aria-describedby={
                fieldErrors.password ? "login-password-error" : undefined
              }
            />
            <button
              type="button"
              className="auth-eye-btn"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {fieldErrors.password ? (
            <p id="login-password-error" className="auth-field-error">
              {fieldErrors.password}
            </p>
          ) : null}
        </div>
        <Link href="/forgot-password" className="auth-forgot">
          Quên mật khẩu?
        </Link>

        {/* Submit */}
        <button
          id="btn-login-submit"
          type="submit"
          className="auth-submit-btn"
          disabled={loading}
        >
          {loading ? (
            <>
              <Loader2 size={18} className="auth-spinner" />
              Đang đăng nhập…
            </>
          ) : (
            "Đăng nhập"
          )}
        </button>
      </form>

      <p className="auth-switch">
        Chưa có tài khoản?{" "}
        <Link href={fromPath === "/claim-ticket" ? "/register?claim=1" : "/register"} className="auth-switch-link">
          Đăng ký ngay
        </Link>
      </p>

      <Dialog
        open={mustChangePasswordHint}
        onOpenChange={(open) => {
          if (open) return;
          setMustChangePasswordHint(false);
          router.push(fromPath);
        }}
      >
        <DialogContent className="font-brand">
          <DialogHeader>
            <DialogTitle>Nên đổi mật khẩu mặc định</DialogTitle>
            <DialogDescription>
              Tài khoản nhân sự đã kích hoạt (không phải đăng ký mới). Vì mật
              khẩu được cấp qua email, hãy đổi ngay trong Hồ sơ → Đổi mật khẩu.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="brandOutline"
              size="touch"
              onClick={() => {
                setMustChangePasswordHint(false);
                router.push(fromPath);
              }}
            >
              Để sau
            </Button>
            <Button
              type="button"
              variant="brand"
              size="touch"
              onClick={() => {
                setMustChangePasswordHint(false);
                router.push("/profile/edit");
              }}
            >
              Đổi mật khẩu ngay
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="auth-card flex items-center justify-center p-12 text-ink-soft">
          <Loader2 className="animate-spin text-brand mr-2" size={24} />
          <span>Đang tải trang đăng nhập…</span>
        </div>
      }
    >
      <LoginForm />
    </Suspense>
  );
}
