"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  AlertCircle,
  Flag,
  Loader2,
  MessageSquareText,
  Send,
  Ticket,
  Timer,
  Trophy,
} from "lucide-react";
import { createComplaint } from "@/api/complaints";
import { getMyRegistrations } from "@/api/events";
import type { ComplaintCategory } from "@/dto/complaint.dto";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { ComplaintError, ComplaintLoading } from "./ComplaintFeedback";
import { useComplaintResource } from "./use-complaint-resource";
import {
  COMPLAINT_CATEGORY_OPTIONS,
  complaintDetailHref,
  complaintFormError,
  getComplaintCategoryConfig,
  isComplaintId,
  normalizeComplaintCategory,
} from "@/lib/complaints";
import { getApiErrorMessage } from "@/lib/error";
import { PAGE_SHELL_FORM } from "@/lib/page-shell";
import type { RegistrationDto } from "@/dto/event.dto";

const CATEGORY_ICONS: Record<ComplaintCategory, typeof Timer> = {
  timing_result: Timer,
  bib_checkin: Ticket,
  course_organization: Flag,
  prize_award: Trophy,
  other: MessageSquareText,
};

export default function CreateComplaintForm({
  eventId,
  distanceId,
  initialCategory,
  initialPrizeTitle,
  initialExpectedAmount,
}: {
  eventId: string;
  distanceId?: string;
  initialCategory?: string;
  initialPrizeTitle?: string;
  initialExpectedAmount?: string;
}) {
  if (!isComplaintId(eventId))
    return (
      <div className={`${PAGE_SHELL_FORM} py-8`}>
        <ComplaintError message="Mã giải chạy không hợp lệ." />
        <Button variant="link" asChild>
          <Link href="/disputes">Về danh sách khiếu nại</Link>
        </Button>
      </div>
    );
  return (
    <CreateComplaintContext
      key={`${eventId}:${distanceId ?? ""}:${initialCategory ?? ""}`}
      eventId={eventId}
      distanceId={distanceId}
      initialCategory={initialCategory}
      initialPrizeTitle={initialPrizeTitle}
      initialExpectedAmount={initialExpectedAmount}
    />
  );
}

function CreateComplaintContext({
  eventId,
  distanceId,
  initialCategory,
  initialPrizeTitle,
  initialExpectedAmount,
}: {
  eventId: string;
  distanceId?: string;
  initialCategory?: string;
  initialPrizeTitle?: string;
  initialExpectedAmount?: string;
}) {
  const registrations = useComplaintResource(
    "create-registration",
    getMyRegistrations,
  );
  const eligible = (registrations.data ?? []).filter(
    (registration) =>
      registration.eventId === eventId &&
      ["confirmed", "finished"].includes(registration.status.toLowerCase()),
  );
  const selected = distanceId
    ? eligible.find((registration) => registration.distanceId === distanceId)
    : eligible.length === 1
      ? eligible[0]
      : undefined;
  return (
    <div className={`${PAGE_SHELL_FORM} max-w-3xl space-y-5 py-8`}>
      <Button variant="ghost" asChild>
        <Link href="/disputes">
          <ArrowLeft />
          Khiếu nại của tôi
        </Link>
      </Button>
      {registrations.loading ? (
        <ComplaintLoading />
      ) : registrations.error ? (
        <ComplaintError
          message={registrations.error}
          onRetry={registrations.reload}
        />
      ) : selected ? (
        <ComplaintForm
          registration={selected}
          initialCategory={initialCategory}
          initialPrizeTitle={initialPrizeTitle}
          initialExpectedAmount={initialExpectedAmount}
        />
      ) : (
        <Card className="shadow-none">
          <CardHeader>
            <CardTitle>
              {eligible.length > 1 && !distanceId
                ? "Chọn cự ly đã tham gia"
                : "Không có đăng ký phù hợp"}
            </CardTitle>
            <CardDescription>
              Chỉ có thể gửi khiếu nại cho cự ly bạn đã được xác nhận hoặc đã
              hoàn thành.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-3">
            {eligible.map((registration) => (
              <Button key={registration.id} variant="outline" asChild>
                <Link
                  href={`/dispute/${eventId}?distanceId=${registration.distanceId}${
                    initialCategory
                      ? `&category=${encodeURIComponent(initialCategory)}`
                      : ""
                  }`}
                >
                  {registration.distanceName || "Cự ly đã đăng ký"}
                </Link>
              </Button>
            ))}
            {!eligible.length && (
              <Button variant="outline" asChild>
                <Link href="/disputes">Chọn giải khác</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function ComplaintForm({
  registration,
  initialCategory,
  initialPrizeTitle,
  initialExpectedAmount,
}: {
  registration: RegistrationDto;
  initialCategory?: string;
  initialPrizeTitle?: string;
  initialExpectedAmount?: string;
}) {
  const router = useRouter();
  const [category, setCategory] = useState<ComplaintCategory>(() =>
    initialCategory
      ? normalizeComplaintCategory(initialCategory)
      : "timing_result",
  );
  const [title, setTitle] = useState(() =>
    initialCategory === "prize_award" && initialPrizeTitle
      ? `Khiếu nại giải thưởng: ${initialPrizeTitle}`
      : "",
  );
  const [content, setContent] = useState("");
  const [details, setDetails] = useState<Record<string, string>>(() => ({
    bibNumber: (registration.bibNumber || "").trim(),
    ...(initialPrizeTitle ? { prizeTitle: initialPrizeTitle } : {}),
    ...(initialExpectedAmount ? { expectedAmount: initialExpectedAmount } : {}),
  }));
  const [evidenceLinks, setEvidenceLinks] = useState(["", "", "", "", ""]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const activeConfig = getComplaintCategoryConfig(category);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const cleanDetails: Record<string, string> = {};
    for (const field of activeConfig.extraFields) {
      const value = (details[field.key] || "").trim();
      if (value) cleanDetails[field.key] = value;
    }

    const input = {
      title: title.trim(),
      content: content.trim(),
      evidenceLinks: evidenceLinks.map((link) => link.trim()).filter(Boolean),
    };
    const validation = complaintFormError(input);
    if (validation) {
      setError(validation);
      return;
    }
    setError("");
    setSubmitting(true);
    try {
      const complaint = await createComplaint({
        ...input,
        category,
        details: Object.keys(cleanDetails).length > 0 ? cleanDetails : undefined,
        eventId: registration.eventId,
        distanceId: registration.distanceId,
      });
      router.replace(complaintDetailHref(complaint.id));
    } catch (failure) {
      setError(
        getApiErrorMessage(
          failure,
          "Không thể gửi khiếu nại. Vui lòng thử lại.",
        ),
      );
      setSubmitting(false);
    }
  }

  return (
    <Card className="shadow-none">
      <CardHeader>
        <CardTitle className="text-xl">Gửi khiếu nại tới Ban tổ chức</CardTitle>
        <CardDescription>
          {registration.eventName || "Giải chạy đã tham gia"} ·{" "}
          {registration.distanceName || "Cự ly đã đăng ký"}
          {registration.bibNumber ? ` · BIB ${registration.bibNumber}` : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-6">
          <fieldset disabled={submitting} className="space-y-6">
            {/* Bước 1: Chọn loại biểu mẫu khiếu nại */}
            <div className="space-y-2.5">
              <div>
                <Label className="text-sm font-semibold">
                  1. Chọn loại biểu mẫu khiếu nại{" "}
                  <span className="text-destructive">*</span>
                </Label>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Chọn đúng loại vấn đề để Ban tổ chức phân loại và xử lý nhanh hơn.
                </p>
              </div>
              <div
                role="radiogroup"
                aria-label="Loại khiếu nại"
                className="grid gap-2.5 sm:grid-cols-2"
              >
                {COMPLAINT_CATEGORY_OPTIONS.map((option) => {
                  const Icon = CATEGORY_ICONS[option.value];
                  const selected = category === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setCategory(option.value)}
                      className={`flex min-h-11 items-start gap-3 rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? "border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30"
                          : "border-border bg-background hover:border-orange-300 hover:bg-muted/30"
                      }`}
                    >
                      <span
                        className={`mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg ${
                          selected
                            ? "bg-orange-500 text-white"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-sm font-semibold text-foreground">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted-foreground">
                          {option.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <Separator />

            {/* Bước 2: Thông tin chi tiết theo loại biểu mẫu */}
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold">
                  2. Nội dung biểu mẫu · {activeConfig.label}
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {activeConfig.description}
                </p>
              </div>

              {activeConfig.extraFields.length > 0 && (
                <div className="grid gap-4 rounded-xl border border-border/70 bg-muted/25 p-4 sm:grid-cols-2">
                  {activeConfig.extraFields.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <Label
                        htmlFor={`complaint-detail-${field.key}`}
                        className="text-xs font-semibold"
                      >
                        {field.label}
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          (khuyến nghị)
                        </span>
                      </Label>
                      <Input
                        id={`complaint-detail-${field.key}`}
                        value={details[field.key] ?? ""}
                        maxLength={field.maxLength ?? 200}
                        placeholder={field.placeholder}
                        onChange={(e) =>
                          setDetails((prev) => ({
                            ...prev,
                            [field.key]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="complaint-title">
                  Tiêu đề <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="complaint-title"
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  maxLength={200}
                  required
                  placeholder={activeConfig.titlePlaceholder}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="complaint-content">
                  Nội dung chi tiết <span className="text-destructive">*</span>
                </Label>
                <Textarea
                  id="complaint-content"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  maxLength={2000}
                  required
                  rows={6}
                  placeholder={activeConfig.contentPlaceholder}
                />
                <p className="text-right text-xs text-muted-foreground">
                  {content.length}/2000 ký tự
                </p>
              </div>
            </div>

            <Separator />

            {/* Bước 3: Bằng chứng */}
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-semibold">3. Link bằng chứng</h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Cần ít nhất 1 link, tối đa 5 link (Google Drive, Strava, ảnh chụp sao kê/đồng hồ…). Đảm bảo ban tổ chức có quyền xem tài liệu.
                </p>
              </div>
              {evidenceLinks.map((link, index) => (
                <div key={index} className="space-y-2">
                  <Label htmlFor={`complaint-evidence-${index}`}>
                    Bằng chứng {index + 1}
                    {index === 0 ? (
                      <span className="text-destructive"> *</span>
                    ) : (
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        (tùy chọn)
                      </span>
                    )}
                  </Label>
                  <Input
                    id={`complaint-evidence-${index}`}
                    type="url"
                    inputMode="url"
                    value={link}
                    required={index === 0}
                    placeholder="https://drive.google.com/..."
                    onChange={(event) =>
                      setEvidenceLinks((previous) =>
                        previous.map((value, position) =>
                          position === index ? event.target.value : value,
                        ),
                      )
                    }
                  />
                </div>
              ))}
            </div>
          </fieldset>
          {error && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Không thể gửi khiếu nại</AlertTitle>
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <Button type="button" variant="outline" asChild>
              <Link href="/disputes">Hủy</Link>
            </Button>
            <Button
              type="submit"
              disabled={submitting}
              className="bg-orange-600 text-white hover:bg-orange-700"
            >
              {submitting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Send />
              )}
              {submitting ? "Đang gửi..." : "Gửi khiếu nại"}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
