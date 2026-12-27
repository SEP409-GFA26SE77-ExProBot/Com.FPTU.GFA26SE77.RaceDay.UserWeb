"use client";
import { getAuthUser } from "@/stores/auth-store";

import { useState, useEffect, useRef, Suspense } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import EventRaceKitLink from "@/components/events/EventRaceKitLink";
import HealthDeclarationNote from "@/components/registration/HealthDeclarationNote";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Loader2,
  AlertCircle,
  MapPin,
  Paperclip,
  X,
} from "lucide-react";
import { RaceEventDto, EventDistanceDto } from "@/dto/event.dto";
import { getMyProfile } from "@/api/auth";
import {
  genderToFormValue,
  profileDobToDateInput,
} from "@/dto/auth.dto";
import {
  getEventById,
  getRegistrationById,
  createRegistration,
  uploadHealthCert,
} from "@/api/events";
import { formatPrice, formatDate } from "@/lib/format";
import {
  getPublicEventStatusLabel,
  isPublicRegistrationLive,
} from "@/lib/event-lifecycle";
import { resolveDistanceTicketPrice } from "@/lib/ticket-pricing";
import TicketPriceDisplay from "@/components/events/TicketPriceDisplay";
import { getApiErrorMessage } from "@/lib/error";
import {
  isValidDateOfBirth,
  isValidEmail,
  isValidOptionalBloodType,
  isValidOptionalGender,
  isValidOptionalHeightCm,
  isValidOptionalVietnamPhone,
  isValidOptionalWeightKg,
  isValidRequiredIdNumber,
  isValidVietnamPhone,
  phonesMatch,
  MSG,
} from "@/lib/input-rules";
import { PAGE_SHELL } from "@/lib/page-shell";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const formDraftKey = (eventId: string) => `registration_form_draft_${eventId}`;

const MEDICAL_OPTIONS = [
  { code: "cardiovascular", label: "Bệnh lý tim mạch" },
  { code: "respiratory", label: "Bệnh lý hô hấp" },
  { code: "cns", label: "Bệnh lý hệ thần kinh trung ương" },
  { code: "injury", label: "Chấn thương" },
  { code: "thermoregulation", label: "Rối loạn thân nhiệt" },
  { code: "electrolyte", label: "Rối loạn nước điện giải" },
  { code: "consciousness", label: "Rối loạn tri giác" },
  { code: "seizure", label: "Co giật" },
  { code: "pregnancy", label: "Phụ nữ đang mang thai" },
  { code: "none", label: "Không mắc bệnh lý đặc biệt" },
] as const;

const EMERGENCY_RELATIONS = [
  "Ba/Mẹ",
  "Chồng/Vợ",
  "Anh/Chị/Em",
  "Người thân",
  "Bạn bè",
] as const;

const BLOOD_OPTIONS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-", "O", "A", "B", "AB"] as const;

interface FormData {
  fullName: string;
  email: string;
  phone: string;
  gender: string;
  dateOfBirth: string;
  idNumber: string;
  heightCm: string;
  weightKg: string;
  bloodType: string;
  shirtType: string;
  shirtSize: string;
  shirtColor: string;
  bibName: string;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelation: string;
  selectedDistanceId: string | null;
  medicalCodes: string[];
  liabilityAccepted: boolean;
  paymentTermsAccepted: boolean;
}

type ErrorMap = Partial<
  Record<keyof FormData | "healthCert" | "medicalCodes", string>
>;

type RegStep = 1 | 2 | 3 | 4;

const REG_STEPS: { id: RegStep; label: string }[] = [
  { id: 1, label: "Chọn cự ly" },
  { id: 2, label: "Thông tin cá nhân" },
  { id: 3, label: "Thông tin y tế" },
  { id: 4, label: "Thanh toán" },
];

function RegisterPageContent() {
  const params = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const eventId = params.id as string;
  const resume = searchParams.get("resume") === "1";

  const [event, setEvent] = useState<RaceEventDto | null>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [pageError, setPageError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingPayRegId, setPendingPayRegId] = useState<string | null>(null);
  const [resumeHint, setResumeHint] = useState<string | null>(null);
  const [step, setStep] = useState<RegStep>(1);

  const loggedIn = Boolean(getAuthUser());

  const [formData, setFormData] = useState<FormData>({
    fullName: "",
    email: "",
    phone: "",
    gender: "",
    dateOfBirth: "",
    idNumber: "",
    heightCm: "",
    weightKg: "",
    bloodType: "",
    shirtType: "",
    shirtSize: "",
    shirtColor: "",
    bibName: "",
    emergencyName: "",
    emergencyPhone: "",
    emergencyRelation: "",
    selectedDistanceId: null,
    medicalCodes: [],
    liabilityAccepted: false,
    paymentTermsAccepted: false,
  });

  const [healthCert, setHealthCert] = useState<File | null>(null);
  const [certInputKey, setCertInputKey] = useState(0);
  const [errors, setErrors] = useState<ErrorMap>({});
  /** CCCD trong hồ sơ tài khoản: có thì luôn dùng, khóa ô nhập (đổi ở trang Hồ sơ). */
  const [profileIdNumber, setProfileIdNumber] = useState<string | null>(null);
  const [errorFocusTick, setErrorFocusTick] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const stepHeadingRef = useRef<HTMLHeadingElement>(null);
  const firstStepRender = useRef(true);

  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    setPageLoading(true);

    getEventById(eventId)
      .then((data) => {
        if (!cancelled) setEvent(data);
      })
      .catch((err) => {
        if (!cancelled)
          setPageError(err?.response?.data?.error || "Không thể tải thông tin giải.");
      })
      .finally(() => {
        if (!cancelled) setPageLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [eventId]);

  // Quay lại từ trang thanh toán (không hủy đơn) → khôi phục form + tiếp tục thanh toán
  // Chỉ hiện «Tiếp tục thanh toán» khi đơn vẫn pending_payment (tránh confirmed → lỗi checkout)
  useEffect(() => {
    if (!eventId) return;
    let cancelled = false;
    try {
      const raw = sessionStorage.getItem(formDraftKey(eventId));
      if (raw) {
        const draft = JSON.parse(raw) as FormData;
        setFormData((prev) => ({ ...prev, ...draft }));
        // Chỉ nhảy bước khi resume từ thanh toán — «Đăng ký ngay» luôn bắt đầu ở chọn cự ly
        if (resume && draft.selectedDistanceId) setStep(2);
      }
    } catch {
      /* ignore */
    }

    (async () => {
      try {
        const lastReg = sessionStorage.getItem("last_registration_id");
        const regMeta = sessionStorage.getItem("registration_data");
        if (!lastReg || !regMeta) return;
        const meta = JSON.parse(regMeta) as {
          eventId?: string;
          registrationId?: string;
        };
        const sameEvent =
          String(meta.eventId) === eventId || meta.registrationId === lastReg;
        if (!sameEvent) return;

        const reg = await getRegistrationById(lastReg).catch(() => null);
        if (cancelled) return;

        if (reg?.status === "pending_payment") {
          setPendingPayRegId(lastReg);
          if (resume) {
            setResumeHint(
              "Đơn đang chờ thanh toán. Bấm «Tiếp tục thanh toán» để mở lại QR — phiếu khám cần đính kèm lại nếu gửi đơn mới."
            );
          }
          return;
        }

        // Đã thanh toán / duyệt / hủy — dọn cache để không hiện nút thanh toán sai
        sessionStorage.removeItem("last_registration_id");
        sessionStorage.removeItem("registration_data");
        setPendingPayRegId(null);
        setResumeHint(null);
        if (resume && reg?.status === "confirmed") {
          setResumeHint(
            "Đơn này đã thanh toán / xác nhận. Không cần thanh toán lại — xem Vé của tôi nếu cần."
          );
        } else if (resume && reg?.status === "pending_approval") {
          setResumeHint(
            "Đơn đã thanh toán, đang chờ BTC duyệt. Xem trạng thái tại Vé / đăng ký."
          );
        }
      } catch {
        /* ignore */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [eventId, resume]);

  // Prefill từ hồ sơ IAM (GET /me) — không đè draft đã có, trừ CCCD: luôn lấy theo hồ sơ
  useEffect(() => {
    if (!loggedIn) return;
    let cancelled = false;
    (async () => {
      try {
        const me = await getMyProfile();
        if (cancelled) return;
        const profileId = me.idNumber?.trim() || null;
        setProfileIdNumber(profileId);
        setFormData((prev) => {
          const withId = profileId ? { ...prev, idNumber: profileId } : prev;
          const hasDraft =
            Boolean(prev.fullName.trim()) || Boolean(prev.email.trim());
          if (hasDraft) return withId;
          return {
            ...withId,
            fullName: me.fullName || prev.fullName,
            email: me.email || prev.email,
            phone: me.phone || prev.phone,
            gender: genderToFormValue(me.gender) || prev.gender,
            dateOfBirth:
              profileDobToDateInput(me.dateOfBirth) || prev.dateOfBirth,
          };
        });
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loggedIn]);

  // Đổi bước → về đầu trang, focus tiêu đề bước để trình đọc màn hình đọc bước mới
  useEffect(() => {
    if (firstStepRender.current) {
      firstStepRender.current = false;
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
    stepHeadingRef.current?.focus({ preventScroll: true });
  }, [step]);

  // Kiểm tra thất bại → focus ô lỗi đầu tiên (chạy sau khi bước mới đã render)
  useEffect(() => {
    if (!errorFocusTick) return;
    const first = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]'
    );
    if (!first) return;
    // Căn giữa để ô lỗi không nằm dưới header dính
    first.focus({ preventScroll: true });
    (first.closest("label") ?? first).scrollIntoView({ block: "center" });
  }, [errorFocusTick]);

  if (pageLoading) {
    return <RegisterSkeleton />;
  }

  if (pageError || !event) {
    return (
      <StatusPanel
        title="Không tìm thấy giải"
        body={pageError || "Giải này không tồn tại hoặc đã bị gỡ."}
        action={
          <Button asChild variant="brand" size="touch">
            <Link href="/events">
              <ArrowLeft />
              Về danh sách giải
            </Link>
          </Button>
        }
      />
    );
  }

  if (!loggedIn) {
    const from = encodeURIComponent(`/events/${eventId}/register`);
    return (
      <StatusPanel
        title="Đăng nhập để đăng ký"
        body={
          <>
            Bạn cần đăng nhập trước khi đăng ký tham gia{" "}
            <strong className="font-semibold text-ink">{event.name}</strong>.
          </>
        }
        action={
          <>
            <Button asChild variant="brand" size="touch">
              <Link href={`/login?from=${from}`}>Đăng nhập</Link>
            </Button>
            <Button asChild variant="brandOutline" size="touch">
              <Link href="/register">Tạo tài khoản</Link>
            </Button>
          </>
        }
      />
    );
  }

  if (!isPublicRegistrationLive(event)) {
    const isSoldOut = event.status === "sold-out";
    const label = getPublicEventStatusLabel(event);
    return (
      <StatusPanel
        title={isSoldOut ? "Hết slot đăng ký" : "Giải chưa mở đăng ký"}
        body={
          isSoldOut
            ? "Tất cả hạng mục đã hết chỗ. Hãy theo dõi để đăng ký giải tiếp theo."
            : `Trạng thái hiện tại: ${label}. Vui lòng quay lại khi đăng ký được mở.`
        }
        action={
          <Button asChild variant="brandOutline" size="touch">
            <Link href={`/events/${eventId}`}>
              <ArrowLeft />
              Về trang giải
            </Link>
          </Button>
        }
      />
    );
  }

  const distances = event.distances || [];
  const selectedDistance: EventDistanceDto | undefined = distances.find(
    (d) => d.id === formData.selectedDistanceId
  );
  const selectedTicket = selectedDistance
    ? resolveDistanceTicketPrice(event?.ticketPricing, selectedDistance)
    : null;

  const medicalNoneOnly =
    formData.medicalCodes.length === 1 &&
    formData.medicalCodes[0] === "none";

  const validateStep = (s: RegStep): boolean => {
    const newErrors: ErrorMap = {};

    if (s === 1) {
      if (!formData.selectedDistanceId)
        newErrors.selectedDistanceId = "Vui lòng chọn cự ly";
    }

    if (s === 2) {
      if (!formData.fullName.trim()) newErrors.fullName = "Vui lòng nhập họ tên";
      else if (formData.fullName.trim().length > 100)
        newErrors.fullName = "Họ tên tối đa 100 ký tự.";

      if (!formData.email.trim()) newErrors.email = "Vui lòng nhập email";
      else if (!isValidEmail(formData.email))
        newErrors.email = "Email không hợp lệ.";

      if (!formData.phone.trim())
        newErrors.phone = "Vui lòng nhập số điện thoại";
      else if (!isValidVietnamPhone(formData.phone))
        newErrors.phone = MSG.phone;

      if (!formData.gender) newErrors.gender = "Vui lòng chọn giới tính";
      else if (!isValidOptionalGender(formData.gender))
        newErrors.gender = MSG.gender;

      if (!formData.dateOfBirth)
        newErrors.dateOfBirth = "Vui lòng nhập ngày sinh";
      else if (!isValidDateOfBirth(formData.dateOfBirth))
        newErrors.dateOfBirth = MSG.dateOfBirth;

      if (!formData.idNumber.trim())
        newErrors.idNumber = MSG.idNumberRequired;
      else if (!isValidRequiredIdNumber(formData.idNumber))
        newErrors.idNumber = MSG.idNumber;

      if (formData.bibName.trim().length > 40)
        newErrors.bibName = "Tên trên BIB tối đa 40 ký tự.";
    }

    if (s === 3) {
      if (!isValidOptionalHeightCm(formData.heightCm))
        newErrors.heightCm = MSG.height;
      if (!isValidOptionalWeightKg(formData.weightKg))
        newErrors.weightKg = MSG.weight;

      if (!formData.bloodType.trim())
        newErrors.bloodType = MSG.bloodTypeRequired;
      else if (!isValidOptionalBloodType(formData.bloodType))
        newErrors.bloodType = MSG.bloodType;

      if (!formData.emergencyName.trim())
        newErrors.emergencyName = "Vui lòng nhập người liên hệ khẩn cấp";
      else if (formData.emergencyName.trim().length > 100)
        newErrors.emergencyName = "Tên liên hệ khẩn cấp tối đa 100 ký tự.";

      if (!formData.emergencyPhone.trim())
        newErrors.emergencyPhone = "Vui lòng nhập SĐT khẩn cấp";
      else if (!isValidOptionalVietnamPhone(formData.emergencyPhone))
        newErrors.emergencyPhone = MSG.phone;
      else if (phonesMatch(formData.emergencyPhone, formData.phone))
        newErrors.emergencyPhone = MSG.emergencyPhoneSame;

      if (!formData.emergencyRelation.trim())
        newErrors.emergencyRelation = MSG.emergencyRelation;

      if (formData.medicalCodes.length === 0)
        newErrors.medicalCodes =
          "Chọn ít nhất một mục bệnh lý (hoặc \u201CKhông mắc…\u201D).";
      else if (
        formData.medicalCodes.includes("none") &&
        formData.medicalCodes.length > 1
      )
        newErrors.medicalCodes =
          "Không thể chọn \u201CKhông mắc bệnh lý đặc biệt\u201D cùng các bệnh khác.";

      // Phiếu khám bắt buộc trừ khi chỉ tick «Không mắc bệnh lý đặc biệt»
      if (!medicalNoneOnly) {
        if (!healthCert)
          newErrors.healthCert = "Vui lòng đính kèm phiếu khám sức khỏe.";
        else {
          const okType =
            [
              "application/pdf",
              "image/jpeg",
              "image/png",
              "image/jpg",
            ].includes(healthCert.type) ||
            /\.(pdf|jpe?g|png)$/i.test(healthCert.name);
          if (!okType) newErrors.healthCert = "Chỉ chấp nhận PDF, JPG, PNG.";
          if (healthCert.size > 5 * 1024 * 1024)
            newErrors.healthCert = "File tối đa 5MB.";
        }
      } else if (healthCert) {
        const okType =
          ["application/pdf", "image/jpeg", "image/png", "image/jpg"].includes(
            healthCert.type
          ) || /\.(pdf|jpe?g|png)$/i.test(healthCert.name);
        if (!okType) newErrors.healthCert = "Chỉ chấp nhận PDF, JPG, PNG.";
        if (healthCert.size > 5 * 1024 * 1024)
          newErrors.healthCert = "File tối đa 5MB.";
      }

      if (!formData.liabilityAccepted)
        newErrors.liabilityAccepted = MSG.liability;
    }

    if (s === 4) {
      if (!formData.paymentTermsAccepted)
        newErrors.paymentTermsAccepted = MSG.paymentTerms;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) {
      setErrorFocusTick((t) => t + 1);
      return;
    }
    try {
      sessionStorage.setItem(formDraftKey(eventId), JSON.stringify(formData));
    } catch {
      /* ignore */
    }
    if (step < 4) setStep((step + 1) as RegStep);
  };

  const goBack = () => {
    setErrors({});
    setSubmitError(null);
    if (step > 1) setStep((step - 1) as RegStep);
  };

  const toggleMedical = (code: string) => {
    setFormData((prev) => {
      let next = [...prev.medicalCodes];
      if (code === "none") {
        next = next.includes("none") ? [] : ["none"];
      } else {
        next = next.filter((c) => c !== "none");
        if (next.includes(code)) next = next.filter((c) => c !== code);
        else next.push(code);
      }
      return { ...prev, medicalCodes: next };
    });
    if (errors.medicalCodes) {
      setErrors((prev) => {
        const n = { ...prev };
        delete n.medicalCodes;
        return n;
      });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step !== 4) {
      goNext();
      return;
    }
    if (!validateStep(1)) {
      setStep(1);
      setErrorFocusTick((t) => t + 1);
      return;
    }
    if (!validateStep(2)) {
      setStep(2);
      setErrorFocusTick((t) => t + 1);
      return;
    }
    if (!validateStep(3)) {
      setStep(3);
      setErrorFocusTick((t) => t + 1);
      return;
    }
    if (!validateStep(4) || !formData.selectedDistanceId) {
      setErrorFocusTick((t) => t + 1);
      return;
    }
    if (!medicalNoneOnly && !healthCert) {
      setStep(3);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      let healthCertFileName: string | undefined;
      let healthCertUrl: string | undefined;
      if (healthCert) {
        const uploaded = await uploadHealthCert(healthCert);
        healthCertFileName = uploaded.fileName || healthCert.name;
        healthCertUrl = uploaded.fileUrl;
      }

      const registration = await createRegistration(eventId, {
        distanceId: formData.selectedDistanceId,
        fullName: formData.fullName.trim(),
        email: formData.email.trim(),
        phone: formData.phone.trim(),
        dateOfBirth: formData.dateOfBirth,
        gender: formData.gender,
        idNumber: formData.idNumber.trim(),
        heightCm: formData.heightCm ? Number(formData.heightCm) : undefined,
        weightKg: formData.weightKg ? Number(formData.weightKg) : undefined,
        bloodType: formData.bloodType || undefined,
        emergencyName: formData.emergencyName.trim(),
        emergencyPhone: formData.emergencyPhone.trim(),
        emergencyRelation: formData.emergencyRelation || undefined,
        shirtType: formData.shirtType || undefined,
        shirtSize: formData.shirtSize || undefined,
        shirtColor: formData.shirtColor || undefined,
        bibName: formData.bibName.trim() || undefined,
        medicalCodes: formData.medicalCodes,
        healthCertFileName,
        healthCertUrl,
        liabilityAccepted: true,
      });

      sessionStorage.setItem(formDraftKey(eventId), JSON.stringify(formData));
      sessionStorage.setItem(
        "registration_data",
        JSON.stringify({
          registrationId: registration.id,
          eventId: event!.id,
          eventTitle: event!.name,
          distance: selectedDistance,
          fullName: formData.fullName.trim(),
          email: formData.email.trim(),
        })
      );
      sessionStorage.setItem("last_registration_id", registration.id);
      router.push(`/events/${event!.id}/payment?regId=${registration.id}`);
    } catch (err) {
      setSubmitError(
        getApiErrorMessage(err, "Đăng ký thất bại. Vui lòng thử lại.")
      );
    } finally {
      setSubmitting(false);
    }
  };

  const updateField = (
    field: keyof FormData,
    value: string | boolean | null | string[]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field as keyof ErrorMap]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field as keyof ErrorMap];
        return next;
      });
    }
    setSubmitError(null);
  };

  const controlClass = (field: keyof ErrorMap) =>
    cn(
      "h-11 w-full min-w-0 rounded-lg border bg-white px-3 text-sm text-ink outline-none transition-colors placeholder:text-gray-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-wash",
      errors[field]
        ? "border-red-600 focus:border-red-600 focus:ring-red-600/20"
        : "border-gray-400 hover:border-ink focus:border-ink focus:ring-brand/20"
    );

  /** id, trạng thái lỗi và mô tả cho từng ô nhập — khớp với <Field>. */
  const ctrl = (
    field: keyof ErrorMap,
    opts: { required?: boolean; hint?: boolean } = {}
  ) => ({
    id: `reg-${field}`,
    "aria-invalid": errors[field] ? true : undefined,
    "aria-required": opts.required || undefined,
    "aria-describedby":
      [
        opts.hint ? `reg-${field}-hint` : null,
        errors[field] ? `reg-${field}-error` : null,
      ]
        .filter(Boolean)
        .join(" ") || undefined,
    disabled: submitting,
    className: controlClass(field),
  });

  const checkInvalid = (field: keyof ErrorMap) => ({
    "aria-invalid": errors[field] ? true : undefined,
    "aria-describedby": errors[field] ? `reg-${field}-error` : undefined,
  });

  const stepCopy = STEP_COPY[step];
  const medicalSummary = formData.medicalCodes.includes("none")
    ? "Không mắc bệnh lý đặc biệt"
    : formData.medicalCodes
        .map((c) => MEDICAL_OPTIONS.find((o) => o.code === c)?.label || c)
        .join(", ") || "—";

  return (
    <div className="flex-1 bg-wash font-brand text-ink">
      {/* Đầu trang: giải + các bước */}
      <div className="border-b border-line bg-white">
        <div className={`${PAGE_SHELL} py-6 sm:py-8`}>
          <Link
            href={`/events/${event.id}`}
            className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 text-sm font-medium text-ink-soft transition-colors hover:text-ink focus-visible:outline-2 focus-visible:outline-brand"
          >
            <ArrowLeft className="size-4" aria-hidden />
            Về trang giải
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
            Đăng ký tham gia giải
          </h1>
          <p className="mt-1 break-words text-base font-medium">{event.name}</p>
          <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="size-4 shrink-0" aria-hidden />
              {formatDate(event.date)}
            </span>
            {event.location ? (
              <span className="inline-flex min-w-0 items-start gap-1.5">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="break-words">{event.location}</span>
              </span>
            ) : null}
          </p>

          <ol
            aria-label="Các bước đăng ký"
            className="mt-6 grid grid-cols-4 gap-2 sm:gap-4"
          >
            {REG_STEPS.map((s) => {
              const active = step === s.id;
              const done = step > s.id;
              const inner = (
                <>
                  <span
                    aria-hidden
                    className={cn(
                      "block h-1 rounded-full",
                      done || active ? "bg-brand" : "bg-line"
                    )}
                  />
                  <span className="mt-2.5 flex items-center gap-2 text-sm">
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                        done
                          ? "bg-brand text-white"
                          : active
                            ? "bg-ink text-white"
                            : "border border-gray-300 text-ink-soft"
                      )}
                    >
                      {done ? <Check className="size-3.5" strokeWidth={3} /> : s.id}
                    </span>
                    <span
                      className={cn(
                        "hidden min-w-0 leading-tight md:inline",
                        active ? "font-semibold text-ink" : "text-ink-soft"
                      )}
                    >
                      {s.label}
                    </span>
                    <span className="sr-only md:hidden">{s.label}</span>
                    {done ? <span className="sr-only">(đã xong)</span> : null}
                  </span>
                </>
              );
              return (
                <li key={s.id} aria-current={active ? "step" : undefined}>
                  {done ? (
                    <button
                      type="button"
                      onClick={() => setStep(s.id)}
                      disabled={submitting}
                      className="block min-h-11 w-full rounded-md text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                    >
                      {inner}
                    </button>
                  ) : (
                    <div className="min-h-11">{inner}</div>
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-1 text-sm font-semibold md:hidden" aria-hidden>
            Bước {step}/{REG_STEPS.length}: {REG_STEPS[step - 1].label}
          </p>
        </div>
      </div>

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className={`${PAGE_SHELL} grid items-start gap-6 py-6 sm:py-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8`}
      >
        <div className="min-w-0 space-y-4">
          {resumeHint ? (
            <div
              role="status"
              className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900"
            >
              {resumeHint}
            </div>
          ) : null}

          <section
            aria-labelledby="reg-step-title"
            className="rounded-xl border border-line bg-white"
          >
            <header className="border-b border-line px-5 py-5 sm:px-6">
              <h2
                id="reg-step-title"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="text-lg font-semibold tracking-tight outline-none"
              >
                {stepCopy.title}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{stepCopy.intro}</p>
            </header>

            <div className="space-y-8 px-5 py-6 sm:px-6">
              {/* Bước 1 — cự ly */}
              {step === 1 ? (
                <fieldset className="min-w-0">
                  <legend className="sr-only">Cự ly</legend>
                  {distances.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-gray-300 px-4 py-8 text-center text-sm text-ink-soft">
                      Giải chưa có cự ly mở đăng ký.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {distances.map((d) => {
                        const registered = d.registeredCount ?? 0;
                        const soldOut = registered >= d.capacity;
                        const left = Math.max(0, d.capacity - registered);
                        const isSelected = formData.selectedDistanceId === d.id;
                        return (
                          <label
                            key={d.id}
                            className={cn(
                              "flex min-w-0 flex-col rounded-lg border p-4 transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand",
                              soldOut
                                ? "cursor-not-allowed border-line bg-wash"
                                : isSelected
                                  ? "cursor-pointer border-brand bg-brand-tint ring-1 ring-brand"
                                  : errors.selectedDistanceId
                                    ? "cursor-pointer border-red-600"
                                    : "cursor-pointer border-gray-300 hover:border-ink"
                            )}
                          >
                            <input
                              type="radio"
                              name="distance"
                              value={d.id}
                              checked={isSelected}
                              disabled={soldOut || submitting}
                              onChange={() =>
                                updateField("selectedDistanceId", d.id)
                              }
                              className="sr-only"
                              {...checkInvalid("selectedDistanceId")}
                            />
                            <span className="flex items-start justify-between gap-3">
                              <span className="min-w-0">
                                <span
                                  className={cn(
                                    "block text-2xl font-bold tracking-tight tabular-nums",
                                    soldOut && "text-ink-soft"
                                  )}
                                >
                                  {d.distanceKm} km
                                </span>
                                <span className="mt-0.5 block break-words text-sm font-medium text-ink-soft">
                                  {d.name || d.type}
                                </span>
                              </span>
                              <span
                                aria-hidden
                                className={cn(
                                  "mt-1 flex size-5 shrink-0 items-center justify-center rounded-full border",
                                  isSelected
                                    ? "border-brand bg-brand text-white"
                                    : "border-gray-400 bg-white"
                                )}
                              >
                                {isSelected ? (
                                  <Check className="size-3" strokeWidth={3} />
                                ) : null}
                              </span>
                            </span>
                            <span className="mt-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2 border-t border-line pt-3">
                              <span className="min-w-0">
                                <TicketPriceDisplay
                                  ticket={resolveDistanceTicketPrice(
                                    event.ticketPricing,
                                    d
                                  )}
                                  size="md"
                                  align="left"
                                />
                              </span>
                              <span
                                className={cn(
                                  "text-xs font-medium",
                                  soldOut ? "text-red-700" : "text-ink-soft"
                                )}
                              >
                                {soldOut ? "Hết chỗ" : `Còn ${left} chỗ`}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  {errors.selectedDistanceId ? (
                    <ErrorText id="reg-selectedDistanceId-error">
                      {errors.selectedDistanceId}
                    </ErrorText>
                  ) : null}
                </fieldset>
              ) : null}

              {/* Bước 2 — thông tin cá nhân */}
              {step === 2 ? (
                <>
                  <fieldset className="min-w-0">
                    <legend className="mb-4 text-base font-semibold">
                      Người tham gia
                    </legend>
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field
                        id="reg-fullName"
                        label="Họ và tên"
                        required
                        error={errors.fullName}
                        className="sm:col-span-2"
                      >
                        <input
                          type="text"
                          autoComplete="name"
                          placeholder="Nguyễn Văn A"
                          maxLength={100}
                          value={formData.fullName}
                          onChange={(e) => updateField("fullName", e.target.value)}
                          {...ctrl("fullName", { required: true })}
                        />
                      </Field>
                      <Field id="reg-email" label="Email" required error={errors.email}>
                        <input
                          type="email"
                          autoComplete="email"
                          inputMode="email"
                          placeholder="email@example.com"
                          value={formData.email}
                          onChange={(e) => updateField("email", e.target.value)}
                          {...ctrl("email", { required: true })}
                        />
                      </Field>
                      <Field
                        id="reg-phone"
                        label="Số điện thoại"
                        required
                        error={errors.phone}
                      >
                        <input
                          type="tel"
                          autoComplete="tel"
                          inputMode="tel"
                          placeholder="0912 345 678"
                          value={formData.phone}
                          onChange={(e) => updateField("phone", e.target.value)}
                          {...ctrl("phone", { required: true })}
                        />
                      </Field>
                      <Field
                        id="reg-gender"
                        label="Giới tính"
                        required
                        error={errors.gender}
                      >
                        <select
                          autoComplete="sex"
                          value={formData.gender}
                          onChange={(e) => updateField("gender", e.target.value)}
                          {...ctrl("gender", { required: true })}
                        >
                          <option value="">Chọn giới tính</option>
                          <option value="Male">Nam</option>
                          <option value="Female">Nữ</option>
                          <option value="Other">Khác</option>
                        </select>
                      </Field>
                      <Field
                        id="reg-dateOfBirth"
                        label="Ngày sinh"
                        required
                        error={errors.dateOfBirth}
                      >
                        <input
                          type="date"
                          autoComplete="bday"
                          value={formData.dateOfBirth}
                          onChange={(e) =>
                            updateField("dateOfBirth", e.target.value)
                          }
                          {...ctrl("dateOfBirth", { required: true })}
                        />
                      </Field>
                      <Field
                        id="reg-idNumber"
                        label="Số CCCD / Hộ chiếu"
                        required
                        hint={
                          profileIdNumber
                            ? "Lấy từ hồ sơ tài khoản. Muốn đổi, hãy cập nhật ở trang Hồ sơ."
                            : "Nếu chưa đủ tuổi, có thể điền CCCD/hộ chiếu của người giám hộ hoặc người liên hệ khẩn cấp."
                        }
                        error={errors.idNumber}
                        className="sm:col-span-2"
                      >
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="079098001234"
                          value={formData.idNumber}
                          onChange={(e) => updateField("idNumber", e.target.value)}
                          {...ctrl("idNumber", { required: true, hint: true })}
                          readOnly={Boolean(profileIdNumber)}
                          className={`${controlClass("idNumber")}${profileIdNumber ? " cursor-default bg-black/[0.03]" : ""}`}
                          aria-readonly={profileIdNumber ? true : undefined}
                        />
                      </Field>
                    </div>
                  </fieldset>

                  <fieldset className="min-w-0 border-t border-line pt-6">
                    <legend className="float-left mb-4 w-full text-base font-semibold">
                      Áo và BIB
                    </legend>
                    <div className="clear-both -mt-2 mb-3">
                      <EventRaceKitLink eventId={eventId} />
                    </div>
                    <div className="clear-both grid gap-4 sm:grid-cols-2">
                      <Field id="reg-shirtSize" label="Size áo">
                        <select
                          value={formData.shirtSize}
                          onChange={(e) => updateField("shirtSize", e.target.value)}
                          {...ctrl("shirtSize")}
                        >
                          <option value="">Để trống / Chọn size</option>
                          <option value="XS">XS</option>
                          <option value="S">S</option>
                          <option value="M">M</option>
                          <option value="L">L</option>
                          <option value="XL">XL</option>
                          <option value="XXL">XXL</option>
                        </select>
                      </Field>
                      <Field
                        id="reg-bibName"
                        label="Tên trên BIB"
                        hint="Tối đa 40 ký tự."
                        error={errors.bibName}
                      >
                        <input
                          type="text"
                          placeholder="Tên in trên số BIB"
                          maxLength={40}
                          value={formData.bibName}
                          onChange={(e) => updateField("bibName", e.target.value)}
                          {...ctrl("bibName", { hint: true })}
                        />
                      </Field>
                    </div>
                  </fieldset>
                </>
              ) : null}

              {/* Bước 3 — y tế, liên hệ khẩn cấp, điều khoản */}
              {step === 3 ? (
                <>
                  <fieldset className="min-w-0 space-y-5">
                    <legend className="mb-4 text-base font-semibold">Sức khỏe</legend>
                    <HealthDeclarationNote />
                    <Field
                      id="reg-bloodType"
                      label="Nhóm máu"
                      required
                      error={errors.bloodType}
                      className="sm:max-w-xs"
                    >
                      <select
                        value={formData.bloodType}
                        onChange={(e) => updateField("bloodType", e.target.value)}
                        {...ctrl("bloodType", { required: true })}
                      >
                        <option value="">Chọn nhóm máu</option>
                        {BLOOD_OPTIONS.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                    </Field>

                    <fieldset className="min-w-0" aria-describedby="reg-medical-hint">
                      <legend className="text-sm font-medium">
                        Tình trạng bệnh lý
                        <span className="text-brand" aria-hidden>
                          {" "}
                          *
                        </span>
                      </legend>
                      <p
                        id="reg-medical-hint"
                        className="mt-1 text-xs leading-relaxed text-ink-soft"
                      >
                        Chọn tình trạng bệnh lý (có thể nhiều mục). Phiếu khám bắt
                        buộc nếu có bệnh lý; không bắt buộc khi chọn «Không mắc bệnh
                        lý đặc biệt».
                      </p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {MEDICAL_OPTIONS.map((opt) => {
                          const checked = formData.medicalCodes.includes(opt.code);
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
                                onChange={() => toggleMedical(opt.code)}
                                disabled={submitting}
                                className="size-4 shrink-0 accent-brand"
                                {...checkInvalid("medicalCodes")}
                              />
                              {opt.label}
                            </label>
                          );
                        })}
                      </div>
                      {errors.medicalCodes ? (
                        <ErrorText id="reg-medicalCodes-error">
                          {errors.medicalCodes}
                        </ErrorText>
                      ) : null}
                    </fieldset>

                    <div className="min-w-0">
                      <p className="text-sm font-medium">
                        Phiếu khám sức khỏe
                        {medicalNoneOnly ? (
                          <span className="font-normal text-ink-soft">
                            {" "}
                            (không bắt buộc)
                          </span>
                        ) : (
                          <span className="text-brand" aria-hidden>
                            {" "}
                            *
                          </span>
                        )}
                      </p>
                      <p
                        id="reg-healthCert-hint"
                        className="mt-1 text-xs text-ink-soft"
                      >
                        PDF, JPG hoặc PNG, tối đa 5MB.
                      </p>
                      {healthCert ? (
                        <div className="mt-3 flex items-center gap-3 rounded-lg border border-line bg-wash py-1.5 pr-1.5 pl-3">
                          <Paperclip
                            className="size-4 shrink-0 text-ink-soft"
                            aria-hidden
                          />
                          <span className="min-w-0 flex-1 text-sm break-all">
                            {healthCert.name}{" "}
                            <span className="text-ink-soft">
                              ({Math.round(healthCert.size / 1024)} KB)
                            </span>
                          </span>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon-lg"
                            aria-label="Bỏ tệp đã chọn"
                            disabled={submitting}
                            onClick={() => {
                              setHealthCert(null);
                              setCertInputKey((k) => k + 1);
                            }}
                          >
                            <X />
                          </Button>
                        </div>
                      ) : null}
                      <label
                        className={cn(
                          "mt-3 inline-flex h-11 cursor-pointer items-center gap-2 rounded-lg border bg-white px-4 text-sm font-semibold transition-colors has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-brand",
                          errors.healthCert
                            ? "border-red-600"
                            : "border-gray-400 hover:border-ink"
                        )}
                      >
                        <Paperclip className="size-4" aria-hidden />
                        {healthCert ? "Chọn tệp khác" : "Chọn tệp"}
                        <input
                          key={certInputKey}
                          type="file"
                          accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/*"
                          disabled={submitting}
                          aria-label="Phiếu khám sức khỏe"
                          aria-invalid={errors.healthCert ? true : undefined}
                          aria-describedby={
                            errors.healthCert
                              ? "reg-healthCert-hint reg-healthCert-error"
                              : "reg-healthCert-hint"
                          }
                          onChange={(e) => {
                            setHealthCert(e.target.files?.[0] || null);
                            if (errors.healthCert) {
                              setErrors((prev) => {
                                const n = { ...prev };
                                delete n.healthCert;
                                return n;
                              });
                            }
                          }}
                          className="sr-only"
                        />
                      </label>
                      {errors.healthCert ? (
                        <ErrorText id="reg-healthCert-error">
                          {errors.healthCert}
                        </ErrorText>
                      ) : null}
                    </div>
                  </fieldset>

                  <fieldset className="min-w-0 border-t border-line pt-6">
                    <legend className="float-left mb-4 w-full text-base font-semibold">
                      Liên hệ khẩn cấp
                    </legend>
                    <div className="clear-both grid gap-4 sm:grid-cols-2">
                      <Field
                        id="reg-emergencyName"
                        label="Tên người liên hệ"
                        required
                        error={errors.emergencyName}
                      >
                        <input
                          type="text"
                          autoComplete="off"
                          placeholder="Tên người liên hệ khẩn cấp"
                          maxLength={100}
                          value={formData.emergencyName}
                          onChange={(e) =>
                            updateField("emergencyName", e.target.value)
                          }
                          {...ctrl("emergencyName", { required: true })}
                        />
                      </Field>
                      <Field
                        id="reg-emergencyPhone"
                        label="SĐT liên hệ"
                        required
                        error={errors.emergencyPhone}
                      >
                        <input
                          type="tel"
                          inputMode="tel"
                          autoComplete="off"
                          placeholder="0912 345 678"
                          value={formData.emergencyPhone}
                          onChange={(e) =>
                            updateField("emergencyPhone", e.target.value)
                          }
                          {...ctrl("emergencyPhone", { required: true })}
                        />
                      </Field>
                      <Field
                        id="reg-emergencyRelation"
                        label="Mối quan hệ với người tham gia"
                        required
                        error={errors.emergencyRelation}
                      >
                        <select
                          value={formData.emergencyRelation}
                          onChange={(e) =>
                            updateField("emergencyRelation", e.target.value)
                          }
                          {...ctrl("emergencyRelation", { required: true })}
                        >
                          <option value="">Chọn quan hệ</option>
                          {EMERGENCY_RELATIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </Field>
                    </div>
                  </fieldset>

                  <fieldset className="min-w-0 border-t border-line pt-6">
                    <legend className="float-left mb-4 w-full text-base font-semibold">
                      Điều khoản trách nhiệm
                    </legend>
                    <div className="clear-both">
                      <ConsentBox invalid={Boolean(errors.liabilityAccepted)}>
                        <input
                          type="checkbox"
                          checked={formData.liabilityAccepted}
                          onChange={(e) =>
                            updateField("liabilityAccepted", e.target.checked)
                          }
                          disabled={submitting}
                          className="mt-0.5 size-5 shrink-0 accent-brand"
                          {...checkInvalid("liabilityAccepted")}
                        />
                        <span className="text-sm leading-relaxed">
                          Tôi chấp nhận điều khoản trách nhiệm, hiểu rủi ro khi tham
                          gia giải chạy và xác nhận đủ sức khỏe để thi đấu.
                          <span className="text-brand" aria-hidden>
                            {" "}
                            *
                          </span>
                        </span>
                      </ConsentBox>
                      {errors.liabilityAccepted ? (
                        <ErrorText id="reg-liabilityAccepted-error">
                          {errors.liabilityAccepted}
                        </ErrorText>
                      ) : null}
                    </div>
                  </fieldset>
                </>
              ) : null}

              {/* Bước 4 — xem lại và thanh toán */}
              {step === 4 ? (
                <>
                  <ReviewBlock
                    title="Cự ly và giá vé"
                    onEdit={() => setStep(1)}
                    disabled={submitting}
                  >
                    <ReviewItem label="Sự kiện">{event.name}</ReviewItem>
                    <ReviewItem label="Hạng mục">
                      {selectedDistance
                        ? `${selectedDistance.name || selectedDistance.type} · ${selectedDistance.distanceKm} km`
                        : "—"}
                    </ReviewItem>
                    <ReviewItem label="Tổng thanh toán" wide>
                      {selectedTicket ? (
                        <TicketPriceDisplay
                          ticket={selectedTicket}
                          size="md"
                          align="left"
                        />
                      ) : selectedDistance ? (
                        <span className="text-lg font-bold">
                          {formatPrice(selectedDistance.price ?? 0)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </ReviewItem>
                  </ReviewBlock>

                  <ReviewBlock
                    title="Thông tin cá nhân"
                    onEdit={() => setStep(2)}
                    disabled={submitting}
                  >
                    <ReviewItem label="Họ tên">{formData.fullName}</ReviewItem>
                    <ReviewItem label="Email" breakAll>
                      {formData.email}
                    </ReviewItem>
                    <ReviewItem label="Số điện thoại">{formData.phone}</ReviewItem>
                    <ReviewItem label="Giới tính · Ngày sinh">
                      {genderLabel(formData.gender)} ·{" "}
                      {ymdToVi(formData.dateOfBirth)}
                    </ReviewItem>
                    <ReviewItem label="CCCD / Hộ chiếu">{formData.idNumber}</ReviewItem>
                    <ReviewItem label="Size áo · Tên BIB">
                      {formData.shirtSize || "—"} · {formData.bibName.trim() || "—"}
                    </ReviewItem>
                  </ReviewBlock>

                  <ReviewBlock
                    title="Y tế và liên hệ khẩn cấp"
                    onEdit={() => setStep(3)}
                    disabled={submitting}
                  >
                    <ReviewItem label="Nhóm máu">{formData.bloodType || "—"}</ReviewItem>
                    <ReviewItem label="Bệnh lý">{medicalSummary}</ReviewItem>
                    <ReviewItem label="Phiếu khám" breakAll>
                      {healthCert
                        ? healthCert.name
                        : medicalNoneOnly
                          ? "Không đính kèm (không mắc bệnh lý)"
                          : "—"}
                    </ReviewItem>
                    <ReviewItem label="Liên hệ khẩn cấp">
                      {formData.emergencyName}
                      {formData.emergencyRelation
                        ? ` (${formData.emergencyRelation})`
                        : ""}
                      <br />
                      {formData.emergencyPhone}
                    </ReviewItem>
                    <ReviewItem label="Điều khoản trách nhiệm" wide>
                      {formData.liabilityAccepted ? "Đã chấp nhận" : "Chưa chấp nhận"}
                    </ReviewItem>
                  </ReviewBlock>

                  <div className="border-t border-line pt-6">
                    <h3 className="text-base font-semibold">Phương thức thanh toán</h3>
                    <div className="mt-3 flex items-center gap-3 rounded-lg border border-ink px-4 py-3 text-sm font-medium">
                      <span
                        aria-hidden
                        className="flex size-5 shrink-0 items-center justify-center rounded-full bg-ink text-white"
                      >
                        <Check className="size-3" strokeWidth={3} />
                      </span>
                      Quét mã QR ngân hàng (PayOS)
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-ink-soft">
                      RaceDay thanh toán qua PayOS. Sau khi bấm Thanh toán, hệ thống
                      tạo đơn và mở mã QR.
                    </p>
                  </div>

                  <div>
                    <ConsentBox invalid={Boolean(errors.paymentTermsAccepted)}>
                      <input
                        type="checkbox"
                        checked={formData.paymentTermsAccepted}
                        onChange={(e) =>
                          updateField("paymentTermsAccepted", e.target.checked)
                        }
                        disabled={submitting}
                        className="mt-0.5 size-5 shrink-0 accent-brand"
                        {...checkInvalid("paymentTermsAccepted")}
                      />
                      <span className="text-sm leading-relaxed">
                        Tôi đã đọc, hiểu và chấp nhận quy định sự kiện cùng điều
                        khoản thanh toán của RaceDay.
                        <span className="text-brand" aria-hidden>
                          {" "}
                          *
                        </span>
                      </span>
                    </ConsentBox>
                    {errors.paymentTermsAccepted ? (
                      <ErrorText id="reg-paymentTermsAccepted-error">
                        {errors.paymentTermsAccepted}
                      </ErrorText>
                    ) : null}
                  </div>
                </>
              ) : null}
            </div>

            <footer className="space-y-4 border-t border-line px-5 py-4 sm:px-6">
              {submitError ? (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5"
                >
                  <AlertCircle
                    className="mt-0.5 size-4 shrink-0 text-red-700"
                    aria-hidden
                  />
                  <p className="min-w-0 text-sm leading-relaxed text-red-800">
                    {submitError}
                  </p>
                </div>
              ) : null}

              {pendingPayRegId ? (
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="brand"
                    size="touch"
                    className="w-full sm:w-auto"
                    onClick={() =>
                      router.push(
                        `/events/${eventId}/payment?regId=${pendingPayRegId}`
                      )
                    }
                  >
                    Tiếp tục thanh toán
                    <ArrowRight />
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
                  {step > 1 ? (
                    <Button
                      type="button"
                      variant="brandOutline"
                      size="touch"
                      onClick={goBack}
                      disabled={submitting}
                    >
                      <ArrowLeft />
                      Quay lại
                    </Button>
                  ) : (
                    <span className="hidden sm:block" />
                  )}
                  {step < 4 ? (
                    <Button
                      key="next"
                      type="button"
                      variant="brand"
                      size="touch"
                      onClick={goNext}
                    >
                      Tiếp tục
                      <ArrowRight />
                    </Button>
                  ) : (
                    // key riêng: không tái dùng nút «Tiếp tục» → tránh submit ngay khi vừa sang bước 4
                    <Button
                      key="submit"
                      type="submit"
                      variant="brand"
                      size="touch"
                      disabled={!selectedDistance || submitting}
                    >
                      {submitting ? (
                        <>
                          <Loader2 className="animate-spin" />
                          Đang tạo đơn & mở QR…
                        </>
                      ) : (
                        <>
                          Thanh toán
                          <ArrowRight />
                        </>
                      )}
                    </Button>
                  )}
                </div>
              )}
            </footer>
          </section>
        </div>

        {/* Tóm tắt */}
        <aside
          aria-labelledby="reg-summary-title"
          className="min-w-0 rounded-xl border border-line bg-white p-5 lg:sticky lg:top-24"
        >
          <h2 id="reg-summary-title" className="text-base font-semibold">
            Tóm tắt đăng ký
          </h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-ink-soft">Giải chạy</dt>
              <dd className="min-w-0 text-right font-medium break-words">
                {event.name}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-ink-soft">Ngày</dt>
              <dd className="text-right font-medium">{formatDate(event.date)}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="shrink-0 text-ink-soft">Cự ly</dt>
              <dd className="min-w-0 text-right font-medium break-words">
                {selectedDistance ? (
                  `${selectedDistance.name || selectedDistance.type} · ${selectedDistance.distanceKm} km`
                ) : (
                  <span className="font-normal text-ink-soft">Chưa chọn</span>
                )}
              </dd>
            </div>
          </dl>
          <div className="mt-4 flex items-start justify-between gap-3 border-t border-line pt-4">
            <span className="pt-1 font-semibold">Tổng cộng</span>
            {selectedDistance ? (
              selectedTicket ? (
                <TicketPriceDisplay ticket={selectedTicket} size="md" align="right" />
              ) : (
                <span className="text-xl font-bold tabular-nums">
                  {formatPrice(selectedDistance.price ?? 0)}
                </span>
              )
            ) : (
              <span className="pt-1 text-ink-soft">—</span>
            )}
          </div>
        </aside>
      </form>
    </div>
  );
}

const STEP_COPY: Record<RegStep, { title: string; intro: string }> = {
  1: { title: "Chọn cự ly", intro: "Chọn cự ly bạn muốn tham gia." },
  2: { title: "Thông tin cá nhân", intro: "Mục có dấu * là bắt buộc." },
  3: { title: "Thông tin y tế", intro: "Mục có dấu * là bắt buộc." },
  4: {
    title: "Xác nhận & thanh toán",
    intro: "Kiểm tra thông tin trước khi mở cổng thanh toán PayOS (QR).",
  },
};

/** "2000-01-31" → "31/01/2000" (ngày thuần, không đổi múi giờ). */
function ymdToVi(ymd: string): string {
  const [y, m, d] = (ymd || "").slice(0, 10).split("-");
  return y && m && d ? `${d}/${m}/${y}` : ymd || "—";
}

function genderLabel(g: string): string {
  if (g === "Male") return "Nam";
  if (g === "Female") return "Nữ";
  if (g === "Other") return "Khác";
  return g || "—";
}

function ErrorText({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 text-sm text-red-700">
      <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Field({
  id,
  label,
  required,
  hint,
  error,
  className,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
        {required ? (
          <span className="text-brand" aria-hidden>
            {" "}
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-xs leading-relaxed text-ink-soft">
          {hint}
        </p>
      ) : null}
      {error ? <ErrorText id={`${id}-error`}>{error}</ErrorText> : null}
    </div>
  );
}

function ConsentBox({
  invalid,
  children,
}: {
  invalid: boolean;
  children: React.ReactNode;
}) {
  return (
    <label
      className={cn(
        "flex cursor-pointer items-start gap-3 rounded-lg border p-4 transition-colors",
        invalid ? "border-red-600" : "border-gray-300 hover:border-ink"
      )}
    >
      {children}
    </label>
  );
}

function ReviewBlock({
  title,
  onEdit,
  disabled,
  children,
}: {
  title: string;
  onEdit: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="border-t border-line pt-6 first:border-t-0 first:pt-0">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-semibold">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          disabled={disabled}
          aria-label={`Sửa ${title.toLowerCase()}`}
          className="-mr-2 inline-flex min-h-11 items-center rounded-md px-2 text-sm font-semibold text-brand hover:text-brand-hover hover:underline focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
        >
          Sửa
        </button>
      </div>
      <dl className="mt-2 grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">{children}</dl>
    </div>
  );
}

function ReviewItem({
  label,
  wide,
  breakAll,
  children,
}: {
  label: string;
  wide?: boolean;
  breakAll?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <dt className="text-xs text-ink-soft">{label}</dt>
      <dd className={cn("mt-0.5 font-medium", breakAll ? "break-all" : "break-words")}>
        {children}
      </dd>
    </div>
  );
}

function StatusPanel({
  title,
  body,
  action,
}: {
  title: string;
  body: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <div className="flex flex-1 items-center bg-wash font-brand text-ink">
      <div className={`${PAGE_SHELL} w-full py-16`}>
        <div className="mx-auto max-w-lg rounded-xl border border-line bg-white p-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{body}</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
            {action}
          </div>
        </div>
      </div>
    </div>
  );
}

function RegisterSkeleton() {
  return (
    <div className="flex-1 bg-wash" aria-busy="true">
      <span className="sr-only" role="status">
        Đang tải…
      </span>
      <div className="border-b border-line bg-white">
        <div className={`${PAGE_SHELL} space-y-3 py-8 motion-safe:animate-pulse`}>
          <div className="h-4 w-24 rounded bg-line" />
          <div className="h-8 w-72 max-w-full rounded bg-line" />
          <div className="h-4 w-56 max-w-full rounded bg-line" />
          <div className="grid grid-cols-4 gap-4 pt-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-1 rounded-full bg-line" />
            ))}
          </div>
        </div>
      </div>
      <div
        className={`${PAGE_SHELL} grid gap-6 py-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8`}
      >
        <div className="h-96 rounded-xl border border-line bg-white" />
        <div className="h-56 rounded-xl border border-line bg-white" />
      </div>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterSkeleton />}>
      <RegisterPageContent />
    </Suspense>
  );
}
