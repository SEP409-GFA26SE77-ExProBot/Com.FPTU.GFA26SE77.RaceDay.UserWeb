"use client";
import { getAuthUser } from "@/stores/auth-store";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  User,
} from "lucide-react";
import {
  changePassword,
  getMyProfile,
  updateAuthAvatar,
  updateMyProfile,
  uploadMyAvatar,
} from "@/api/auth";
import {
  genderToApiNumber,
  genderToFormValue,
  profileDobToDateInput,
  type IdentityPhotoUploadDto,
  type MyProfileDto,
} from "@/dto/auth.dto";
import { getApiErrorMessage } from "@/lib/error";
import { isValidDateOfBirth, isValidOptionalVietnamPhone, MSG } from "@/lib/input-rules";
import {
  applyCardFields,
  identityNumberProblem,
  type IdentityFormField,
} from "@/lib/identity-photo";
import { internalPath, missingProfileLabels } from "@/lib/profile-completeness";
import { mediaDisplayUrl } from "@/lib/media-url";
import { PAGE_SHELL } from "@/lib/page-shell";
import { toastSuccess } from "@/lib/toast";
import { useAuthStore } from "@/stores/auth-store";
import IdentityPhotoField from "@/components/runner/IdentityPhotoField";
import PageLoading from "@/components/ui/PageLoading";

type ProfileForm = {
  fullName: string;
  idNumber: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
};

function ProfileEditContent() {
  const router = useRouter();
  /** Trang đã chặn vì hồ sơ chưa đủ (đăng ký giải, vé): lưu đủ thì quay lại đúng chỗ. */
  const returnTo = internalPath(useSearchParams().get("from"));
  const fileRef = useRef<HTMLInputElement>(null);
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [profile, setProfile] = useState<MyProfileDto | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [form, setForm] = useState<ProfileForm>({
    fullName: "",
    idNumber: "",
    email: "",
    phone: "",
    gender: "",
    dateOfBirth: "",
  });
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>(
    {}
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileSaved, setProfileSaved] = useState(false);
  const [profileApiError, setProfileApiError] = useState<string | null>(null);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);
  /** Ô vừa bị sửa theo CCCD, để VĐV kiểm tra lại trước khi lưu. */
  const [corrected, setCorrected] = useState<IdentityFormField[]>([]);
  /** Ảnh tải xong thì điền vào nội dung form lúc đó, không phải lúc bắt đầu tải. */
  const latestForm = useRef(form);
  useEffect(() => {
    latestForm.current = form;
  }, [form]);
  /** File staged — chỉ upload khi bấm Lưu hồ sơ */
  const [pendingAvatar, setPendingAvatar] = useState<File | null>(null);
  const [pendingAvatarPreview, setPendingAvatarPreview] = useState<
    string | null
  >(null);

  const [pw, setPw] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({});
  const [savingPw, setSavingPw] = useState(false);
  const [pwSaved, setPwSaved] = useState(false);
  const [pwApiError, setPwApiError] = useState<string | null>(null);

  useEffect(() => {
    const authenticatedUser = getAuthUser();
    setLoggedIn(Boolean(authenticatedUser));
    setUsername(getAuthUser()?.username || "");
    if (!authenticatedUser) {
      setReady(true);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const me = await getMyProfile();
        if (cancelled) return;
        setProfile(me);
        updateAuthAvatar(me.avatarUrl);
        setForm({
          fullName: me.fullName || "",
          idNumber: me.idNumber || "",
          email: me.email || "",
          phone: me.phone || "",
          gender: genderToFormValue(me.gender),
          dateOfBirth: profileDobToDateInput(me.dateOfBirth),
        });
        setLoadError(null);
      } catch (e) {
        if (!cancelled) {
          setLoadError(
            getApiErrorMessage(e, "Không tải được hồ sơ cá nhân.")
          );
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const idNumberProblem = identityNumberProblem(
    form.idNumber,
    profile?.hasIdentityPhoto ? profile.identityDocumentType : null
  );
  /** Số đã lưu từ trước mà không đổi thì không chặn lưu các ô khác, chỉ nhắc dưới ô. */
  const idNumberChanged =
    form.idNumber.trim().toUpperCase() !== (profile?.idNumber ?? "").trim().toUpperCase();

  const setIdentityField = (field: IdentityFormField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setCorrected((current) => current.filter((name) => name !== field));
  };

  const handlePhotoUploaded = (result: IdentityPhotoUploadDto) => {
    const saved = {
      hasIdentityPhoto: true,
      identityPhotoUploadedAt: result.uploadedAt,
      identityDocumentType: result.documentType,
      isGuardianDocument: result.isGuardianDocument,
    };
    const next = profile && {
      ...profile,
      ...saved,
      missingProfileFields: profile.missingProfileFields?.filter((field) => field !== "identityPhoto"),
    };
    if (next) {
      setProfile(next);
      useAuthStore.getState().setUser(next);
    }
    const filled = result.fields ? applyCardFields(latestForm.current, result.fields) : null;
    if (filled && Object.keys(filled.values).length > 0) {
      setForm((current) => ({ ...current, ...filled.values }));
      setCorrected(filled.corrected);
      setProfileErrors({});
      setPhotoNotice("Đã lưu ảnh và điền thông tin theo CCCD. Kiểm tra lại rồi bấm «Lưu hồ sơ».");
    } else {
      setPhotoNotice(
        next?.missingProfileFields?.length
          ? "Đã lưu ảnh. Nhập đủ thông tin bên dưới rồi bấm «Lưu hồ sơ»."
          : "Đã lưu ảnh."
      );
    }
    setProfileSaved(false);
  };

  const validateProfile = () => {
    const e: Record<string, string> = {};
    if (!form.fullName.trim()) e.fullName = "Vui lòng nhập họ tên";
    else if (form.fullName.trim().length > 100)
      e.fullName = "Họ tên tối đa 100 ký tự.";
    if (form.phone.trim() && !isValidOptionalVietnamPhone(form.phone))
      e.phone = MSG.phone;
    if (idNumberProblem && idNumberChanged) e.idNumber = idNumberProblem;
    if (form.dateOfBirth && !isValidDateOfBirth(form.dateOfBirth))
      e.dateOfBirth = MSG.dateOfBirth;
    setProfileErrors(e);
    return Object.keys(e).length === 0;
  };

  const clearPendingAvatar = () => {
    setPendingAvatar(null);
    setPendingAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileRef.current) fileRef.current.value = "";
  };

  useEffect(() => {
    return () => {
      if (pendingAvatarPreview) URL.revokeObjectURL(pendingAvatarPreview);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ revoke khi unmount
  }, []);

  const handleSaveProfile = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (photoBusy || !validateProfile()) return;
    setSavingProfile(true);
    setProfileApiError(null);
    setProfileSaved(false);
    try {
      let next = profile;
      if (pendingAvatar) {
        next = await uploadMyAvatar(pendingAvatar);
        clearPendingAvatar();
      }
      const updated = await updateMyProfile({
        fullName: form.fullName.trim(),
        idNumber: form.idNumber.trim(),
        phone: form.phone.trim() || null,
        dateOfBirth: form.dateOfBirth || null,
        gender: genderToApiNumber(form.gender),
        avatarUrl: next?.avatarUrl ?? profile?.avatarUrl,
      });
      setProfile(updated);
      setForm((current) => ({ ...current, idNumber: updated.idNumber || "" }));
      updateAuthAvatar(updated.avatarUrl);
      setCorrected([]);
      setPhotoNotice(null);
      if (returnTo && !updated.missingProfileFields?.length) {
        toastSuccess("Đã lưu hồ sơ.");
        router.push(returnTo);
        return;
      }
      setProfileSaved(true);
    } catch (err) {
      setProfileApiError(
        getApiErrorMessage(err, "Cập nhật hồ sơ thất bại.")
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarPick = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setProfileApiError("Chỉ chọn file ảnh.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setProfileApiError("Ảnh tối đa 2MB.");
      return;
    }
    setProfileApiError(null);
    setPendingAvatarPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setPendingAvatar(file);
  };

  const validatePw = () => {
    const e: Record<string, string> = {};
    if (!pw.currentPassword) e.currentPassword = "Nhập mật khẩu hiện tại";
    if (pw.newPassword.length < 8)
      e.newPassword = "Mật khẩu mới tối thiểu 8 ký tự";
    if (pw.newPassword !== pw.confirmPassword)
      e.confirmPassword = "Xác nhận mật khẩu không khớp";
    setPwErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleChangePassword = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!validatePw()) return;
    setSavingPw(true);
    setPwApiError(null);
    setPwSaved(false);
    try {
      await changePassword({
        currentPassword: pw.currentPassword,
        newPassword: pw.newPassword,
      });
      setPwSaved(true);
      setPw({ currentPassword: "", newPassword: "", confirmPassword: "" });
    } catch (err) {
      setPwApiError(getApiErrorMessage(err, "Đổi mật khẩu thất bại."));
    } finally {
      setSavingPw(false);
    }
  };

  if (!ready) {
    return (
      <PageLoading
        title="Đang tải hồ sơ…"
        description="Lấy thông tin cá nhân từ máy chủ."
        icon={User}
      />
    );
  }

  if (!loggedIn) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <LogIn className="h-10 w-10 text-orange-500" />
        <h1 className="text-xl font-bold">Cần đăng nhập</h1>
        <Link
          href={`/login?from=${encodeURIComponent(
            returnTo ? `/profile/edit?from=${encodeURIComponent(returnTo)}` : "/profile/edit"
          )}`}
          className="rounded-full bg-orange-500 px-5 py-2.5 text-sm font-semibold text-white"
        >
          Đăng nhập
        </Link>
      </div>
    );
  }

  const inputClass = (field: string) =>
    `w-full rounded-xl border ${
      profileErrors[field]
        ? "border-red-400 focus:border-red-500 focus:ring-red-500/20"
        : "border-border focus:border-orange-500/50 focus:ring-orange-500/20"
    } bg-background py-2.5 px-4 text-sm outline-none transition-all focus:ring-2`;

  const displayName = profile?.fullName || profile?.username || username;
  const initial = (displayName || "U").charAt(0).toUpperCase();
  const avatarSrc =
    pendingAvatarPreview ||
    (profile?.avatarUrl ? mediaDisplayUrl(profile.avatarUrl) : null);
  const missing = missingProfileLabels(profile?.missingProfileFields);
  const correctedNote = (field: IdentityFormField) =>
    corrected.includes(field) ? (
      <p id={`profile-${field}-corrected`} className="mt-1 text-xs font-medium text-emerald-700">
        Đã sửa theo CCCD
      </p>
    ) : null;
  const describedBy = (field: IdentityFormField) =>
    corrected.includes(field) ? `profile-${field}-corrected` : undefined;

  return (
    <div className={`${PAGE_SHELL} max-w-5xl py-7 space-y-6`}>
      <Link
        href={returnTo ?? "/profile"}
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {returnTo ? "Quay lại trang trước" : "Về hồ sơ"}
      </Link>

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          Chỉnh sửa hồ sơ
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Tài khoản{" "}
          <span className="font-semibold text-foreground">
            {profile?.username || username}
          </span>
          . Email đăng nhập không đổi tại đây.
        </p>
      </div>

      {loadError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {loadError}
        </div>
      ) : null}

      {missing.length > 0 ? (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <p>
            <strong className="block font-semibold">Hồ sơ chưa đủ để đăng ký giải</strong>
            Còn thiếu: {missing.map((label) => label.charAt(0).toLowerCase() + label.slice(1)).join(", ")}.
          </p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        {/* Card ảnh đại diện */}
        <section className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm h-fit space-y-4">
          <h2 className="text-sm font-bold flex items-center gap-2">
            <Camera className="h-4 w-4 text-orange-500" />
            Ảnh đại diện
          </h2>
          <div className="flex flex-col items-center gap-3">
            <div className="relative h-28 w-28 overflow-hidden rounded-full border-2 border-orange-500/40 bg-gradient-to-tr from-orange-500 to-amber-500 shadow-md">
              {avatarSrc ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={avatarSrc}
                  alt="Avatar"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-3xl font-extrabold text-white">
                  {initial}
                </span>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              className="hidden"
              onChange={(e) =>
                void handleAvatarPick(e.target.files?.[0] ?? null)
              }
            />
            <button
              type="button"
              disabled={savingProfile}
              onClick={() => fileRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-border px-3 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-50"
            >
              <Camera className="h-4 w-4" />
              {pendingAvatar ? "Đổi ảnh khác" : "Chọn ảnh"}
            </button>
            {pendingAvatar ? (
              <p className="text-center text-[11px] text-orange-600 font-medium">
                Ảnh mới sẽ lưu khi bấm Lưu hồ sơ.
              </p>
            ) : (
              <p className="text-center text-[11px] text-muted-foreground">
                JPG / PNG / WEBP · tối đa 2MB
              </p>
            )}
          </div>
        </section>

        <div className="space-y-6 min-w-0">
          {profile ? (
            <IdentityPhotoField
              profile={profile}
              dateOfBirth={form.dateOfBirth}
              disabled={savingProfile}
              onBusyChange={setPhotoBusy}
              onUploaded={handlePhotoUploaded}
            />
          ) : null}

          <form
            onSubmit={handleSaveProfile}
            className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6 space-y-4 shadow-sm"
            noValidate
          >
            <h2 className="text-sm font-bold flex items-center gap-2">
              <User className="h-4 w-4 text-orange-500" />
              Thông tin cá nhân
            </h2>

            {profileApiError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {profileApiError}
              </div>
            ) : null}
            {profileSaved ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Đã lưu hồ sơ cá nhân.
              </div>
            ) : null}
            {photoNotice ? (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-start gap-2"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {photoNotice}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="profile-full-name" className="block text-xs font-semibold mb-1.5">
                  Họ và tên *
                </label>
                <input
                  id="profile-full-name"
                  value={form.fullName}
                  onChange={(e) => setIdentityField("fullName", e.target.value)}
                  className={inputClass("fullName")}
                  disabled={savingProfile}
                  aria-describedby={describedBy("fullName")}
                />
                {correctedNote("fullName")}
                {profileErrors.fullName ? (
                  <p className="mt-1 text-xs text-red-500">
                    {profileErrors.fullName}
                  </p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold mb-1.5">
                  Email
                </label>
                <input
                  value={form.email}
                  disabled
                  className="w-full rounded-xl border border-border bg-muted/40 py-2.5 px-4 text-sm text-muted-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Số điện thoại
                </label>
                <input
                  value={form.phone}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, phone: e.target.value }))
                  }
                  className={inputClass("phone")}
                  disabled={savingProfile}
                  placeholder="0912 345 678"
                />
                {profileErrors.phone ? (
                  <p className="mt-1 text-xs text-red-500">
                    {profileErrors.phone}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="profile-gender" className="block text-xs font-semibold mb-1.5">
                  Giới tính
                </label>
                <select
                  id="profile-gender"
                  value={form.gender}
                  onChange={(e) => setIdentityField("gender", e.target.value)}
                  className={inputClass("gender")}
                  disabled={savingProfile}
                  aria-describedby={describedBy("gender")}
                >
                  <option value="">Chưa chọn</option>
                  <option value="Male">Nam</option>
                  <option value="Female">Nữ</option>
                  <option value="Other">Khác</option>
                </select>
                {correctedNote("gender")}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="profile-identity-number" className="block text-xs font-semibold mb-1.5">
                  Số CCCD hoặc hộ chiếu
                </label>
                <input
                  id="profile-identity-number"
                  type="text"
                  value={form.idNumber}
                  onChange={(e) => setIdentityField("idNumber", e.target.value)}
                  className={inputClass("idNumber")}
                  disabled={savingProfile}
                  maxLength={30}
                  autoCapitalize="characters"
                  spellCheck={false}
                  aria-invalid={Boolean(profileErrors.idNumber)}
                  aria-describedby={
                    profileErrors.idNumber
                      ? "profile-identity-number-error"
                      : idNumberProblem && !idNumberChanged
                        ? "profile-identity-number-note"
                        : describedBy("idNumber")
                  }
                  placeholder="Số CCCD hoặc hộ chiếu"
                />
                {profileErrors.idNumber ? (
                  <p id="profile-identity-number-error" className="mt-1 text-xs text-red-500">{profileErrors.idNumber}</p>
                ) : idNumberProblem && !idNumberChanged ? (
                  <p id="profile-identity-number-note" className="mt-1 text-xs text-amber-800">{idNumberProblem}</p>
                ) : null}
                {correctedNote("idNumber")}
              </div>

              <div className="sm:col-span-2 sm:max-w-xs">
                <label htmlFor="profile-date-of-birth" className="block text-xs font-semibold mb-1.5">
                  Ngày sinh
                </label>
                <input
                  id="profile-date-of-birth"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => setIdentityField("dateOfBirth", e.target.value)}
                  className={inputClass("dateOfBirth")}
                  disabled={savingProfile}
                  aria-describedby={describedBy("dateOfBirth")}
                />
                {correctedNote("dateOfBirth")}
                {profileErrors.dateOfBirth ? (
                  <p className="mt-1 text-xs text-red-500">
                    {profileErrors.dateOfBirth}
                  </p>
                ) : null}
              </div>
            </div>

            <button
              type="submit"
              disabled={savingProfile || photoBusy}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {savingProfile ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : null}
              Lưu hồ sơ
            </button>
          </form>

          <form
            onSubmit={handleChangePassword}
            className="rounded-2xl border border-border/60 bg-card p-5 sm:p-6 space-y-4 shadow-sm"
            noValidate
          >
            <h2 className="text-sm font-bold flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-orange-500" />
              Đổi mật khẩu
            </h2>

            {pwApiError ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {pwApiError}
              </div>
            ) : null}
            {pwSaved ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Đã đổi mật khẩu.
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  {
                    key: "currentPassword",
                    label: "Mật khẩu hiện tại",
                    autoComplete: "current-password",
                    span: true,
                  },
                  {
                    key: "newPassword",
                    label: "Mật khẩu mới",
                    autoComplete: "new-password",
                    span: false,
                  },
                  {
                    key: "confirmPassword",
                    label: "Xác nhận mật khẩu mới",
                    autoComplete: "new-password",
                    span: false,
                  },
                ] as const
              ).map((f) => (
                <div
                  key={f.key}
                  className={f.span ? "sm:col-span-2" : undefined}
                >
                  <label className="block text-xs font-semibold mb-1.5">
                    {f.label}
                  </label>
                  <input
                    type="password"
                    autoComplete={f.autoComplete}
                    value={pw[f.key]}
                    onChange={(e) =>
                      setPw((p) => ({ ...p, [f.key]: e.target.value }))
                    }
                    className={`w-full rounded-xl border ${
                      pwErrors[f.key]
                        ? "border-red-400"
                        : "border-border focus:border-orange-500/50"
                    } bg-background py-2.5 px-4 text-sm outline-none focus:ring-2 focus:ring-orange-500/20`}
                    disabled={savingPw}
                  />
                  {pwErrors[f.key] ? (
                    <p className="mt-1 text-xs text-red-500">{pwErrors[f.key]}</p>
                  ) : null}
                </div>
              ))}
            </div>

            <button
              type="submit"
              disabled={savingPw}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-border px-6 py-2.5 text-sm font-bold hover:bg-muted disabled:opacity-50"
            >
              {savingPw ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Đổi mật khẩu
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function ProfileEditPage() {
  return (
    <Suspense
      fallback={
        <PageLoading
          title="Đang tải hồ sơ…"
          description="Lấy thông tin cá nhân từ máy chủ."
          icon={User}
        />
      }
    >
      <ProfileEditContent />
    </Suspense>
  );
}
