"use client";

import { useId, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  FileUp,
  HeartPulse,
  IdCard,
  Loader2,
  Mail,
  Phone,
  Shirt,
  User,
} from "lucide-react";
import { uploadHealthCert } from "@/api/events";
import { getApiErrorMessage } from "@/lib/error";
import {
  BLOOD_OPTIONS,
  EMERGENCY_RELATIONS,
  MEDICAL_OPTIONS,
  SHIRT_SIZES,
  isAllowedHealthCertFile,
  isMedicalNoneOnly,
  toggleMedicalCode,
  type RunnerFormData,
  type RunnerFormErrors,
} from "@/lib/registration-form";

type Props = {
  index: number;
  total: number;
  distanceLabel: string;
  isSelf: boolean;
  /** CCCD trong hồ sơ tài khoản (chỉ người chính chủ): có thì khóa ô CCCD. */
  lockedIdNumber?: string | null;
  value: RunnerFormData;
  errors: RunnerFormErrors;
  disabled?: boolean;
  onChange: (next: RunnerFormData, changedField: keyof RunnerFormData | "healthCert") => void;
};

/** Badge cự ly (góc form). */
export function DistanceBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-3 py-1 text-xs font-extrabold uppercase tracking-wide text-white shadow-md shadow-orange-500/25">
      {label}
    </span>
  );
}

/** Form gộp 1 người: thông tin cá nhân + sức khoẻ + người liên hệ khẩn cấp. */
export default function RunnerInfoForm({
  index,
  total,
  distanceLabel,
  isSelf,
  lockedIdNumber,
  value,
  errors,
  disabled,
  onChange,
}: Props) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const uid = useId();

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

  const medicalNoneOnly = isMedicalNoneOnly(value.medicalCodes);
  const needCert = value.medicalCodes.length > 0 && !medicalNoneOnly;

  const onPickFile = async (file: File | null) => {
    setUploadError(null);
    if (!file) return;
    const bad = isAllowedHealthCertFile(file);
    if (bad) {
      setUploadError(bad);
      return;
    }
    setUploading(true);
    try {
      const res = await uploadHealthCert(file);
      onChange(
        { ...value, healthCertFileName: res.fileName, healthCertUrl: res.fileUrl },
        "healthCert"
      );
    } catch (e) {
      setUploadError(getApiErrorMessage(e, "Upload phiếu khám thất bại."));
    } finally {
      setUploading(false);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 shadow-sm">
      <header className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Người {index + 1}/{total}
            </p>
            <h2 className="break-words text-lg font-extrabold text-foreground">
              {isSelf ? "Thông tin của bạn" : value.fullName.trim() || "Người được đăng ký hộ"}
            </h2>
          </div>
          <div className="shrink-0">
            <DistanceBadge label={distanceLabel} />
          </div>
        </div>
        {!isSelf ? (
          <p className="text-xs text-muted-foreground">
            Không cần tài khoản. Vé (QR, BIB) gửi về email bên dưới và hiện trong tài khoản của
            bạn.
          </p>
        ) : null}
      </header>

      {/* Thông tin cá nhân */}
      <h3 className="mb-3 text-sm font-bold text-foreground">Thông tin cá nhân</h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor={fieldId("fullName")} className={label}>
            <User className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Họ và tên *
          </label>
          <input
            {...a11y("fullName")}
            className={input("fullName")}
            placeholder="Nguyễn Văn A"
            value={value.fullName}
            disabled={disabled}
            onChange={(e) => set("fullName", e.target.value)}
          />
          {err("fullName")}
        </div>
        <div>
          <label htmlFor={fieldId("idNumber")} className={label}>
            <IdCard className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            CCCD / hộ chiếu *
          </label>
          <input
            {...a11y("idNumber")}
            className={`${input("idNumber")}${lockedIdNumber ? " cursor-default bg-muted/40" : ""}`}
            placeholder="079xxxxxxxxx"
            inputMode="text"
            value={value.idNumber}
            disabled={disabled}
            readOnly={Boolean(lockedIdNumber)}
            aria-readonly={lockedIdNumber ? true : undefined}
            onChange={(e) => set("idNumber", e.target.value)}
          />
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
          <input
            type="date"
            {...a11y("dateOfBirth")}
            className={input("dateOfBirth")}
            value={value.dateOfBirth}
            disabled={disabled}
            onChange={(e) => set("dateOfBirth", e.target.value)}
          />
          {err("dateOfBirth")}
        </div>
        <div>
          <label htmlFor={fieldId("gender")} className={label}>Giới tính *</label>
          <select
            {...a11y("gender")}
            className={input("gender")}
            value={value.gender}
            disabled={disabled}
            onChange={(e) => set("gender", e.target.value)}
          >
            <option value="">Chọn giới tính</option>
            <option value="Male">Nam</option>
            <option value="Female">Nữ</option>
            <option value="Other">Khác</option>
          </select>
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
            disabled={disabled}
            onChange={(e) => set("shirtSize", e.target.value)}
          >
            <option value="">Chọn size</option>
            {SHIRT_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor={fieldId("email")} className={label}>
            <Mail className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Email nhận vé *
          </label>
          <input
            type="email"
            {...a11y("email")}
            className={input("email")}
            placeholder="email@example.com"
            value={value.email}
            disabled={disabled}
            onChange={(e) => set("email", e.target.value)}
          />
          {err("email")}
        </div>
        <div>
          <label htmlFor={fieldId("phone")} className={label}>
            <Phone className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Số điện thoại *
          </label>
          <input
            type="tel"
            {...a11y("phone")}
            className={input("phone")}
            placeholder="0912 345 678"
            value={value.phone}
            disabled={disabled}
            onChange={(e) => set("phone", e.target.value)}
          />
          {err("phone")}
        </div>
      </div>

      {/* Sức khoẻ */}
      <h3 className="mb-3 mt-6 border-t border-border pt-5 text-sm font-bold text-foreground">
        Khai báo sức khỏe
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={fieldId("bloodType")} className={label}>Nhóm máu *</label>
          <select
            {...a11y("bloodType")}
            className={input("bloodType")}
            value={value.bloodType}
            disabled={disabled}
            onChange={(e) => set("bloodType", e.target.value)}
          >
            <option value="">Chọn nhóm máu</option>
            {BLOOD_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          {err("bloodType")}
        </div>
        <div>
          <label htmlFor={fieldId("heightCm")} className={label}>Chiều cao (cm)</label>
          <input
            inputMode="numeric"
            {...a11y("heightCm")}
            className={input("heightCm")}
            placeholder="170"
            value={value.heightCm}
            disabled={disabled}
            onChange={(e) => set("heightCm", e.target.value)}
          />
          {err("heightCm")}
        </div>
        <div>
          <label htmlFor={fieldId("weightKg")} className={label}>Cân nặng (kg)</label>
          <input
            inputMode="numeric"
            {...a11y("weightKg")}
            className={input("weightKg")}
            placeholder="60"
            value={value.weightKg}
            disabled={disabled}
            onChange={(e) => set("weightKg", e.target.value)}
          />
          {err("weightKg")}
        </div>
      </div>
      <p id={`${uid}-medical-label`} className="mt-4 mb-2 text-xs text-muted-foreground">
        Tình trạng bệnh lý * (chọn nhiều mục; có bệnh lý thì cần phiếu khám và chờ BTC duyệt).
      </p>
      <div
        role="group"
        aria-labelledby={`${uid}-medical-label`}
        aria-describedby={errors.medicalCodes ? errId("medicalCodes") : undefined}
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {MEDICAL_OPTIONS.map((opt) => {
          const on = value.medicalCodes.includes(opt.code);
          return (
            <label
              key={opt.code}
              className={`flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors ${
                on ? "border-orange-500/40 bg-orange-500/5" : "border-border hover:bg-muted/40"
              }`}
            >
              <input
                type="checkbox"
                checked={on}
                disabled={disabled}
                onChange={() => set("medicalCodes", toggleMedicalCode(value.medicalCodes, opt.code))}
                className="h-4 w-4 rounded border-border text-orange-500 focus:ring-orange-500"
              />
              {opt.label}
            </label>
          );
        })}
      </div>
      {err("medicalCodes")}
      {needCert ? (
        <div className="mt-4">
          <label htmlFor={fieldId("healthCert")} className={label}>
            <FileUp className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Phiếu khám sức khỏe (PDF/JPG/PNG, ≤5MB) *
          </label>
          <input
            {...a11y("healthCert")}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*"
            disabled={disabled || uploading}
            onChange={(e) => void onPickFile(e.target.files?.[0] || null)}
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-orange-500 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-white hover:file:bg-orange-600"
          />
          {uploading ? (
            <p
              role="status"
              className="mt-1.5 inline-flex items-center gap-1 text-xs text-muted-foreground"
            >
              <Loader2 className="h-3 w-3 animate-spin" /> Đang tải lên…
            </p>
          ) : value.healthCertUrl ? (
            <p
              role="status"
              className="mt-1.5 inline-flex min-w-0 items-center gap-1 break-all text-xs text-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" /> Đã đính kèm: {value.healthCertFileName}
            </p>
          ) : null}
          {uploadError ? (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {uploadError}
            </p>
          ) : (
            err("healthCert")
          )}
        </div>
      ) : null}

      {/* Người thân */}
      <h3 className="mb-3 mt-6 border-t border-border pt-5 text-sm font-bold text-foreground">
        Liên hệ khẩn cấp
      </h3>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label htmlFor={fieldId("emergencyName")} className={label}>
            <HeartPulse className="inline h-3.5 w-3.5 mr-1 text-orange-500" />
            Tên người liên hệ *
          </label>
          <input
            {...a11y("emergencyName")}
            className={input("emergencyName")}
            placeholder="Tên người thân"
            value={value.emergencyName}
            disabled={disabled}
            onChange={(e) => set("emergencyName", e.target.value)}
          />
          {err("emergencyName")}
        </div>
        <div>
          <label htmlFor={fieldId("emergencyPhone")} className={label}>Số điện thoại *</label>
          <input
            type="tel"
            {...a11y("emergencyPhone")}
            className={input("emergencyPhone")}
            placeholder="0987 654 321"
            value={value.emergencyPhone}
            disabled={disabled}
            onChange={(e) => set("emergencyPhone", e.target.value)}
          />
          {err("emergencyPhone")}
        </div>
        <div>
          <label htmlFor={fieldId("emergencyRelation")} className={label}>Mối quan hệ *</label>
          <select
            {...a11y("emergencyRelation")}
            className={input("emergencyRelation")}
            value={value.emergencyRelation}
            disabled={disabled}
            onChange={(e) => set("emergencyRelation", e.target.value)}
          >
            <option value="">Chọn</option>
            {EMERGENCY_RELATIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          {err("emergencyRelation")}
        </div>
      </div>
    </section>
  );
}
