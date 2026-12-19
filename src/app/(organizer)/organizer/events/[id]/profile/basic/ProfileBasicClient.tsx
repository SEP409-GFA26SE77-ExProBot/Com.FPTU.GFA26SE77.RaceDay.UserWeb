"use client";
import { useOrganizerToastState } from "@/lib/use-organizer-toast-state";
import { useOrganizerErrorState } from "@/lib/use-organizer-error-state";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  ChevronDown,
  FileText,
  ImageIcon,
  Loader2,
  Save,
  Upload,
  Users,
} from "lucide-react";
import { getMyProfile } from "@/api/auth";
import { getEventById } from "@/api/events";
import { uploadOrganizerFile } from "@/api/organizer";
import { checkEventNameAvailability, updateEventProfile } from "@/api/event-packages";
import { getOrganizerWallet } from "@/api/finance";
import EventProfileSectionHeader from "@/components/organizer/EventProfileSectionHeader";
import OrganizerLocationFields from "@/components/organizer/OrganizerLocationFields";
import type { RaceEventDto } from "@/dto/event.dto";
import type { RemovedStaffDto } from "@/dto/event-staff.dto";
import { getApiErrorMessage } from "@/lib/error";
import { eventStaffHref, removedStaffNotice } from "@/lib/organizer-staff";
import { todayYmdLocal, tomorrowYmdLocal } from "@/lib/event-lifecycle";
import { mediaDisplayUrl } from "@/lib/media-url";
import { toastError, toastInfo, toastSuccess } from "@/lib/toast";
import { composeLocation, splitLocation } from "@/lib/vn-provinces";
import {
  canEditProfile,
  utcToVnDateInput,
  vnDateInputToUtcIso,
} from "../_shared";

const DEFAULT_GRADIENT =
  "linear-gradient(135deg, #f97316 0%, #ea580c 40%, #dc2626 100%)";
const REGISTRATION_ORDER_ERROR = "Ngày đóng đăng ký phải từ ngày mở đăng ký trở đi.";

export default function ProfileBasicClient() {
  const params = useParams();
  const eventId = String(params?.id || "");

  const [event, setEvent] = useState<RaceEventDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useOrganizerErrorState();
  const [toast, setToast] = useOrganizerToastState<string | null>(null);
  const [saving, setSaving] = useState(false);
  /** Nhân sự bị gỡ vì đổi ngày giải làm trùng lịch với giải khác (BE trả về khi lưu). */
  const [removedStaff, setRemovedStaff] = useState<RemovedStaffDto[]>([]);

  const [name, setName] = useState("");
  /** Lỗi trùng tên giải (tên giải là duy nhất trên toàn hệ thống). */
  const [nameTaken, setNameTaken] = useState<string | null>(null);
  const [tagline, setTagline] = useState("");
  const [provinceKey, setProvinceKey] = useState("");
  const [locationDetail, setLocationDetail] = useState("");
  const [date, setDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [description, setDescription] = useState("");
  const [bannerImage, setBannerImage] = useState("");
  const [totalRunners, setTotalRunners] = useState(0);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  /** Liên hệ BTC — draft từ gói thường để trống / placeholder. */
  const [orgName, setOrgName] = useState("");
  const [orgEmail, setOrgEmail] = useState("");
  const [orgPhone, setOrgPhone] = useState("");
  /** Cùng schema Ví & giải ngân (Finance bank account). */
  const [accountHolder, setAccountHolder] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [bankName, setBankName] = useState("");
  const [branch, setBranch] = useState("");
  const [transferNote, setTransferNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const importRef = useRef<HTMLInputElement>(null);
  // Lịch mở / đóng ĐK chọn theo ngày (giờ VN): mở từ 00:00, đóng lúc 23:59:59 của ngày đã chọn.
  const opensIso = vnDateInputToUtcIso(opensAt, "startOfDay");
  const closesEndOfDayIso = vnDateInputToUtcIso(closesAt, "endOfDay");
  // Đóng đúng ngày hết hạn gói → đóng lúc hết hạn gói thay vì 23:59 (BE không cho đóng sau hạn gói).
  const closesIso =
    closesEndOfDayIso &&
    event?.packageExpiresAtUtc &&
    new Date(closesEndOfDayIso) > new Date(event.packageExpiresAtUtc) &&
    utcToVnDateInput(event.packageExpiresAtUtc) === closesAt
      ? new Date(event.packageExpiresAtUtc).toISOString()
      : closesEndOfDayIso;
  const closingTimeInvalid = Boolean(opensAt && closesAt && closesAt < opensAt);
  // Không cho chọn ngày trước hôm nay trong lịch mở / đóng đăng ký.
  const minimumWindowAt = todayYmdLocal();
  const minimumClosesPickerAt =
    opensAt && opensAt > minimumWindowAt ? opensAt : minimumWindowAt;

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await getEventById(eventId);
        if (cancelled) return;
        setEvent(data);
        setName(data.name || "");
        setTagline(data.tagline || "");
        {
          const loc = splitLocation(data.location || "");
          setProvinceKey(loc.provinceKey);
          setLocationDetail(loc.detail);
        }
        setDate(data.date ? data.date.split("T")[0] : "");
        setEndDate(data.endDate ? String(data.endDate).split("T")[0] : "");
        setDescription(data.description || "");
        setBannerImage(data.bannerImage || "");
        setTotalRunners(data.totalRunners || 0);
        setOpensAt(utcToVnDateInput(data.registrationOpensAtUtc));
        setClosesAt(utcToVnDateInput(data.registrationClosesAtUtc));
        let nextOrgName = data.organizer?.name || "";
        let nextOrgEmail = isPlaceholderOrgEmail(data.organizer?.email)
          ? ""
          : data.organizer?.email || "";
        let nextOrgPhone = isPlaceholderPhone(data.organizer?.phone)
          ? ""
          : data.organizer?.phone || "";
        const ba = data.organizer?.beneficiaryAccount;
        setAccountHolder(ba?.accountHolder || "");
        setAccountNumber(ba?.accountNumber || "");
        setBankName(ba?.bankName || "");
        setBranch(ba?.branch || "");
        setTransferNote(ba?.transferNote || "");
        // Ưu tiên tài khoản Ví & giải ngân (Finance) nếu đã có — khớp 1 nguồn.
        try {
          const wallet = await getOrganizerWallet();
          if (cancelled) return;
          const wb = wallet.bankAccount;
          if (wb?.bankName || wb?.accountNumber) {
            setBankName(wb.bankName || "");
            setAccountNumber(wb.accountNumber || "");
            setAccountHolder(wb.accountHolderName || "");
            setBranch(wb.branch || "");
            setTransferNote(wb.transferNote || "");
          }
        } catch {
          /* giữ beneficiary từ event */
        }
        // Autofill BTC từ hồ sơ user khi giải chưa có liên hệ thật.
        if (!nextOrgName || !nextOrgEmail || !nextOrgPhone) {
          try {
            const me = await getMyProfile();
            if (cancelled) return;
            if (!nextOrgName && me.fullName?.trim())
              nextOrgName = me.fullName.trim();
            if (!nextOrgEmail && me.email?.trim())
              nextOrgEmail = me.email.trim();
            if (
              !nextOrgPhone &&
              me.phone &&
              !isPlaceholderPhone(me.phone)
            ) {
              nextOrgPhone = me.phone.trim();
            }
          } catch {
            /* bỏ qua */
          }
        }
        setOrgName(nextOrgName);
        setOrgEmail(nextOrgEmail);
        setOrgPhone(nextOrgPhone);
        if (ba?.accountNumber || ba?.bankName) setShowAdvanced(true);
      } catch (e) {
        if (!cancelled)
          setError(getApiErrorMessage(e, "Không tải được hồ sơ giải."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const handleBannerUpload = useCallback(async (file: File) => {
    setUploading(true);
    try {
      const result = await uploadOrganizerFile(file, "banner");
      setBannerImage(result.fileUrl);
      toastSuccess("Tải ảnh banner thành công.");
    } catch (e) {
      setError(getApiErrorMessage(e, "Upload thất bại."));
    } finally {
      setUploading(false);
    }
  }, []);

  const handleImportBasic = useCallback(async (file: File) => {
    try {
      const text = await file.text();
      const raw = JSON.parse(text) as Record<string, unknown>;
      if (!raw || typeof raw !== "object") {
        toastError("File không hợp lệ.");
        return;
      }
      if (typeof raw.name === "string") setName(raw.name);
      if (typeof raw.tagline === "string") setTagline(raw.tagline);
      if (typeof raw.description === "string") setDescription(raw.description);
      if (typeof raw.date === "string") setDate(raw.date.slice(0, 10));
      if (typeof raw.endDate === "string") setEndDate(raw.endDate.slice(0, 10));
      if (typeof raw.totalRunners === "number")
        setTotalRunners(raw.totalRunners);
      if (typeof raw.provinceKey === "string") setProvinceKey(raw.provinceKey);
      if (typeof raw.locationDetail === "string")
        setLocationDetail(raw.locationDetail);
      if (typeof raw.location === "string" && raw.location.trim()) {
        const loc = splitLocation(raw.location);
        if (loc.provinceKey) setProvinceKey(loc.provinceKey);
        if (loc.detail) setLocationDetail(loc.detail);
      }
      const org = raw.organizer as Record<string, unknown> | undefined;
      if (org && typeof org === "object") {
        if (typeof org.name === "string") setOrgName(org.name);
        if (typeof org.email === "string") setOrgEmail(org.email);
        if (typeof org.phone === "string") setOrgPhone(org.phone);
        setShowAdvanced(true);
      }
      toastSuccess("Đã điền thông tin cơ bản từ file.");
    } catch (e) {
      toastError(
        e instanceof SyntaxError ? "Không đọc được nội dung file." : e,
        "Nhập từ file thất bại."
      );
    }
  }, []);

  // Kiểm tra trùng tên giải khi BTC gõ (debounce), bỏ qua khi tên giữ nguyên.
  useEffect(() => {
    if (!event || !canEditProfile(event.status)) return;
    const trimmed = name.trim();
    if (!trimmed || trimmed.toLowerCase() === (event.name ?? "").trim().toLowerCase()) {
      setNameTaken(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const res = await checkEventNameAvailability(trimmed, event.id);
        if (!cancelled) setNameTaken(res.available ? null : res.message || "Tên giải đã được sử dụng.");
      } catch {
        // Lỗi mạng: không chặn, BE vẫn kiểm tra khi lưu.
      }
    }, 400);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, event]);

  const handleSave = useCallback(async () => {
    if (saving || !event) return;

    const editable = canEditProfile(event.status);
    const today = todayYmdLocal();
    if (editable) {
      const nameTrim = name.trim();
      if (!nameTrim) {
        toastError("Vui lòng nhập tên giải.");
        return;
      }
      if (nameTrim.toLowerCase() !== (event.name ?? "").trim().toLowerCase()) {
        try {
          const res = await checkEventNameAvailability(nameTrim, event.id);
          if (!res.available) {
            const msg = res.message || "Tên giải đã được sử dụng. Vui lòng chọn tên khác.";
            setNameTaken(msg);
            toastError(msg);
            return;
          }
        } catch {
          // BE vẫn chặn trùng tên khi lưu.
        }
      }
      if (!provinceKey) {
        toastError("Vui lòng chọn tỉnh / thành phố.");
        return;
      }
      if (!date) {
        toastError("Vui lòng chọn ngày tổ chức.");
        return;
      }
      if (date <= today) {
        toastError("Ngày tổ chức phải sau hôm nay (không chọn hôm nay hoặc quá khứ).");
        return;
      }
      if (endDate) {
        if (endDate <= today) {
          toastError("Ngày kết thúc phải sau hôm nay.");
          return;
        }
        if (endDate < date) {
          toastError("Ngày kết thúc không được trước ngày tổ chức.");
          return;
        }
      }
    }

    if (editable) {
      if (Boolean(opensIso) !== Boolean(closesIso)) {
        toastError("Vui lòng nhập đầy đủ cả ngày mở và ngày đóng đăng ký.");
        return;
      }
      if (closingTimeInvalid) {
        toastError(REGISTRATION_ORDER_ERROR);
        return;
      }
      if (date) {
        const raceStart = new Date(`${date}T00:00:00`);
        if (opensIso && new Date(opensIso) >= raceStart) {
          toastError("Mở đăng ký phải trước ngày tổ chức giải.");
          return;
        }
        if (closesIso && new Date(closesIso) >= raceStart) {
          toastError("Đóng đăng ký phải trước ngày tổ chức giải.");
          return;
        }
      }
      if (
        closesIso &&
        event.packageExpiresAtUtc &&
        new Date(closesIso) > new Date(event.packageExpiresAtUtc)
      ) {
        toastError("Đóng ĐK không được sau hạn gói tổ chức.");
        return;
      }
    }

    const hasBank =
      Boolean(accountHolder.trim()) ||
      Boolean(accountNumber.trim()) ||
      Boolean(bankName.trim()) ||
      Boolean(branch.trim()) ||
      Boolean(transferNote.trim());
    const phoneTrim = orgPhone.trim();
    const emailTrim = orgEmail.trim();
    const nameTrim = orgName.trim() || event.organizer?.name || "";

    if (hasBank || phoneTrim || emailTrim) {
      if (!nameTrim) {
        toastError("Vui lòng nhập tên ban tổ chức.");
        return;
      }
      if (!emailTrim || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrim)) {
        toastError("Vui lòng nhập email ban tổ chức hợp lệ.");
        return;
      }
      if (isPlaceholderOrgEmail(emailTrim)) {
        toastError("Vui lòng nhập email ban tổ chức thật (không dùng email tạm).");
        return;
      }
      if (phoneTrim && !isValidVnMobile(phoneTrim)) {
        toastError("Số điện thoại không hợp lệ (VD: 0901234567 hoặc +84901234567).");
        return;
      }
      if (hasBank && !phoneTrim) {
        toastError("Cần nhập SĐT ban tổ chức trước khi lưu tài khoản giải ngân.");
        return;
      }
    }

    setSaving(true);
    try {
      const org = event.organizer;
      const shouldPatchOrganizer = hasBank || Boolean(phoneTrim) || Boolean(emailTrim);

      let removed: RemovedStaffDto[] = [];
      if (editable) {
        const saved = (await updateEventProfile(eventId, {
          name: name.trim() || undefined,
          tagline: tagline.trim() || undefined,
          location: composeLocation(locationDetail, provinceKey) || undefined,
          date: date || undefined,
          endDate: endDate || undefined,
          clearEndDate: !endDate,
          description: description.trim() || undefined,
          bannerImage: bannerImage || undefined,
          setRegistrationWindow: true,
          registrationOpensAtUtc: opensIso,
          registrationClosesAtUtc: closesIso,
          ...(event.packagePurchaseId
            ? {}
            : { totalRunners: totalRunners || undefined }),
          ...(shouldPatchOrganizer
            ? {
                organizer: {
                  name: nameTrim,
                  email: emailTrim,
                  phone: phoneTrim,
                  legalEntity: org?.legalEntity,
                  website: org?.website,
                  beneficiaryAccount: hasBank
                    ? {
                        accountHolder: accountHolder.trim() || undefined,
                        accountNumber: accountNumber.trim() || undefined,
                        bankName: bankName.trim() || undefined,
                        branch: branch.trim() || undefined,
                        transferNote: transferNote.trim() || undefined,
                      }
                    : org?.beneficiaryAccount,
                },
              }
            : {}),
        })) as { removedStaff?: RemovedStaffDto[] } | null;
        removed = saved?.removedStaff ?? [];
      }
      setRemovedStaff(removed);

      if (!editable) {
        await updateEventProfile(eventId, {
          setRegistrationWindow: true,
          registrationOpensAtUtc: opensIso,
          registrationClosesAtUtc: closesIso,
        });
      }
      const refreshed = await getEventById(eventId);
      setEvent(refreshed);
      // BE xóa ngày áp dụng của các loại vé khi BTC chọn lại ngày mở đăng ký.
      const pricingDatesCleared =
        JSON.stringify(event.ticketPricing ?? {}) !==
        JSON.stringify(refreshed.ticketPricing ?? {});
      toastSuccess(
        pricingDatesCleared
          ? "Đã lưu thông tin cơ bản. Ngày mở đăng ký đã thay đổi nên ngày áp dụng của các loại vé đã được xóa, vui lòng chọn lại ở mục Cự ly & giá vé."
          : "Đã lưu thông tin cơ bản."
      );
      if (removed.length > 0) toastInfo(removedStaffNotice(removed));
    } catch (e) {
      const msg = e instanceof Error ? e.message : "";
      if (msg.includes("đã được sử dụng")) setNameTaken(msg);
      toastError(e, "Lưu thất bại.");
    } finally {
      setSaving(false);
    }
  }, [
    saving,
    event,
    eventId,
    name,
    tagline,
    provinceKey,
    locationDetail,
    date,
    endDate,
    description,
    bannerImage,
    totalRunners,
    opensIso,
    closesIso,
    closingTimeInvalid,
    orgName,
    orgEmail,
    orgPhone,
    accountHolder,
    accountNumber,
    bankName,
    branch,
    transferNote,
  ]);

  if (loading) {
    return (
      <div className="flex min-h-[40vh] flex-col items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="mt-3 text-sm text-muted-foreground">Đang tải…</p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="py-16 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <h1 className="mt-4 text-xl font-bold">Không tìm thấy giải</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error}</p>
        <Link href="/my-events" className="mt-6 inline-block text-sm font-bold text-orange-600">
          Về danh sách
        </Link>
      </div>
    );
  }

  const editable = canEditProfile(event.status);
  const bannerUrl = bannerImage ? mediaDisplayUrl(bannerImage) : null;
  // Thời điểm mở/đóng đăng ký chỉ được chỉnh khi giải còn Draft/Rejected
  // để bảo toàn tính nhất quán với các đợt giá vé và hồ sơ đã gửi/được Manager duyệt.
  const canEditWindow = editable;

  return (
    <div className="space-y-6">
      <EventProfileSectionHeader
        eventId={eventId}
        eventName={name || event.name}
        status={event.status}
        title="Thông tin cơ bản"
        description={
          canEditProfile(event.status) ? (
            <span>
              BTC được điền sẵn từ hồ sơ đăng nhập khi trống. Gửi duyệt tại{" "}
              <Link
                href={`/organizer/events/${eventId}/profile/open-registration`}
                className="font-bold text-orange-600 hover:underline"
              >
                Hồ sơ · gửi duyệt
              </Link>
              .
            </span>
          ) : undefined
        }
        actions={
          <>
            {editable ? (
              <>
                <input
                  ref={importRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleImportBasic(f);
                    e.target.value = "";
                  }}
                />
                <button
                  type="button"
                  onClick={() => importRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-bold hover:border-orange-300 hover:text-orange-600"
                >
                  <Upload className="h-4 w-4" />
                  Nhập từ file
                </button>
              </>
            ) : null}
            {(editable || canEditWindow) && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="inline-flex items-center gap-2 rounded-full border border-border px-4 py-2.5 text-sm font-bold hover:border-orange-300 hover:text-orange-600 disabled:opacity-50"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Lưu
              </button>
            )}
          </>
        }
      />

      {removedStaff.length > 0 ? (
        <div
          role="alert"
          className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <p className="min-w-0 flex-1">
            {removedStaffNotice(removedStaff)}{" "}
            <Link
              href={eventStaffHref(eventId)}
              className="font-bold text-orange-700 hover:underline"
            >
              Phân công lại nhân sự
            </Link>
          </p>
          <button
            type="button"
            onClick={() => setRemovedStaff([])}
            className="text-xs font-semibold text-amber-900 hover:underline"
          >
            Đóng
          </button>
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <ImageIcon className="h-4 w-4 text-orange-500" /> Ảnh banner
          </h2>
          <div className="relative h-44 overflow-hidden rounded-xl border border-border/60">
            {bannerUrl ? (
              <Image
                src={bannerUrl}
                alt="Banner"
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 50vw"
              />
            ) : (
              <div className="absolute inset-0" style={{ background: DEFAULT_GRADIENT }} />
            )}
          </div>
          {editable && (
            <div className="mt-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleBannerUpload(f);
                }}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-xs font-semibold hover:bg-muted disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImageIcon className="h-3.5 w-3.5" />
                )}
                {uploading ? "Đang tải…" : "Đổi ảnh banner"}
              </button>
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
          <h2 className="mb-3 flex items-center gap-2 text-sm font-bold">
            <FileText className="h-4 w-4 text-orange-500" /> Thông tin giải
          </h2>
          <div className="space-y-3">
            <Field label="Tên giải" required>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={!editable}
                aria-invalid={Boolean(nameTaken)}
                className={`${inputClass}${nameTaken ? " border-red-500 focus:border-red-500 focus:ring-red-500/20" : ""}`}
              />
              {nameTaken ? (
                <p className="mt-1 text-xs text-red-500">{nameTaken}</p>
              ) : (
                editable && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Tên giải là duy nhất trên toàn hệ thống.
                  </p>
                )
              )}
            </Field>
            <Field label="Tagline">
              <input
                type="text"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
                disabled={!editable}
                className={inputClass}
              />
            </Field>
            <OrganizerLocationFields
              provinceKey={provinceKey}
              detail={locationDetail}
              onProvinceChange={setProvinceKey}
              onDetailChange={setLocationDetail}
              disabled={!editable}
              inputClassName={inputClass}
            />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Ngày tổ chức" required icon={Calendar}>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={!editable}
                  min={tomorrowYmdLocal()}
                  className={inputClass}
                />
              </Field>
              <Field label="Ngày kết thúc" icon={Calendar}>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  disabled={!editable}
                  min={date && date > tomorrowYmdLocal() ? date : tomorrowYmdLocal()}
                  className={inputClass}
                />
              </Field>
            </div>
            <Field
              label="Quy mô VĐV"
              icon={Users}
            >
              <input
                type="number"
                value={totalRunners || ""}
                onChange={(e) => setTotalRunners(Number(e.target.value) || 0)}
                disabled={!editable || Boolean(event.packagePurchaseId)}
                min={0}
                className={inputClass}
              />
              {event.packagePurchaseId ? (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Theo gói — không chỉnh sửa.
                  {event.packageExpiresAtUtc
                    ? ` Hết hạn: ${new Date(event.packageExpiresAtUtc).toLocaleDateString("vi-VN")}.`
                    : null}
                </p>
              ) : null}
            </Field>
          </div>
        </section>

        <section
          id="registration-window"
          className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm lg:col-span-2 scroll-mt-24"
        >
          <h2 className="mb-3 text-sm font-bold">Lịch mở / đóng đăng ký</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Bắt buộc nhập đủ cả ngày mở và ngày đóng trước khi thiết lập giá vé cự ly hoặc gửi duyệt.
            Đăng ký mở từ 00:00 ngày mở và đóng lúc 23:59 ngày đóng (giờ Việt Nam).
            Job hệ thống tự mở ĐK khi tới giờ (giải đã Approved) và tự đóng khi tới hạn.
            Mở/đóng ĐK phải trước ngày tổ chức; ngày đóng không trước ngày mở; không sau hạn gói.
            Chọn lại ngày mở ĐK sẽ xóa ngày áp dụng của các loại vé ở mục Cự ly &amp; giá vé.
          </p>
          {!canEditWindow && (
            <p className="mb-3 rounded-xl bg-muted px-3 py-2 text-xs text-muted-foreground">
              Lịch mở/đóng đăng ký đã được khóa sau khi gửi duyệt để giữ đúng các đợt giá vé đã công bố.
              Nếu cần mở hoặc đóng đột xuất, sử dụng nút Mở/Đóng ĐK tại mục{" "}
              <Link
                href={`/organizer/events/${eventId}/profile/open-registration`}
                className="font-semibold text-orange-600 hover:underline"
              >
                Hồ sơ · gửi duyệt
              </Link>
              .
            </p>
          )}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Mở đăng ký" htmlFor="registration-opens-at" required>
              <input
                id="registration-opens-at"
                type="date"
                min={minimumWindowAt}
                value={opensAt}
                onChange={(e) => setOpensAt(e.target.value)}
                disabled={!canEditWindow}
                className={inputClass}
              />
            </Field>
            <Field label="Đóng đăng ký" htmlFor="registration-closes-at" required>
              <input
                id="registration-closes-at"
                type="date"
                min={minimumClosesPickerAt}
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
                disabled={!canEditWindow}
                aria-invalid={closingTimeInvalid || undefined}
                aria-describedby={closingTimeInvalid ? "registration-order-error" : undefined}
                className={inputClass}
              />
              {closingTimeInvalid && (
                <p id="registration-order-error" className="mt-1 text-xs text-destructive">
                  {REGISTRATION_ORDER_ERROR}
                </p>
              )}
            </Field>
          </div>
        </section>

        <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold">Mô tả giải</h2>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            disabled={!editable}
            rows={3}
            placeholder="Giới thiệu ngắn về giải chạy…"
            className={inputClass}
          />
        </section>

        <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm lg:col-span-2">
          <h2 className="mb-1 text-sm font-bold">Liên hệ ban tổ chức</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            Tự điền từ hồ sơ tài khoản khi trống. Cần có trước khi lưu TK giải ngân
            hoặc gửi duyệt.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Field label="Tên BTC" required>
              <input
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                disabled={!editable}
                className={inputClass}
              />
            </Field>
            <Field label="SĐT BTC" required>
              <input
                type="tel"
                value={orgPhone}
                onChange={(e) => setOrgPhone(e.target.value)}
                disabled={!editable}
                placeholder="0901234567"
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label="Email BTC" required>
                <input
                  type="email"
                  value={orgEmail}
                  onChange={(e) => setOrgEmail(e.target.value)}
                  disabled={!editable}
                  placeholder="btc@example.com"
                  className={inputClass}
                />
              </Field>
            </div>
          </div>
        </section>

        {/* Tạm ẩn mục "Tài khoản nhận giải ngân (nâng cao)"; dữ liệu ngân hàng đã có vẫn được giữ khi lưu.
        <div className="lg:col-span-2">
          <button
            type="button"
            onClick={() => setShowAdvanced((v) => !v)}
            className="flex w-full items-center justify-between rounded-2xl border border-border/60 bg-card px-5 py-3 text-left text-sm font-bold shadow-sm hover:border-orange-300"
          >
            <span>Tài khoản nhận giải ngân (nâng cao)</span>
            <ChevronDown
              className={`h-4 w-4 text-muted-foreground transition ${
                showAdvanced ? "rotate-180" : ""
              }`}
            />
          </button>
          {showAdvanced ? (
            <section className="mt-3 rounded-2xl border border-border/60 bg-card p-5 shadow-sm">
              <p className="mb-3 text-xs text-muted-foreground">
                Đồng bộ với <strong>Ví &amp; giải ngân</strong>. Cần SĐT BTC hợp
                lệ ở trên.
              </p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field label="Ngân hàng">
                  <input
                    type="text"
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    disabled={!editable}
                    className={inputClass}
                  />
                </Field>
                <Field label="Số tài khoản">
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    disabled={!editable}
                    className={inputClass}
                  />
                </Field>
                <Field label="Chủ tài khoản">
                  <input
                    type="text"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    disabled={!editable}
                    className={inputClass}
                  />
                </Field>
                <Field label="Chi nhánh">
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    disabled={!editable}
                    placeholder="Đà Nẵng, Hà Nội,…"
                    className={inputClass}
                  />
                </Field>
                <div className="sm:col-span-2">
                  <Field label="Nội dung CK giải ngân (gợi ý)">
                    <input
                      type="text"
                      value={transferNote}
                      onChange={(e) => setTransferNote(e.target.value)}
                      disabled={!editable}
                      placeholder="Giai ngan BTC + ten giải"
                      className={inputClass}
                    />
                  </Field>
                </div>
              </div>
            </section>
          ) : null}
        </div>
        */}
      </div>
    </div>
  );
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm disabled:opacity-60 focus:border-orange-500/50 focus:outline-none focus:ring-2 focus:ring-orange-500/20";

function isPlaceholderPhone(phone?: string | null): boolean {
  const digits = String(phone || "").replace(/\D/g, "");
  return !digits || /^0+$/.test(digits);
}

function isPlaceholderOrgEmail(email?: string | null): boolean {
  const e = String(email || "").toLowerCase();
  return !e || e.includes("pending-") || e.includes("@update.raceday.vn");
}

/** Khớp BE VietnamPhone: 03/05/07/08/09 + 8 số, hoặc +84… */
function isValidVnMobile(phone: string): boolean {
  const normalized = phone.trim().replace(/[\s.\-()]/g, "");
  return /^(0|\+84)(3|5|7|8|9)\d{8}$/.test(normalized);
}

function Field({
  label,
  htmlFor,
  required,
  icon: Icon,
  children,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  icon?: typeof Calendar;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        {Icon && <Icon className="h-3 w-3" />}
        {label}
        {required && <span className="text-red-500">*</span>}
      </label>
      {children}
    </div>
  );
}
