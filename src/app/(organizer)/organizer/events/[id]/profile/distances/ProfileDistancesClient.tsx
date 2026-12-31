"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  CalendarRange,
  ChevronDown,
  ChevronRight,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { getEventById } from "@/api/events";
import {
  getOrganizerDistances,
  replaceEventDistances,
} from "@/api/event-packages";
import EventProfileSectionHeader from "@/components/organizer/EventProfileSectionHeader";
import type { RaceEventDto } from "@/dto/event.dto";
import type { OrganizerDistanceDto } from "@/dto/event-distance.dto";
import { getApiErrorMessage } from "@/lib/error";
import { toastError, toastInfo, toastSuccess } from "@/lib/toast";
import { canEditProfile } from "../_shared";
import {
  addOtherDistanceRow,
  addSharedPriceType,
  buildDistancesPayload,
  createDistanceRows,
  describeBibRangeChanges,
  extractEventDays,
  extractRegistrationDateWindow,
  formatYmdVi,
  getDistanceDays,
  getPriceTypeDateError,
  getPriceTypeError,
  maxYmd,
  pickDistanceEndDate,
  pickDistanceStartDate,
  removeOtherDistanceRow,
  removeSharedPriceType,
  requiresRegularDates,
  updateSharedPriceType,
  validateDistanceRows,
  type DistanceRow,
  type EventDays,
  type PriceType,
} from "./distances-form";
import { todayYmdLocal } from "@/lib/event-lifecycle";

export default function ProfileDistancesClient() {
  const params = useParams();
  const eventId = String(params?.id || "");
  const [event, setEvent] = useState<RaceEventDto | null>(null);
  const [rows, setRows] = useState<DistanceRow[]>([]);
  const [saved, setSaved] = useState<OrganizerDistanceDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSetup = useCallback(async () => {
    const [metadata, detail] = await Promise.all([
      getEventById(eventId),
      getOrganizerDistances(eventId),
    ]);
    return {
      event: {
        ...metadata,
        status: detail.status,
        registrationOpensAtUtc:
          detail.registrationOpensAtUtc ?? metadata.registrationOpensAtUtc,
        registrationClosesAtUtc:
          detail.registrationClosesAtUtc ?? metadata.registrationClosesAtUtc,
      },
      rows: createDistanceRows(detail, metadata.date),
      saved: detail.distances,
    };
  }, [eventId]);

  useEffect(() => {
    let cancelled = false;
    if (!eventId) return;
    void fetchSetup()
      .then((setup) => {
        if (!cancelled) {
          setEvent(setup.event);
          setRows(setup.rows);
          setSaved(setup.saved);
          setError(null);
        }
      })
      .catch((e: unknown) => {
        if (!cancelled) {
          setError(getApiErrorMessage(e, "Không tải được cự ly và giá vé."));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId, fetchSetup]);

  const editable = !!event && canEditProfile(event.status);
  const registrationWindow = extractRegistrationDateWindow(
    event?.registrationOpensAtUtc,
    event?.registrationClosesAtUtc
  );
  const hasRegistrationWindow = Boolean(registrationWindow);
  const eventDays = extractEventDays(event?.date, event?.endDate);
  const disabled = !editable || saving;
  const pricingDisabled = disabled || !hasRegistrationWindow;
  const selected = rows.filter((r) => r.selected);
  const totalCapacity = selected.reduce(
    (sum, r) => sum + (Number(r.capacity) || 0),
    0
  );
  const packageCap = event?.packagePurchaseId
    ? event.totalRunners
    : undefined;

  const updateRow = (rowKey: string, patch: Partial<DistanceRow>) => {
    setRows((previous) =>
      previous.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r))
    );
  };

  const sharedTypes = rows[0]?.types ?? [];
  const regularDatesRequired = requiresRegularDates(sharedTypes);
  const minSelectableDate = registrationWindow
    ? maxYmd(todayYmdLocal(), registrationWindow.from)
    : todayYmdLocal();
  const maxSelectableDate = registrationWindow?.to;

  const updateType = (
    index: number,
    patch: Partial<Omit<PriceType, "price">>
  ) => {
    setRows((previous) => updateSharedPriceType(previous, index, patch));
  };

  const updatePrice = (row: DistanceRow, index: number, price: string) => {
    updateRow(row.rowKey, {
      types: row.types.map((t, i) => (i === index ? { ...t, price } : t)),
    });
  };

  const handleSave = async () => {
    if (!editable || saving) return;
    const validation = validateDistanceRows(
      rows,
      packageCap,
      registrationWindow,
      todayYmdLocal(),
      eventDays
    );
    if (validation) {
      setError(validation);
      toastError(validation);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await replaceEventDistances(eventId, buildDistancesPayload(rows));
      toastSuccess("Đã lưu cự ly và giá vé.");
      try {
        const setup = await fetchSetup();
        setEvent(setup.event);
        setRows(setup.rows);
        setSaved(setup.saved);
        const bibChanges = describeBibRangeChanges(saved, setup.saved);
        if (bibChanges) toastInfo(bibChanges, { autoClose: 10000 });
      } catch (e) {
        setEvent(null);
        setError(
          getApiErrorMessage(
            e,
            "Đã lưu nhưng không tải lại được dữ liệu. Vui lòng tải lại trang."
          )
        );
      }
    } catch (e) {
      setError(getApiErrorMessage(e, "Không lưu được cự ly và giá vé."));
      toastError(e, "Không lưu được cự ly và giá vé.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div
        className="flex min-h-[40vh] flex-col items-center justify-center"
        role="status"
      >
        <Loader2 className="h-8 w-8 animate-spin text-orange-500" />
        <p className="mt-3 text-sm text-muted-foreground">
          Đang tải cự ly và giá vé…
        </p>
      </div>
    );
  }

  if (!event) {
    return (
      <div className="space-y-4 py-16 text-center" role="alert">
        <AlertCircle className="mx-auto h-10 w-10 text-red-500" />
        <p className="text-sm text-red-600">
          {error || "Không tải được dữ liệu."}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mr-4 text-sm font-bold text-orange-600"
        >
          Tải lại
        </button>
        <Link href="/my-events" className="text-sm font-bold text-orange-600">
          Về danh sách
        </Link>
      </div>
    );
  }

  const fixedRows = rows.filter((r) => r.type !== "OTHER");
  const otherRows = rows.filter((r) => r.type === "OTHER");

  return (
    <div className="space-y-6">
      <EventProfileSectionHeader
        eventId={eventId}
        title="Cự ly & giá vé"
        actions={
          editable ? (
            <button
              type="button"
              disabled={saving || !hasRegistrationWindow}
              title={
                !hasRegistrationWindow
                  ? "Thiết lập ngày mở đăng ký ở Thông tin cơ bản trước"
                  : undefined
              }
              onClick={() => void handleSave()}
              className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-orange-500 to-red-600 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {saving ? "Đang lưu…" : "Lưu cự ly & giá vé"}
            </button>
          ) : null
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </div>
      )}
      {!editable && (
        <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
          Chỉ có thể chỉnh sửa khi giải ở trạng thái nháp hoặc bị từ chối.
        </p>
      )}
      {editable && !hasRegistrationWindow && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <div className="flex items-start gap-2.5">
            <CalendarRange className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">
                Chưa thiết lập ngày mở bán vé
              </p>
              <p className="mt-0.5 text-xs text-amber-800">
                Vui lòng chọn ngày mở đăng ký tại mục Thông tin cơ bản trước. Tất
                cả đợt giá vé cự ly nằm trong khoảng từ ngày mở đến hết ngày
                trước ngày chạy.
              </p>
            </div>
          </div>
          <Link
            href={`/organizer/events/${eventId}/profile/basic#registration-window`}
            className="inline-flex shrink-0 items-center rounded-full bg-amber-600 px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-amber-700"
          >
            Thiết lập lịch mở bán vé →
          </Link>
        </div>
      )}

      <section
        aria-labelledby="distances-heading"
        className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="distances-heading" className="text-lg font-bold">
              Cự ly
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Chọn các cự ly phổ biến hoặc bấm{" "}
              <strong>Thêm cự ly khác</strong> để nhập số km riêng.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Tổng sức chứa:{" "}
              <strong>{totalCapacity.toLocaleString("vi-VN")}</strong>
              {packageCap
                ? ` / ${packageCap.toLocaleString("vi-VN")} VĐV (gói)`
                : " VĐV"}
            </p>
            {eventDays && (
              <p className="mt-1 text-xs text-muted-foreground">
                {eventDays.to > eventDays.from ? (
                  <>
                    Mỗi cự ly có ngày xuất phát và ngày cut-off riêng trong khoảng{" "}
                    {formatYmdVi(eventDays.from)} – {formatYmdVi(eventDays.to)}, không
                    chọn thì theo ngày {formatYmdVi(eventDays.from)}.
                  </>
                ) : (
                  <>
                    Giải diễn ra một ngày ({formatYmdVi(eventDays.from)}). Muốn cự ly
                    chạy hoặc cut-off sang ngày khác, đặt «Ngày kết thúc» ở{" "}
                    <Link
                      href={`/organizer/events/${eventId}/profile/basic`}
                      className="font-bold text-orange-600"
                    >
                      Thông tin cơ bản
                    </Link>{" "}
                    trước.
                  </>
                )}
              </p>
            )}
          </div>
          {editable && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setRows((prev) => addOtherDistanceRow(prev))}
              className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm cự ly khác (OTHER)
            </button>
          )}
        </div>

        <div className="space-y-3">
          {fixedRows.map((row) => (
            <DistanceAccordion
              key={row.rowKey}
              row={row}
              eventDays={eventDays}
              disabled={disabled}
              onPatch={(patch) => updateRow(row.rowKey, patch)}
            />
          ))}
          {otherRows.map((row) => (
            <DistanceAccordion
              key={row.rowKey}
              row={row}
              eventDays={eventDays}
              disabled={disabled}
              onPatch={(patch) => updateRow(row.rowKey, patch)}
              onRemove={
                editable && row.registeredCount === 0
                  ? () =>
                      setRows((prev) =>
                        removeOtherDistanceRow(prev, row.rowKey)
                      )
                  : undefined
              }
            />
          ))}
        </div>
      </section>

      <section
        aria-labelledby="prices-heading"
        className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="prices-heading" className="text-lg font-bold">
            Giá vé
          </h2>
          {editable && (
            <button
              type="button"
              disabled={saving || !selected.length || !hasRegistrationWindow}
              onClick={() => setRows((previous) => addSharedPriceType(previous))}
              className="inline-flex items-center gap-1.5 rounded-full border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-bold text-orange-700 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Thêm loại giá
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Tạo loại giá một lần để áp dụng cho tất cả cự ly đã chọn. Tên,
          key và khoảng ngày dùng chung; nhập giá tiền cho từng cự ly.
        </p>
        {registrationWindow && (
          <p className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-orange-200/80 bg-orange-50/70 px-3 py-1.5 text-xs font-medium text-orange-900">
            <CalendarRange className="h-3.5 w-3.5 shrink-0 text-orange-600" />
            Thời hạn mở đăng ký của giải:{" "}
            <strong>
              {formatYmdVi(registrationWindow.from)} →{" "}
              {formatYmdVi(registrationWindow.to)}
            </strong>
            . Mọi đợt giá vé phải nằm trong khoảng ngày này.
          </p>
        )}
        <p className="mt-1 text-xs text-muted-foreground">
          Key chứa “early”: giá thấp hơn và kết thúc trước Regular. Key chứa
          “late”: giá cao hơn và bắt đầu sau Regular (không phân biệt
          hoa/thường). Các đợt này không được trùng ngày với Regular.
        </p>
        {!hasRegistrationWindow ? (
          <div className="mt-5 rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-6 text-center text-sm text-amber-900">
            <p className="font-semibold">
              Cần chọn ngày mở đăng ký trước khi thiết lập giá vé.
            </p>
            <Link
              href={`/organizer/events/${eventId}/profile/basic#registration-window`}
              className="mt-3 inline-flex items-center rounded-full bg-orange-600 px-4 py-2 text-xs font-bold text-white hover:bg-orange-700"
            >
              Đi tới Thông tin cơ bản →
            </Link>
          </div>
        ) : !selected.length ? (
          <p className="mt-5 rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
            Chọn cự ly ở trên để thiết lập giá vé.
          </p>
        ) : (
          <div className="mt-5 space-y-4">
            {sharedTypes.map((type, index) => {
              const regular = index === 0;
              const dateError = getPriceTypeDateError(
                type,
                sharedTypes[0],
                regularDatesRequired,
                registrationWindow
              );
              const dateDescription = dateError
                ? `price-date-error-${index}`
                : undefined;
              return (
                <div
                  key={index}
                  className={`rounded-xl border p-4 ${
                    regular
                      ? "border-orange-200 bg-orange-50/40"
                      : "border-border bg-muted/20"
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold">
                      {regular
                        ? "Regular · Giá gốc bắt buộc"
                        : type.name || `Loại giá ${index + 1}`}
                    </h3>
                    {!regular && editable && (
                      <button
                        type="button"
                        disabled={saving}
                        aria-label={`Xóa loại giá ${type.name || index + 1} khỏi tất cả cự ly`}
                        onClick={() =>
                          setRows((previous) =>
                            removeSharedPriceType(previous, index)
                          )
                        }
                        className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Field label="Tên loại giá">
                      <input
                        value={type.name}
                        disabled={pricingDisabled || regular}
                        placeholder="VD: Early Bird"
                        onChange={(e) =>
                          updateType(index, { name: e.target.value })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Key">
                      <input
                        value={type.key}
                        disabled={pricingDisabled || regular}
                        placeholder="VD: early_bird"
                        onChange={(e) =>
                          updateType(index, { key: e.target.value })
                        }
                        className={inputClass}
                      />
                    </Field>
                    <Field
                      label={
                        regular && !regularDatesRequired
                          ? "Từ ngày (tùy chọn)"
                          : "Từ ngày"
                      }
                    >
                      <input
                        type="date"
                        min={minSelectableDate}
                        max={maxSelectableDate}
                        value={type.dateFrom}
                        disabled={pricingDisabled}
                        required={!regular || regularDatesRequired}
                        aria-invalid={!!dateError}
                        aria-describedby={dateDescription}
                        onChange={(e) => {
                          const dateFrom = e.target.value;
                          const patch: Partial<Omit<PriceType, "price">> = {
                            dateFrom,
                          };
                          if (
                            dateFrom &&
                            type.dateTo &&
                            type.dateTo < dateFrom
                          ) {
                            patch.dateTo = dateFrom;
                          }
                          updateType(index, patch);
                        }}
                        className={inputClass}
                      />
                    </Field>
                    <Field
                      label={
                        regular && !regularDatesRequired
                          ? "Đến ngày (tùy chọn)"
                          : "Đến ngày"
                      }
                    >
                      <input
                        type="date"
                        min={maxYmd(
                          type.dateFrom || minSelectableDate,
                          minSelectableDate
                        )}
                        max={maxSelectableDate}
                        value={type.dateTo}
                        disabled={pricingDisabled}
                        required={!regular || regularDatesRequired}
                        aria-invalid={!!dateError}
                        aria-describedby={dateDescription}
                        onChange={(e) =>
                          updateType(index, { dateTo: e.target.value })
                        }
                        className={inputClass}
                      />
                    </Field>
                  </div>
                  {dateError && (
                    <p
                      id={`price-date-error-${index}`}
                      className="mt-2 text-xs text-red-600"
                      role="status"
                    >
                      {dateError}
                    </p>
                  )}
                  <div className="mt-4 border-t border-border/60 pt-3">
                    <p className="mb-3 text-xs font-semibold text-muted-foreground">
                      Giá áp dụng cho {selected.length} cự ly đã chọn (đ)
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      {selected.map((row) => {
                        const priceType = row.types[index];
                        const typeError = getPriceTypeError(
                          priceType,
                          row.types[0].price
                        );
                        return (
                          <div key={row.rowKey} className="min-w-0">
                            <Field
                              label={`${row.type} · ${row.name || "Chưa đặt tên"}`}
                            >
                              <div className="relative">
                              <input
                                type="text"
                                inputMode="numeric"
                                value={formatMoneyInput(priceType.price)}
                                disabled={pricingDisabled}
                                placeholder="Nhập giá vé"
                                aria-invalid={!!typeError}
                                aria-describedby={
                                  typeError
                                    ? `price-error-${index}-${row.rowKey}`
                                    : undefined
                                }
                                onChange={(e) =>
                                  updatePrice(
                                    row,
                                    index,
                                    moneyDigits(e.target.value)
                                  )
                                }
                                className={`${inputClass} pr-7`}
                              />
                              <span className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground">
                                đ
                              </span>
                              </div>
                            </Field>
                            {typeError && (
                              <p
                                id={`price-error-${index}-${row.rowKey}`}
                                className="mt-2 text-xs text-red-600"
                                role="status"
                              >
                                {typeError}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  {regular && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Giá Regular được dùng làm giá gốc ngoài các đợt giá.{" "}
                      {regularDatesRequired
                        ? "Phải nhập khoảng ngày khi có loại giá early hoặc late."
                        : "Có thể để trống cả hai ngày nếu không có loại giá early hoặc late."}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function DistanceAccordion({
  row,
  eventDays,
  disabled,
  onPatch,
  onRemove,
}: {
  row: DistanceRow;
  eventDays: EventDays | null;
  disabled: boolean;
  onPatch: (patch: Partial<DistanceRow>) => void;
  onRemove?: () => void;
}) {
  const title =
    row.type === "OTHER"
      ? `Khác · ${row.distanceKm ? `${row.distanceKm} km` : "nhập km"}`
      : `${row.distanceKm} km`;
  const days = eventDays && getDistanceDays(row, eventDays);
  const pickDays =
    eventDays && (eventDays.to > eventDays.from || row.startDate || row.endDate)
      ? eventDays
      : null;

  return (
    <div
      className={`overflow-hidden rounded-xl border ${
        row.selected
          ? "border-orange-200 bg-orange-50/20"
          : "border-border bg-muted/30"
      }`}
    >
      <div className="flex items-center gap-2 px-4 py-3.5">
        <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={row.selected}
            disabled={disabled || row.registeredCount > 0}
            aria-controls={`distance-${row.rowKey}`}
            aria-expanded={row.selected}
            onChange={(e) => onPatch({ selected: e.target.checked })}
            className="h-4 w-4 accent-orange-600"
          />
          <span className="font-bold">{title}</span>
          <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-muted-foreground">
            {row.type}
          </span>
          <span className="ml-auto text-xs text-muted-foreground">
            {row.registeredCount > 0
              ? `${row.registeredCount} VĐV đã đăng ký · Không thể bỏ chọn`
              : row.selected
                ? "Đã chọn"
                : "Chưa chọn"}
          </span>
          {row.selected ? (
            <ChevronDown className="h-4 w-4 shrink-0 text-orange-600" />
          ) : (
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          )}
        </label>
        {onRemove && (
          <button
            type="button"
            disabled={disabled}
            aria-label="Xóa cự ly OTHER"
            onClick={onRemove}
            className="rounded-lg p-1.5 text-red-600 hover:bg-red-50 disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        )}
      </div>
      {row.selected && (
        <div
          id={`distance-${row.rowKey}`}
          className="grid grid-cols-1 gap-3 border-t border-orange-100 p-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <Field label="Tên cự ly">
            <input
              value={row.name}
              maxLength={100}
              disabled={disabled}
              onChange={(e) => onPatch({ name: e.target.value })}
              className={inputClass}
            />
          </Field>
          <Field label={row.kmLocked ? "Km (theo type)" : "Km *"}>
            <input
              type="number"
              min={0.1}
              max={500}
              step="any"
              value={row.distanceKm}
              disabled={disabled || row.kmLocked}
              placeholder={row.kmLocked ? undefined : "VD: 6"}
              onChange={(e) => onPatch({ distanceKm: e.target.value })}
              className={inputClass}
            />
          </Field>
          <div className={pickDays ? "sm:col-span-2" : undefined}>
            <Field label="Sức chứa (VĐV)">
              <input
                type="number"
                min={Math.max(1, row.registeredCount)}
                max={500000}
                step={1}
                value={row.capacity}
                disabled={disabled}
                onChange={(e) => onPatch({ capacity: e.target.value })}
                className={inputClass}
              />
            </Field>
          </div>
          {pickDays && days && (
            <Field label="Ngày xuất phát">
              <input
                type="date"
                min={pickDays.from}
                max={pickDays.to}
                value={days.start}
                disabled={disabled}
                onChange={(e) =>
                  onPatch(pickDistanceStartDate(row, pickDays, e.target.value))
                }
                className={inputClass}
              />
            </Field>
          )}
          <Field label="Giờ xuất phát">
            <input
              type="time"
              value={row.startAt}
              disabled={disabled}
              onChange={(e) => onPatch({ startAt: e.target.value })}
              className={inputClass}
            />
          </Field>
          {pickDays && days && (
            <Field label="Ngày cut-off">
              <input
                type="date"
                min={days.start}
                max={pickDays.to}
                value={days.end}
                disabled={disabled}
                onChange={(e) =>
                  onPatch(pickDistanceEndDate(row, pickDays, e.target.value))
                }
                className={inputClass}
              />
            </Field>
          )}
          <Field label="Giờ kết thúc / cutoff">
            <input
              type="time"
              min={days && days.end > days.start ? undefined : row.startAt || undefined}
              value={row.endAt}
              disabled={disabled}
              onChange={(e) => onPatch({ endAt: e.target.value })}
              className={inputClass}
            />
          </Field>
        </div>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold text-muted-foreground">
        {label}
      </span>
      {children}
    </label>
  );
}

/** Chỉ giữ chữ số của giá vé (người dùng có thể gõ "150,000"). */
function moneyDigits(text: string): string {
  return text.replace(/\D/g, "").replace(/^0+(?=\d)/, "").slice(0, 9);
}

/** "150000" → "150,000" để hiển thị trong ô giá vé. Chuỗi rỗng giữ nguyên. */
function formatMoneyInput(value: string): string {
  const digits = moneyDigits(value.split(".")[0] ?? "");
  return digits ? new Intl.NumberFormat("en-US").format(Number(digits)) : "";
}

const inputClass =
  "w-full min-w-0 rounded-lg border border-border bg-background px-2.5 py-2 text-sm disabled:opacity-60 focus:border-orange-500/50 focus:outline-none focus:ring-2 focus:ring-orange-500/20";
