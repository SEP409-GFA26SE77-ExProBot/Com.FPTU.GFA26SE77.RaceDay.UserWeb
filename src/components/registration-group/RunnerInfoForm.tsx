"use client";

import { useId } from "react";
import EventRaceKitLink from "@/components/events/EventRaceKitLink";
import HealthCommitFields from "@/components/registration/HealthCommitFields";
import {
  Calendar,
  IdCard,
  Loader2,
  Mail,
  Phone,
  Shirt,
  Tag,
  User,
} from "lucide-react";
import type { RunnerFormData, RunnerFormErrors } from "@/lib/registration-form";
import type { MemberEmailState, MemberProfileField } from "@/lib/registration-group";

type Props = {
  eventId: string;
  index: number;
  total: number;
  distanceLabel: string;
  /** Size áo của giải; undefined khi đang tải. */
  shirtSizes: string[] | undefined;
  isSelf: boolean;
  /** CCCD trong hồ sơ tài khoản (chỉ người chính chủ): có thì khóa ô CCCD. */
  lockedIdNumber?: string | null;
  /** Người được đăng ký hộ: kết quả tra email, quyết định ô nào mở và ô nào lấy từ hồ sơ của họ. */
  memberEmail?: MemberEmailState;
  /** Rời ô email, bấm Enter hoặc «Thử lại». */
  onCheckEmail?: () => void;
  value: RunnerFormData;
  errors: RunnerFormErrors;
  disabled?: boolean;
  onChange: (next: RunnerFormData, changedField: keyof RunnerFormData) => void;
};

/** Badge cự ly (góc form). */
export function DistanceBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white shadow-md shadow-orange-500/25">
      {label}
    </span>
  );
}

/** Form gộp 1 người: thông tin cá nhân + y tế, liên hệ khẩn cấp và cam kết. */
export default function RunnerInfoForm({
  eventId,
  index,
  total,
  distanceLabel,
  shirtSizes,
  isSelf,
  lockedIdNumber,
  memberEmail,
  onCheckEmail,
  value,
  errors: formErrors,
  disabled,
  onChange,
}: Props) {
  const uid = useId();
  const locked = memberEmail?.locked ?? {};
  /** Email chưa dùng được: các ô phía sau còn khóa. */
  const waiting = Boolean(memberEmail && !memberEmail.ready);
  const off = disabled || waiting;
  const errors = memberEmail?.error ? { ...formErrors, email: memberEmail.error } : formErrors;

  const set = <K extends keyof RunnerFormData>(field: K, v: RunnerFormData[K]) =>
    onChange({ ...value, [field]: v }, field);

  const fieldId = (field: keyof RunnerFormErrors) => `${uid}-${String(field)}`;
  const errId = (field: keyof RunnerFormErrors) => `${fieldId(field)}-error`;
  /** id + trạng thái lỗi cho ô nhập, nối với nhãn và dòng báo lỗi. */
  const a11y = (field: keyof RunnerFormErrors) => ({
    id: fieldId(field),
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? errId(field) : undefined,
  });
  const input = (field: keyof RunnerFormErrors) =>
    `w-full rounded-xl border ${
      errors[field]
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
        : "border-border focus:border-orange-500/50 focus:ring-orange-500/20"
    } bg-background py-2.5 px-4 text-sm outline-none transition-all focus:ring-2 placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60`;
  const label = "block text-xs font-semibold text-foreground mb-1.5";
  const err = (field: keyof RunnerFormErrors) =>
    errors[field] ? (
      <p id={errId(field)} className="mt-1 text-xs text-red-600">
        {errors[field]}
      </p>
    ) : null;
  /** Ô lấy từ hồ sơ của thành viên: chỉ xem. Ngày sinh, SĐT, số giấy tờ đã được API che. */
  const fromProfile = (field: MemberProfileField) =>
    locked[field] === undefined ? null : (
      <input
        id={fieldId(field)}
        className={`${input(field)} cursor-default bg-muted/40`}
        value={locked[field]}
        readOnly
        aria-readonly
      />
    );

  const emailField = (
    <div className={isSelf ? undefined : "sm:col-span-2"}>
      <label htmlFor={fieldId("email")} className={label}>
        <Mail className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
        Email nhận vé *
      </label>
      <input
        type="email"
        {...a11y("email")}
        aria-describedby={
          errors.email ? errId("email") : memberEmail ? `${fieldId("email")}-note` : undefined
        }
        className={input("email")}
        placeholder="email@example.com"
        value={value.email}
        disabled={disabled}
        onChange={(e) => set("email", e.target.value)}
        onBlur={onCheckEmail}
        onKeyDown={(e) => {
          if (e.key === "Enter") onCheckEmail?.();
        }}
      />
      {memberEmail ? (
        <div aria-live="polite">
          {err("email") ?? (
            <p
              id={`${fieldId("email")}-note`}
              className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              {memberEmail.checking ? (
                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-orange-500" aria-hidden />
              ) : null}
              {memberEmail.note}
            </p>
          )}
          {memberEmail.canRetry ? (
            <button
              type="button"
              disabled={disabled}
              onClick={onCheckEmail}
              className="mt-2 inline-flex min-h-11 items-center rounded-xl border border-border bg-card px-4 text-sm font-semibold transition hover:border-orange-400 hover:text-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Thử lại
            </button>
          ) : null}
        </div>
      ) : (
        err("email")
      )}
    </div>
  );

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
      <header className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Người {index + 1}/{total}
            </p>
            <h2 className="break-words text-lg font-extrabold text-foreground">
              {isSelf
                ? "Thông tin của bạn"
                : (locked.fullName ?? value.fullName.trim()) || "Người được đăng ký hộ"}
            </h2>
          </div>
          <div className="shrink-0">
            <DistanceBadge label={distanceLabel} />
          </div>
        </div>
        {!isSelf ? (
          <p className="text-xs text-muted-foreground">
            Kiểm tra kỹ địa chỉ email. Hệ thống dùng địa chỉ này để gửi thông tin vé sau khi thanh toán.
          </p>
        ) : null}
      </header>

      {/* Thông tin cá nhân */}
      <h3 className="mb-3 text-sm font-bold text-foreground">Thông tin cá nhân</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {isSelf ? null : emailField}
        <div>
          <label htmlFor={fieldId("fullName")} className={label}>
            <User className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Họ và tên *
          </label>
          {fromProfile("fullName") ?? (
            // Chỉ đọc chứ không disabled khi chờ tra email, để phím Tab từ ô email vẫn vào ô này.
            <input
              {...a11y("fullName")}
              className={`${input("fullName")}${waiting ? " cursor-not-allowed opacity-60" : ""}`}
              placeholder="Nguyễn Văn A"
              value={value.fullName}
              disabled={disabled}
              readOnly={waiting}
              onChange={(e) => set("fullName", e.target.value)}
            />
          )}
          {err("fullName")}
        </div>
        <div>
          <label htmlFor={fieldId("bibName")} className={label}>
            <Tag className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Tên trên BIB
          </label>
          <input
            type="text"
            {...a11y("bibName")}
            aria-describedby={`${fieldId("bibName")}-hint${errors.bibName ? ` ${errId("bibName")}` : ""}`}
            className={input("bibName")}
            placeholder="Tên in trên số BIB"
            maxLength={40}
            value={value.bibName}
            disabled={off}
            onChange={(e) => set("bibName", e.target.value)}
          />
          <p id={`${fieldId("bibName")}-hint`} className="mt-1 text-xs text-muted-foreground">
            Tối đa 40 ký tự. Để trống thì BIB dùng họ và tên.
          </p>
          {err("bibName")}
        </div>
        <div>
          <label htmlFor={fieldId("idNumber")} className={label}>
            <IdCard className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            CCCD / hộ chiếu *
          </label>
          {fromProfile("idNumber") ?? (
            <input
              {...a11y("idNumber")}
              className={`${input("idNumber")}${lockedIdNumber ? " cursor-default bg-muted/40" : ""}`}
              placeholder="079xxxxxxxxx"
              inputMode="text"
              value={value.idNumber}
              disabled={off}
              readOnly={Boolean(lockedIdNumber)}
              aria-readonly={lockedIdNumber ? true : undefined}
              onChange={(e) => set("idNumber", e.target.value)}
            />
          )}
          {lockedIdNumber ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Lấy từ hồ sơ tài khoản. Muốn đổi, hãy cập nhật ở trang Hồ sơ.
            </p>
          ) : null}
          {err("idNumber")}
        </div>
        <div>
          <label htmlFor={fieldId("dateOfBirth")} className={label}>
            <Calendar className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Ngày sinh *
          </label>
          {fromProfile("dateOfBirth") ?? (
            <input
              type="date"
              {...a11y("dateOfBirth")}
              className={input("dateOfBirth")}
              value={value.dateOfBirth}
              disabled={off}
              onChange={(e) => set("dateOfBirth", e.target.value)}
            />
          )}
          {err("dateOfBirth")}
        </div>
        <div>
          <label htmlFor={fieldId("gender")} className={label}>Giới tính *</label>
          {fromProfile("gender") ?? (
            <select
              {...a11y("gender")}
              className={input("gender")}
              value={value.gender}
              disabled={off}
              onChange={(e) => set("gender", e.target.value)}
            >
              <option value="">Chọn giới tính</option>
              <option value="Male">Nam</option>
              <option value="Female">Nữ</option>
              <option value="Other">Khác</option>
            </select>
          )}
          {err("gender")}
        </div>
        <div>
          <label htmlFor={fieldId("shirtSize")} className={label}>
            <Shirt className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Size áo
          </label>
          <select
            {...a11y("shirtSize")}
            className={input("shirtSize")}
            value={value.shirtSize}
            disabled={off || !shirtSizes}
            onChange={(e) => set("shirtSize", e.target.value)}
          >
            <option value="">Chọn size</option>
            {shirtSizes?.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
          <EventRaceKitLink eventId={eventId} />
        </div>
        {isSelf ? emailField : null}
        <div>
          <label htmlFor={fieldId("phone")} className={label}>
            <Phone className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Số điện thoại *
          </label>
          {fromProfile("phone") ?? (
            <input
              type="tel"
              {...a11y("phone")}
              className={input("phone")}
              placeholder="0912 345 678"
              value={value.phone}
              disabled={off}
              onChange={(e) => set("phone", e.target.value)}
            />
          )}
          {err("phone")}
        </div>
      </div>

      <div className="mt-6 border-t border-border pt-5">
        <HealthCommitFields
          idPrefix={uid}
          value={value}
          errors={errors}
          disabled={off}
          isProxy={!isSelf}
          refusalHint={
            isSelf
              ? "Để đăng ký cho những người còn lại, bấm «Sửa số người» và bỏ chọn «Tôi cũng tham gia»."
              : "Để đăng ký cho những người còn lại, bấm «Sửa số người» và bỏ người này."
          }
          onChange={(field, v) => onChange({ ...value, [field]: v }, field)}
        />
      </div>
    </section>
  );
}
