"use client";

import { useId, useRef, useState } from "react";
import Link from "next/link";
import { Camera, CheckCircle2, IdCard, ImagePlus, Loader2 } from "lucide-react";
import { getMyIdentityPhoto, uploadMyIdentityPhoto } from "@/api/auth";
import IdentityPhotoButton from "@/components/runner/IdentityPhotoButton";
import type { IdentityDocumentType, IdentityPhotoUploadDto, MyProfileDto } from "@/dto/auth.dto";
import { getApiErrorMessage } from "@/lib/error";
import { formatDateTime } from "@/lib/format";
import {
  canUseGuardianDocument,
  identityDocumentLabel,
  prepareIdentityPhoto,
} from "@/lib/identity-photo";
import { cn } from "@/lib/utils";

const DOCUMENT_TYPES: { value: IdentityDocumentType; label: string; hint: string }[] = [
  {
    value: "cccd",
    label: "CCCD hoặc thẻ Căn cước",
    hint: "Chụp mặt trước, để thẻ chiếm ít nhất 80% bề ngang ảnh, đủ sáng và không bị lóa.",
  },
  {
    value: "passport",
    label: "Hộ chiếu",
    hint: "Chụp trang có ảnh và thông tin cá nhân, đủ sáng và không bị lóa.",
  },
];

type Props = {
  profile: Pick<
    MyProfileDto,
    "hasIdentityPhoto" | "identityPhotoUploadedAt" | "identityDocumentType" | "isGuardianDocument"
  >;
  /** Ngày sinh đang nhập trong form: dưới 14 tuổi mới dùng được giấy tờ của người giám hộ. */
  dateOfBirth: string;
  disabled?: boolean;
  onBusyChange: (busy: boolean) => void;
  onUploaded: (result: IdentityPhotoUploadDto) => void;
};

/** Ô tải ảnh giấy tờ tùy thân ở trang Hồ sơ. Ảnh được lưu ngay khi tải; các ô thông tin chỉ lưu khi bấm «Lưu hồ sơ». */
export default function IdentityPhotoField({
  profile,
  dateOfBirth,
  disabled,
  onBusyChange,
  onUploaded,
}: Props) {
  const uid = useId();
  const cameraRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [replacing, setReplacing] = useState(false);
  const [documentType, setDocumentType] = useState<IdentityDocumentType>("cccd");
  const [guardian, setGuardian] = useState(false);
  const [consent, setConsent] = useState(false);
  const [consentError, setConsentError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasPhoto = Boolean(profile.hasIdentityPhoto);
  const showUploader = !hasPhoto || replacing;
  const guardianAllowed = canUseGuardianDocument(dateOfBirth);
  const isGuardian = guardian && guardianAllowed;
  const locked = Boolean(disabled) || uploading;
  const savedLabel = `${identityDocumentLabel(profile.identityDocumentType)}${
    profile.isGuardianDocument ? " của người giám hộ" : ""
  }`;

  const pick = (input: HTMLInputElement | null) => {
    if (!consent) {
      setConsentError(true);
      return;
    }
    input?.click();
  };

  const upload = async (file: File | null | undefined) => {
    if (!file || uploading) return;
    setUploading(true);
    onBusyChange(true);
    setError(null);
    try {
      const photo = await prepareIdentityPhoto(file);
      const result = await uploadMyIdentityPhoto(photo, {
        documentType,
        isGuardianDocument: isGuardian,
        consent,
      });
      setReplacing(false);
      setConsent(false);
      onUploaded(result);
    } catch (err) {
      const { isAxiosError, response } = err as { isAxiosError?: boolean; response?: unknown };
      setError(
        isAxiosError && !response
          ? "Chưa tải được ảnh vì mất kết nối. Vui lòng thử lại."
          : getApiErrorMessage(err, "Chưa tải được ảnh. Vui lòng thử lại.")
      );
    } finally {
      setUploading(false);
      onBusyChange(false);
      // Chọn lại đúng file cũ thì trình duyệt vẫn báo thay đổi.
      if (cameraRef.current) cameraRef.current.value = "";
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const secondaryButton =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold hover:bg-muted outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <section
      aria-labelledby={`${uid}-title`}
      className="space-y-4 rounded-2xl border border-border/60 bg-card p-5 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={`${uid}-title`} className="flex items-center gap-2 text-sm font-bold">
          <IdCard className="h-4 w-4 text-orange-500" aria-hidden />
          Ảnh giấy tờ tùy thân
        </h2>
        <span
          className={cn(
            "rounded-full px-2.5 py-1 text-xs font-semibold",
            hasPhoto ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900"
          )}
        >
          {hasPhoto ? "Đã có ảnh" : "Chưa có ảnh"}
        </span>
      </div>
      <p className="text-sm text-muted-foreground">
        Bạn cần có ảnh giấy tờ để đăng ký giải. Nhân sự của giải mở ảnh này để đối chiếu khi check-in.
      </p>

      {hasPhoto ? (
        <div className="space-y-3">
          <p className="flex items-start gap-2 text-sm">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
            <span>
              Ảnh {savedLabel}
              {profile.identityPhotoUploadedAt
                ? `, tải lên ${formatDateTime(profile.identityPhotoUploadedAt)}`
                : ""}
              .
            </span>
          </p>
          {profile.isGuardianDocument && dateOfBirth && !guardianAllowed ? (
            <p className="text-sm text-amber-900">
              Bạn đã đủ 14 tuổi, hãy thay bằng ảnh giấy tờ của chính mình.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <IdentityPhotoButton
              key={profile.identityPhotoUploadedAt ?? "photo"}
              label="Xem ảnh"
              title={`Ảnh ${savedLabel}`}
              load={(signal) =>
                getMyIdentityPhoto(signal).catch(() => {
                  throw new Error("Không tải được ảnh. Hãy đóng rồi thử lại.");
                })
              }
            />
            {!replacing ? (
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  setDocumentType(profile.identityDocumentType ?? "cccd");
                  setReplacing(true);
                }}
                className={secondaryButton}
              >
                Thay ảnh
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {showUploader ? (
        <div className={cn("space-y-4", hasPhoto && "border-t border-border pt-4")}>
          <fieldset disabled={locked} className="min-w-0 space-y-2">
            <legend className="mb-2 text-xs font-semibold">Loại giấy tờ</legend>
            <div className="grid gap-2 sm:grid-cols-2">
              {DOCUMENT_TYPES.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border px-3.5 text-sm font-medium has-[input:focus-visible]:ring-2 has-[input:focus-visible]:ring-orange-500/50",
                    documentType === option.value
                      ? "border-orange-500 bg-orange-50 text-orange-950"
                      : "border-border hover:border-orange-300"
                  )}
                >
                  <input
                    type="radio"
                    name={`${uid}-document`}
                    value={option.value}
                    checked={documentType === option.value}
                    onChange={() => setDocumentType(option.value)}
                    className="size-4 shrink-0 accent-orange-600"
                  />
                  {option.label}
                </label>
              ))}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">
              {DOCUMENT_TYPES.find((option) => option.value === documentType)?.hint} RaceDay không nhận CMND.
            </p>
            {guardianAllowed ? (
              <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                <input
                  type="checkbox"
                  checked={guardian}
                  onChange={(e) => setGuardian(e.target.checked)}
                  className="size-5 shrink-0 accent-orange-600"
                />
                Dùng giấy tờ của người giám hộ
              </label>
            ) : null}
          </fieldset>

          <div>
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-muted/40 p-4 text-sm leading-relaxed",
                consentError && "border-red-400 ring-2 ring-red-500/20"
              )}
            >
              <input
                type="checkbox"
                checked={consent}
                disabled={locked}
                aria-invalid={consentError ? true : undefined}
                aria-describedby={consentError ? `${uid}-consent-error` : undefined}
                onChange={(e) => {
                  setConsent(e.target.checked);
                  setConsentError(false);
                }}
                className="mt-0.5 size-5 shrink-0 accent-orange-600"
              />
              <span className="min-w-0">
                Tôi đồng ý để RaceDay lưu ảnh giấy tờ tùy thân này để điền hồ sơ và đối chiếu khi check-in, theo{" "}
                <Link
                  href="/terms#dieu-11"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-orange-700 underline underline-offset-2 hover:text-orange-800"
                >
                  Mục 11 của Điều khoản sử dụng
                  <span className="sr-only"> (mở trong tab mới)</span>
                </Link>
                . Tôi hiểu đây là dữ liệu cá nhân nhạy cảm và tôi có thể yêu cầu xóa bất cứ lúc nào.
                {isGuardian ? " Người giám hộ đã đồng ý cho tải ảnh này." : ""}
              </span>
            </label>
            {consentError ? (
              <p id={`${uid}-consent-error`} role="alert" className="mt-1 text-xs text-red-600">
                Bạn cần tích ô đồng ý trước khi tải ảnh.
              </p>
            ) : null}
          </div>

          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            aria-label="Chụp ảnh giấy tờ"
            onChange={(e) => void upload(e.target.files?.[0])}
          />
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            aria-label="Chọn ảnh giấy tờ"
            onChange={(e) => void upload(e.target.files?.[0])}
          />
          <div className="flex flex-wrap gap-2">
            {uploading ? (
              <p role="status" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold">
                <Loader2 className="h-4 w-4 animate-spin text-orange-500" aria-hidden /> Đang tải ảnh…
              </p>
            ) : (
              <>
                {/* Máy tính không có camera sau: chỉ cần nút chọn ảnh. */}
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => pick(cameraRef.current)}
                  className="hidden min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-600 px-5 text-sm font-bold text-white hover:bg-orange-700 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 pointer-coarse:inline-flex"
                >
                  <Camera className="h-4 w-4" aria-hidden /> Chụp ảnh
                </button>
                <button
                  type="button"
                  disabled={locked}
                  onClick={() => pick(fileRef.current)}
                  className={secondaryButton}
                >
                  <ImagePlus className="h-4 w-4" aria-hidden /> Chọn ảnh
                </button>
                {replacing ? (
                  <button
                    type="button"
                    disabled={locked}
                    onClick={() => {
                      setReplacing(false);
                      setConsent(false);
                      setConsentError(false);
                      setError(null);
                    }}
                    className="inline-flex min-h-11 items-center rounded-xl px-4 text-sm font-semibold text-muted-foreground hover:text-foreground outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50"
                  >
                    Hủy
                  </button>
                ) : null}
              </>
            )}
          </div>
          {error ? (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
