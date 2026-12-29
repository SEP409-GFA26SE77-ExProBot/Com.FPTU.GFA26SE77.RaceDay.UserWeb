"use client";

import { AlertCircle } from "lucide-react";
import MedicalRefusal from "@/components/registration/MedicalRefusal";
import { HealthCommitPledge, Key, PLEDGE_BOX } from "@/components/registration/Pledge";
import {
  BLOOD_OPTIONS,
  EMERGENCY_RELATIONS,
  MEDICAL_OPTIONS,
  MEDICATION_MAX_LENGTH,
  toggleMedicalCode,
  type HealthCommitData,
} from "@/lib/registration-form";
import { hasSpecialMedical } from "@/lib/registration-medical";
import { cn } from "@/lib/utils";

type Field = keyof HealthCommitData;

type Props = {
  /** Tiền tố id để nối nhãn, ô nhập và dòng báo lỗi. */
  idPrefix: string;
  value: HealthCommitData;
  errors: Partial<Record<Field, string>>;
  disabled?: boolean;
  /** true khi khai báo hộ người khác (đăng ký nhóm). */
  isProxy?: boolean;
  /** Việc người dùng có thể làm tiếp khi bị từ chối, tùy form. */
  refusalHint?: string;
  onChange: <K extends Field>(field: K, value: HealthCommitData[K]) => void;
};

/** «Bình thường» đứng đầu vì hầu hết VĐV chọn mục này. */
const HEALTH_OPTIONS = [
  { code: "none", label: "Bình thường, không mắc bệnh lý" },
  ...MEDICAL_OPTIONS.filter((o) => o.code !== "none"),
];

/** Thông tin y tế, liên hệ khẩn cấp và một ô cam kết; dùng chung cho đăng ký cá nhân và từng người trong nhóm. */
export default function HealthCommitFields({
  idPrefix,
  value,
  errors,
  disabled,
  isProxy = false,
  refusalHint,
  onChange,
}: Props) {
  const refused = hasSpecialMedical(value.medicalCodes);
  const id = (field: Field) => `${idPrefix}-${field}`;
  const errorId = (field: Field) => `${id(field)}-error`;
  const invalid = (field: Field) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? errorId(field) : undefined,
  });
  const control = (field: Field) => ({
    id: id(field),
    disabled,
    "aria-required": true,
    ...invalid(field),
    className: cn(
      "h-11 w-full min-w-0 rounded-lg border bg-white px-3 text-sm text-ink outline-none transition-colors placeholder:text-gray-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-wash",
      errors[field]
        ? "border-red-600 focus:border-red-600 focus:ring-red-600/20"
        : "border-gray-400 hover:border-ink focus:border-ink focus:ring-brand/20"
    ),
  });
  const star = (
    <span className="text-brand" aria-hidden>
      {" "}
      *
    </span>
  );
  const label = (field: Field, text: string) => (
    <label htmlFor={id(field)} className="mb-1.5 block text-sm font-medium text-ink">
      {text}
      {star}
    </label>
  );
  const error = (field: Field) =>
    errors[field] ? (
      <p id={errorId(field)} className="mt-1.5 flex items-start gap-1.5 text-sm text-red-700">
        <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
        <span className="min-w-0">{errors[field]}</span>
      </p>
    ) : null;

  return (
    <fieldset className="min-w-0 space-y-5 text-ink">
      <legend className="mb-4 text-base font-semibold">Thông tin y tế và cam kết</legend>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          {label("bloodType", "Nhóm máu")}
          <select
            {...control("bloodType")}
            value={value.bloodType}
            onChange={(e) => onChange("bloodType", e.target.value)}
          >
            <option value="">Chọn nhóm máu</option>
            {BLOOD_OPTIONS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
          {error("bloodType")}
        </div>
        <div className="min-w-0">
          {label("medication", "Thuốc đặc trị đang sử dụng")}
          <input
            {...control("medication")}
            type="text"
            autoComplete="off"
            maxLength={MEDICATION_MAX_LENGTH}
            placeholder="Không dùng thì ghi: Không có"
            value={value.medication}
            onChange={(e) => onChange("medication", e.target.value)}
          />
          {error("medication")}
        </div>
      </div>

      <fieldset className="min-w-0" aria-describedby={`${idPrefix}-medical-hint`}>
        <legend className="text-sm font-medium">
          Tình trạng sức khỏe
          {star}
        </legend>
        <p
          id={`${idPrefix}-medical-hint`}
          className="mt-1 text-xs leading-relaxed text-ink-soft"
        >
          Chọn tất cả mục đang mắc. Có bất kỳ bệnh lý nào sẽ <Key>không được đăng ký</Key>.
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {HEALTH_OPTIONS.map((opt) => {
            const checked = value.medicalCodes.includes(opt.code);
            return (
              <label
                key={opt.code}
                className={cn(
                  "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2 text-sm transition-colors",
                  checked
                    ? "border-brand bg-brand-tint"
                    : errors.medicalCodes
                      ? "border-red-600"
                      : "border-gray-300 hover:border-ink",
                  opt.code === "none" && "sm:col-span-2"
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() =>
                    onChange("medicalCodes", toggleMedicalCode(value.medicalCodes, opt.code))
                  }
                  className="size-4 shrink-0 accent-brand"
                  {...invalid("medicalCodes")}
                />
                {opt.label}
              </label>
            );
          })}
        </div>
        <MedicalRefusal codes={value.medicalCodes} hint={refusalHint} />
        {refused ? null : error("medicalCodes")}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="min-w-0">
          {label("emergencyName", "Người liên hệ khẩn cấp")}
          <input
            {...control("emergencyName")}
            type="text"
            autoComplete="off"
            maxLength={100}
            placeholder="Tên người thân"
            value={value.emergencyName}
            onChange={(e) => onChange("emergencyName", e.target.value)}
          />
          {error("emergencyName")}
        </div>
        <div className="min-w-0">
          {label("emergencyPhone", "SĐT người liên hệ")}
          <input
            {...control("emergencyPhone")}
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="0912 345 678"
            value={value.emergencyPhone}
            onChange={(e) => onChange("emergencyPhone", e.target.value)}
          />
          {error("emergencyPhone")}
        </div>
        <div className="min-w-0">
          {label("emergencyRelation", "Mối quan hệ")}
          <select
            {...control("emergencyRelation")}
            value={value.emergencyRelation}
            onChange={(e) => onChange("emergencyRelation", e.target.value)}
          >
            <option value="">Chọn quan hệ</option>
            {EMERGENCY_RELATIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          {error("emergencyRelation")}
        </div>
      </div>

      <div>
        <label
          className={cn(
            "flex cursor-pointer items-start gap-3 rounded-lg border p-4",
            PLEDGE_BOX,
            errors.liabilityAccepted && "ring-2 ring-red-600"
          )}
        >
          <input
            type="checkbox"
            checked={value.liabilityAccepted}
            disabled={disabled}
            onChange={(e) => onChange("liabilityAccepted", e.target.checked)}
            className="mt-0.5 size-5 shrink-0 accent-brand"
            {...invalid("liabilityAccepted")}
          />
          <HealthCommitPledge isProxy={isProxy} />
        </label>
        {error("liabilityAccepted")}
      </div>
    </fieldset>
  );
}
