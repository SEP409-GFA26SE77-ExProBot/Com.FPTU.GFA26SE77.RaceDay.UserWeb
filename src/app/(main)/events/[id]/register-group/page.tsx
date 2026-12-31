"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  IdCard,
  Loader2,
  LogIn,
  Pencil,
  Users,
} from "lucide-react";
import { getAuthUser } from "@/stores/auth-store";
import { getEventById, getMyRegistrations } from "@/api/events";
import { getMyProfile } from "@/api/auth";
import {
  checkGroupMember,
  createRegistrationGroup,
  lookupGroupMember,
} from "@/api/registration-groups";
import { genderToFormValue, profileDobToDateInput, type MyProfileDto } from "@/dto/auth.dto";
import type { RaceEventDto } from "@/dto/event.dto";
import type { GroupPlan } from "@/dto/registration-group.dto";
import { formatPrice } from "@/lib/format";
import { getApiErrorMessage } from "@/lib/error";
import { isValidEmail, MSG } from "@/lib/input-rules";
import {
  isProfileIncompleteError,
  missingProfileLabels,
  profileEditHref,
} from "@/lib/profile-completeness";
import { isPublicRegistrationLive } from "@/lib/event-lifecycle";
import { resolveDistanceTicketPrice } from "@/lib/ticket-pricing";
import { useShirtSizes } from "@/hooks/useShirtSizes";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import {
  emptyRunnerForm,
  maskIdNumber,
  normalizeIdNumber,
  profileChangedSinceDraft,
  validateRunnerForm,
  type RunnerFormData,
  type RunnerFormErrors,
} from "@/lib/registration-form";
import {
  buildGroupSlots,
  distanceBadgeLabel,
  duplicateEmailIndex,
  emailKey,
  groupDraftKey,
  lastGroupKey,
  loadGroupPlan,
  LOOKUP_FAILED_MESSAGE,
  memberEmailState,
  proxyMemberErrors,
  saveGroupPlan,
  toGroupMemberInput,
  type MemberLookup,
} from "@/lib/registration-group";
import GroupDistanceModal from "@/components/registration-group/GroupDistanceModal";
import RunnerInfoForm, { DistanceBadge } from "@/components/registration-group/RunnerInfoForm";
import { PaymentPledge, PLEDGE_BOX } from "@/components/registration/Pledge";
import { hasSpecialMedical } from "@/lib/registration-medical";
import DotPagination from "@/components/registration-group/DotPagination";

function RegisterGroupContent() {
  const params = useParams();
  const router = useRouter();
  const eventId = String(params.id);
  const loggedIn = Boolean(getAuthUser());

  const [event, setEvent] = useState<RaceEventDto | null>(null);
  const [pageError, setPageError] = useState<string | null>(null);
  const [plan, setPlan] = useState<GroupPlan | null>(null);
  const [planLoaded, setPlanLoaded] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selfRegistered, setSelfRegistered] = useState(false);

  const [storedMembers, setMembers] = useState<RunnerFormData[]>([]);
  const shirtSizes = useShirtSizes(eventId);
  // Bản nháp có thể còn size BTC đã bỏ: coi như chưa chọn.
  const members = useMemo(
    () =>
      shirtSizes
        ? storedMembers.map((m) => (shirtSizes.includes(m.shirtSize) ? m : { ...m, shirtSize: "" }))
        : storedMembers,
    [storedMembers, shirtSizes]
  );
  const [errors, setErrors] = useState<RunnerFormErrors[]>([]);
  const [completed, setCompleted] = useState<boolean[]>([]);
  const [current, setCurrent] = useState(0);
  const [checking, setChecking] = useState(false);
  /** Kết quả tra email của người được đăng ký hộ, theo email. */
  const [lookups, setLookups] = useState<Record<string, MemberLookup>>({});
  const runningLookups = useRef(new Map<string, Promise<MemberLookup>>());
  const [stepError, setStepError] = useState<string | null>(null);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsError, setTermsError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const distances = useMemo(() => event?.distances || [], [event?.distances]);
  // Chưa tải xong giải thì chưa đủ người trong danh sách: dựng form lúc này sẽ cắt mất nháp của người 2 trở đi.
  const slots = useMemo(
    () => (plan && event ? buildGroupSlots(plan, distances) : []),
    [plan, event, distances]
  );
  const total = slots.length;
  const onReview = total > 0 && current >= total;

  const distanceName = useCallback(
    (id: string) => {
      const d = distances.find((x) => x.id === id);
      return d ? distanceBadgeLabel(d.distanceKm, d.name || d.type) : "Cự ly";
    },
    [distances]
  );
  const priceOf = useCallback(
    (id: string) => {
      const d = distances.find((x) => x.id === id);
      return d ? resolveDistanceTicketPrice(event?.ticketPricing, d).price : 0;
    },
    [distances, event?.ticketPricing]
  );

  // Tải giải + kế hoạch
  useEffect(() => {
    let cancelled = false;
    getEventById(eventId)
      .then((data) => {
        if (!cancelled) setEvent(data);
      })
      .catch((e) => {
        if (!cancelled) setPageError(getApiErrorMessage(e, "Không thể tải thông tin giải."));
      });
    const p = loadGroupPlan(eventId);
    setPlan(p);
    setPlanLoaded(true);
    if (!p) setModalOpen(true);
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  // Chủ tài khoản đã có đăng ký lẻ trên giải?
  useEffect(() => {
    if (!loggedIn) return;
    getMyRegistrations()
      .then((list) =>
        setSelfRegistered(
          list.some(
            (r) =>
              String(r.eventId) === eventId &&
              !r.isProxy &&
              r.status !== "rejected" &&
              r.status !== "cancelled"
          )
        )
      )
      .catch(() => undefined);
  }, [eventId, loggedIn]);

  // Dựng form theo số người: giữ dữ liệu đã nhập (nháp) theo thứ tự
  useEffect(() => {
    if (!plan || total === 0) return;
    let draft: RunnerFormData[] = [];
    try {
      const raw = sessionStorage.getItem(groupDraftKey(eventId));
      if (raw) draft = JSON.parse(raw) as RunnerFormData[];
    } catch {
      /* ignore */
    }
    setMembers((prev) => {
      const source = prev.length > 0 ? prev : draft;
      return slots.map((_, i) => ({ ...emptyRunnerForm(), ...source[i] }));
    });
    setErrors(slots.map(() => ({})));
    setCompleted((prev) => slots.map((_, i) => prev[i] ?? false));
    setCurrent((c) => Math.min(c, total - 1));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan, total, eventId]);

  // Hồ sơ trưởng nhóm phải đủ mới mở form. Prefill người 1 (chính chủ) từ hồ sơ; CCCD luôn theo hồ sơ (kể cả khi có nháp)
  const selfIndex = slots.findIndex((s) => s.isSelf);
  const [profile, setProfile] = useState<MyProfileDto | null>(null);
  const [profileReady, setProfileReady] = useState(false);
  const profileIdNumber = profile?.idNumber?.trim() || null;
  const missingProfile = missingProfileLabels(profile?.missingProfileFields);
  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    getMyProfile()
      .then((me) => {
        if (cancelled) return;
        setProfile(me);
        // Hồ sơ chưa đủ thì chưa prefill, để nháp không giữ họ tên cũ sau khi VĐV sửa hồ sơ theo CCCD.
        if (me.missingProfileFields?.length || selfIndex < 0 || members.length === 0) return;
        const profileId = me.idNumber?.trim() || null;
        const profileChanged = profileChangedSinceDraft(groupDraftKey(eventId), me);
        const identity = {
          fullName: me.fullName || "",
          gender: genderToFormValue(me.gender) || "",
          dateOfBirth: profileDobToDateInput(me.dateOfBirth) || "",
        };
        setMembers((prev) =>
          prev.map((m, i) => {
            if (i !== selfIndex) return m;
            const withId = profileId ? { ...m, idNumber: profileId } : m;
            if (m.fullName.trim()) return profileChanged ? { ...withId, ...identity } : withId;
            return { ...withId, ...identity, email: me.email || "", phone: me.phone || "" };
          })
        );
      })
      .catch(() => undefined)
      .finally(() => {
        if (!cancelled) setProfileReady(true);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loggedIn, selfIndex, members.length]);

  // Lưu nháp
  useEffect(() => {
    if (members.length === 0) return;
    try {
      sessionStorage.setItem(groupDraftKey(eventId), JSON.stringify(members));
    } catch {
      /* ignore */
    }
  }, [members, eventId]);

  /**
   * Tra email của người được đăng ký hộ. Rời ô email rồi bấm «Tiếp theo» dùng chung một lượt tra.
   * `refresh`: tra lại ngầm, giữ kết quả cũ trên màn hình cho tới khi có kết quả mới.
   */
  const lookupEmail = (email: string, refresh = false): Promise<MemberLookup> => {
    const key = emailKey(email);
    const running = runningLookups.current.get(key);
    if (running) return running;
    const known = lookups[key];
    if (known?.state === "done" && !refresh) return Promise.resolve(known);

    const request = lookupGroupMember(eventId, email)
      .then((result): MemberLookup => ({ state: "done", result }))
      .catch((e): MemberLookup => {
        if (isProfileIncompleteError(e)) void getMyProfile().then(setProfile).catch(() => undefined);
        const status = (e as { response?: { status?: number } } | null)?.response?.status ?? 0;
        return {
          state: "failed",
          message:
            status >= 400 && status < 500
              ? getApiErrorMessage(e, LOOKUP_FAILED_MESSAGE)
              : LOOKUP_FAILED_MESSAGE,
        };
      })
      .then((lookup) => {
        runningLookups.current.delete(key);
        if (!refresh || lookup.state === "done") setLookups((prev) => ({ ...prev, [key]: lookup }));
        return lookup;
      });
    runningLookups.current.set(key, request);
    if (!refresh) setLookups((prev) => ({ ...prev, [key]: { state: "checking" } }));
    return request;
  };

  /** Trạng thái email của một người được đăng ký hộ; `latest` là kết quả vừa tra, chưa kịp vào state. */
  const emailStateAt = (i: number, latest?: MemberLookup) =>
    memberEmailState(
      latest ?? lookups[emailKey(members[i].email)],
      duplicateEmailIndex(members, i)
    );

  const checkEmailAt = (i: number) => {
    const email = members[i]?.email ?? "";
    if (!email.trim()) return;
    if (!isValidEmail(email)) {
      setErrors((prev) => prev.map((x, j) => (j === i ? { ...x, email: "Email không hợp lệ." } : x)));
      return;
    }
    if (duplicateEmailIndex(members, i) < 0) void lookupEmail(email);
  };

  // Nháp đã có email (tải lại trang, quay về từ trang khác): tra lại khi mở form của người đó.
  const formOpen = profileReady && missingProfile.length === 0 && members.length > 0;
  useEffect(() => {
    if (!formOpen || current >= total || slots[current].isSelf) return;
    const timer = setTimeout(() => checkEmailAt(current), 0);
    return () => clearTimeout(timer);
    // Không chạy theo từng ký tự: đang gõ email thì chờ rời ô.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formOpen, current, total]);

  const goTo = (i: number) => {
    setStepError(null);
    setCurrent(i);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  /** Số giấy tờ trưởng nhóm tự nhập. Ô lấy từ hồ sơ thành viên đã che nên BE kiểm trùng. */
  const typedIdNumber = (i: number, latest?: MemberLookup) =>
    !slots[i]?.isSelf && "idNumber" in emailStateAt(i, latest).locked
      ? ""
      : normalizeIdNumber(members[i].idNumber);

  const validateAt = (i: number, latest?: MemberLookup): boolean => {
    const e = slots[i].isSelf
      ? validateRunnerForm(members[i], profileIdNumber ? ["idNumber"] : [])
      : proxyMemberErrors(members[i], emailStateAt(i, latest));
    const id = typedIdNumber(i, latest);
    if (!e.email && !e.idNumber && id) {
      const dup = members.findIndex((_, j) => j !== i && typedIdNumber(j) === id);
      if (dup >= 0) e.idNumber = `CCCD trùng với người ${dup + 1} trong nhóm.`;
    }
    setErrors((prev) => prev.map((x, j) => (j === i ? e : x)));
    return Object.keys(e).length === 0;
  };

  const handleNext = async () => {
    setStepError(null);
    const member = members[current];
    let lookup: MemberLookup | undefined;
    if (
      !slots[current].isSelf &&
      isValidEmail(member.email) &&
      duplicateEmailIndex(members, current) < 0
    ) {
      setChecking(true);
      lookup = await lookupEmail(member.email);
      setChecking(false);
    }
    if (!validateAt(current, lookup)) {
      setStepError("Vui lòng kiểm tra lại các ô báo đỏ.");
      setCompleted((prev) => prev.map((c, j) => (j === current ? false : c)));
      return;
    }
    setChecking(true);
    try {
      // Số giấy tờ lấy từ hồ sơ thành viên thì bước tra email đã kiểm trùng.
      const res = typedIdNumber(current, lookup)
        ? await checkGroupMember(eventId, member.idNumber, slots[current].isSelf)
        : { ok: true, message: null };
      if (!res.ok) {
        setErrors((prev) =>
          prev.map((x, j) =>
            j === current ? { ...x, idNumber: res.message || "CCCD đã được đăng ký trên giải." } : x
          )
        );
        setStepError(res.message || "CCCD đã được đăng ký trên giải.");
        return;
      }
    } catch (e) {
      setStepError(getApiErrorMessage(e, "Không kiểm tra được CCCD. Vui lòng thử lại."));
      return;
    } finally {
      setChecking(false);
    }
    setCompleted((prev) => prev.map((c, j) => (j === current ? true : c)));
    // Sang người kế tiếp chưa xong (ưu tiên phía sau), hết thì sang bước xác nhận
    const open = completed.map((c, j) => j !== current && !c);
    const after = open.findIndex((o, j) => o && j > current);
    const any = open.findIndex(Boolean);
    goTo(after >= 0 ? after : any >= 0 ? any : total);
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (!termsAccepted) {
      setTermsError(MSG.paymentTerms);
      return;
    }
    const firstBad = members.findIndex((_, i) => !validateAt(i));
    if (firstBad >= 0) {
      goTo(firstBad);
      setStepError("Thông tin người này chưa hợp lệ.");
      return;
    }
    setSubmitting(true);
    try {
      const group = await createRegistrationGroup(eventId, {
        members: slots.map((s, i) =>
          toGroupMemberInput(s, members[i], s.isSelf ? {} : emailStateAt(i).locked)
        ),
        liabilityAccepted: true,
      });
      try {
        sessionStorage.setItem(lastGroupKey(eventId), group.id);
      } catch {
        /* ignore */
      }
      router.push(`/events/${eventId}/group-payment?groupId=${group.id}`);
    } catch (e) {
      setSubmitError(getApiErrorMessage(e, "Tạo đơn nhóm thất bại. Vui lòng thử lại."));
      setSubmitting(false);
      if (isProfileIncompleteError(e)) {
        void getMyProfile().then(setProfile).catch(() => undefined);
        return;
      }
      // Hồ sơ của thành viên có thể vừa đổi: tra lại để mở đúng ô cần nhập khi quay lại sửa.
      slots.forEach((s, i) => {
        if (!s.isSelf) void lookupEmail(members[i].email, true);
      });
    }
  };

  const onPlanConfirm = (p: GroupPlan) => {
    // Người ở vị trí này đổi cự ly: nội dung cam kết khác, phải tích lại.
    // Đổi chính chủ/đăng ký hộ: đó là người khác, bỏ thông tin đã nhập.
    const next = buildGroupSlots(p, distances);
    const changed = (i: number) =>
      next[i]?.distanceId !== slots[i]?.distanceId || next[i]?.isSelf !== slots[i]?.isSelf;
    setMembers((prev) =>
      prev.map((m, i) => {
        if (next[i] && slots[i] && next[i].isSelf !== slots[i].isSelf) return emptyRunnerForm();
        return changed(i) ? { ...m, liabilityAccepted: false } : m;
      })
    );
    setCompleted((prev) => prev.map((c, i) => c && !changed(i)));
    saveGroupPlan(eventId, p);
    setPlan(p);
    setModalOpen(false);
    setCurrent(0);
  };

  if (pageError) {
    return (
      <div className={`${PAGE_SHELL_FORM} py-16 text-center space-y-3`}>
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <p className="text-sm text-muted-foreground">{pageError}</p>
        <Link href="/events" className="text-sm font-semibold text-orange-600">
          Về danh sách giải
        </Link>
      </div>
    );
  }

  if (!event || !planLoaded) {
    return (
      <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <span className="sr-only">Đang tải…</span>
      </div>
    );
  }

  if (!loggedIn) {
    const from = encodeURIComponent(`/events/${eventId}/register-group`);
    return (
      <div className={`${PAGE_SHELL_FORM} py-16 text-center space-y-4`}>
        <LogIn className="mx-auto h-10 w-10 text-orange-500" />
        <h1 className="text-2xl font-extrabold">Đăng nhập để đăng ký nhóm</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Bạn cần đăng nhập để đăng ký và thanh toán cho cả nhóm. Người được đăng ký hộ không
          cần tài khoản.
        </p>
        <Link
          href={`/login?from=${from}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-500 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2"
        >
          <LogIn className="h-4 w-4" /> Đăng nhập ngay
        </Link>
      </div>
    );
  }

  if (!isPublicRegistrationLive(event)) {
    return (
      <div className={`${PAGE_SHELL_FORM} py-16 text-center space-y-3`}>
        <AlertCircle className="mx-auto h-10 w-10 text-orange-500" />
        <h1 className="text-xl font-extrabold">Giải chưa mở hoặc đã đóng đăng ký</h1>
        <Link href={`/events/${eventId}`} className="text-sm font-semibold text-orange-600">
          Quay lại trang giải
        </Link>
      </div>
    );
  }

  if (!profileReady) {
    return (
      <div role="status" className="flex min-h-[60vh] flex-col items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <span className="sr-only">Đang tải hồ sơ…</span>
      </div>
    );
  }

  if (missingProfile.length > 0) {
    return (
      <div className={`${PAGE_SHELL_FORM} py-16 text-center space-y-4`}>
        <IdCard className="mx-auto h-10 w-10 text-orange-500" aria-hidden />
        <h1 className="text-2xl font-extrabold">Hoàn thiện hồ sơ để đăng ký nhóm</h1>
        <p className="mx-auto max-w-md text-sm text-muted-foreground">
          Trưởng nhóm cần có hồ sơ đầy đủ, kể cả khi không tham gia chạy. Hồ sơ của bạn còn thiếu:
        </p>
        <ul className="mx-auto w-fit list-disc space-y-1 pl-5 text-left text-sm font-semibold">
          {missingProfile.map((label) => (
            <li key={label}>{label}</li>
          ))}
        </ul>
        <Link
          href={profileEditHref(`/events/${eventId}/register-group`)}
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-orange-600 px-6 py-2.5 text-sm font-bold text-white hover:bg-orange-700 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2"
        >
          Hoàn thiện hồ sơ
        </Link>
      </div>
    );
  }

  const totalAmount = slots.reduce((s, x) => s + priceOf(x.distanceId), 0);
  /** Người được đăng ký hộ đã có tài khoản: hiện họ tên và số giấy tờ (đã che) lấy từ hồ sơ của họ. */
  const reviewRows = onReview
    ? slots.map((s, i) => {
        const locked = s.isSelf ? {} : emailStateAt(i).locked;
        return {
          ...s,
          name: locked.fullName ?? members[i].fullName.trim(),
          idNumber: locked.idNumber ?? maskIdNumber(members[i].idNumber),
        };
      })
    : [];

  return (
    <div className={`${PAGE_SHELL_FORM} py-6 sm:py-8`}>
      <div className="mb-4">
        <Link
          href={`/events/${eventId}`}
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Quay lại {event.name}
        </Link>
      </div>

      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            <Users className="h-6 w-6 text-orange-500" /> Đăng ký nhóm
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {event.name}
            {total > 0 ? ` · ${total} người · ${formatPrice(totalAmount)}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          disabled={submitting}
          className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-orange-400 hover:text-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-border disabled:hover:text-foreground"
        >
          <Pencil className="h-3.5 w-3.5" /> Sửa số người
        </button>
      </div>

      {total === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">
          Chọn cự ly và số người để bắt đầu.
        </div>
      ) : (
        <>
          <div className="mb-4">
            <DotPagination
              total={total}
              current={current}
              completed={completed}
              withReviewDot
              onSelect={goTo}
            />
          </div>

          {!onReview && members[current] ? (
            <>
              <RunnerInfoForm
                key={current}
                eventId={eventId}
                index={current}
                total={total}
                isSelf={slots[current].isSelf}
                lockedIdNumber={slots[current].isSelf ? profileIdNumber : null}
                memberEmail={slots[current].isSelf ? undefined : emailStateAt(current)}
                onCheckEmail={
                  slots[current].isSelf ? undefined : () => checkEmailAt(current)
                }
                distanceLabel={distanceName(slots[current].distanceId)}
                shirtSizes={shirtSizes}
                value={members[current]}
                errors={errors[current] || {}}
                disabled={checking}
                onChange={(next, field) => {
                  setMembers((prev) => prev.map((m, j) => (j === current ? next : m)));
                  setCompleted((prev) => prev.map((c, j) => (j === current ? false : c)));
                  setStepError(null);
                  setErrors((prev) =>
                    prev.map((x, j) => {
                      if (j !== current) return x;
                      const n = { ...x };
                      delete n[field];
                      return n;
                    })
                  );
                }}
              />
              {stepError ? (
                <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-red-600">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {stepError}
                </p>
              ) : null}
              <div className="mt-5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={current === 0 || checking}
                  onClick={() => goTo(current - 1)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-orange-400 hover:text-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:border-border disabled:hover:text-foreground"
                >
                  <ChevronLeft className="h-4 w-4" /> Trước
                </button>
                <button
                  type="button"
                  disabled={checking || hasSpecialMedical(members[current].medicalCodes)}
                  onClick={() => void handleNext()}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-orange-500/25 transition hover:shadow-orange-500/40 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  {checking ? "Đang kiểm tra…" : current === total - 1 ? "Xem lại" : "Tiếp theo"}
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </>
          ) : null}

          {onReview ? (
            <section className="space-y-4">
              <div className="rounded-2xl border border-border bg-card shadow-sm">
                <h2 className="border-b border-border px-5 py-4 text-lg font-extrabold">
                  Xác nhận thông tin nhóm
                </h2>
                <ul className="divide-y divide-border">
                  {reviewRows.map((s, i) => (
                    <li
                      key={i}
                      className="flex flex-col gap-2 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-foreground">
                          {i + 1}. {s.name || "—"}
                          {s.isSelf ? (
                            <span className="ml-2 rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-bold text-orange-700">
                              Bạn
                            </span>
                          ) : (
                            <span className="ml-2 rounded bg-muted px-1.5 py-0.5 text-[11px] font-bold text-muted-foreground">
                              Đăng ký hộ
                            </span>
                          )}
                        </p>
                        <p className="break-all text-xs text-muted-foreground">
                          CCCD {s.idNumber} · {members[i]?.email}
                        </p>
                        <p className="break-words text-xs text-muted-foreground">
                          Tên trên BIB: {members[i]?.bibName.trim() || s.name || "—"}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <DistanceBadge label={distanceName(s.distanceId)} />
                        <span className="ml-auto text-right text-sm font-semibold tabular-nums sm:ml-0 sm:w-24">
                          {formatPrice(priceOf(s.distanceId))}
                        </span>
                        <button
                          type="button"
                          onClick={() => goTo(i)}
                          className={`-m-1 flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:bg-orange-50 hover:text-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed disabled:opacity-40`}
                          disabled={submitting}
                          aria-label={`Sửa người ${i + 1}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="flex items-baseline justify-between border-t border-border px-5 py-4">
                  <span className="font-bold">Tổng ({total} người)</span>
                  <span className="text-2xl font-extrabold tabular-nums text-orange-600">
                    {formatPrice(totalAmount)}
                  </span>
                </div>
              </div>

              <label
                className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${PLEDGE_BOX} ${
                  termsError ? "ring-2 ring-red-600" : ""
                }`}
              >
                <input
                  type="checkbox"
                  className="mt-0.5 size-5 shrink-0 accent-brand"
                  checked={termsAccepted}
                  disabled={submitting}
                  aria-invalid={termsError ? true : undefined}
                  aria-describedby={termsError ? "group-terms-error" : undefined}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    setTermsError(null);
                  }}
                />
                <PaymentPledge isGroup />
              </label>
              {termsError ? (
                <p id="group-terms-error" role="alert" className="text-xs text-red-600">
                  {termsError}
                </p>
              ) : null}
              {submitError ? (
                <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-500" />
                  <p className="text-sm text-red-600">{submitError}</p>
                </div>
              ) : null}

              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => goTo(total - 1)}
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition hover:border-orange-400 hover:text-orange-600 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" /> Trước
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleSubmit()}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-orange-500 to-red-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/25 transition hover:shadow-orange-500/40 outline-none focus-visible:ring-2 focus-visible:ring-orange-500/50 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CreditCard className="h-4 w-4" />
                  )}
                  {submitting ? "Đang tạo đơn nhóm…" : `Thanh toán ${formatPrice(totalAmount)}`}
                </button>
              </div>
            </section>
          ) : null}
        </>
      )}

      <GroupDistanceModal
        key={modalOpen ? "open" : "closed"}
        open={modalOpen}
        onOpenChange={(o) => {
          setModalOpen(o);
          if (!o && !plan) router.push(`/events/${eventId}`);
        }}
        event={event}
        selfAlreadyRegistered={selfRegistered}
        initialPlan={plan}
        onConfirm={onPlanConfirm}
      />
    </div>
  );
}

export default function RegisterGroupPage() {
  return (
    <Suspense
      fallback={
        <div role="status" className="flex min-h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
          <span className="sr-only">Đang tải…</span>
        </div>
      }
    >
      <RegisterGroupContent />
    </Suspense>
  );
}
