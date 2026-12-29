"use client";

import { useId, useState } from "react";
import { MapPin, Plus, Route, X } from "lucide-react";
import type {
  EventStaffRole,
  StaffDistanceOption,
  StaffStationDto,
} from "@/dto/event-staff.dto";
import { PHOTOGRAPHER_MAX_STATIONS } from "@/dto/event-staff.dto";
import { stationsForDistance } from "@/lib/event-staff-stations";
import StationPicker from "@/components/organizer/StaffStationPicker";

/** Phần sau "—" trong nhãn checkpoint ("10K — CP 2 · 2km" → "CP 2 · 2km"). */
function pointLabel(stations: StaffStationDto[], id: string): string {
  const label = stations.find((s) => s.id === id)?.label ?? id;
  return label.includes("—") ? label.split("—").slice(1).join("—").trim() : label;
}

const FIELD_LABEL =
  "mb-1.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground";

/**
 * Cự ly + vị trí của một phân công trên dòng nhân sự.
 * Mỗi nhân sự thuộc đúng 1 cự ly; vị trí chính là checkpoint của cự ly đó hoặc nhiệm vụ.
 * Photographer có thêm vị trí phụ (chỉ checkpoint cùng cự ly), thêm bằng nút «Thêm vị trí phụ».
 * Hai ô Cự ly / Vị trí nằm cạnh nhau khi khung đủ rộng (container query), xếp dọc khi hẹp.
 */
export default function StaffDistanceAssignment({
  role,
  distanceId,
  stationIds,
  stations,
  distances,
  disabled,
  onSave,
}: {
  role: EventStaffRole;
  distanceId: string | null;
  /** [0] = vị trí chính, còn lại = vị trí phụ. */
  stationIds: string[];
  stations: StaffStationDto[];
  distances: StaffDistanceOption[];
  disabled?: boolean;
  onSave: (distanceId: string | null, stationIds: string[]) => void;
}) {
  const [adding, setAdding] = useState(false);
  const fieldId = useId();
  const primary = stationIds[0] ?? "";
  const secondary = stationIds.slice(1);
  const isPhotographer = role === "photographer";
  const available = stationsForDistance(stations, distanceId);
  const knownDistance = !!distanceId && distances.some((d) => d.id === distanceId);
  const addable = available.filter(
    (s) => s.source === "map" && !stationIds.includes(s.id)
  );
  const canAddMore =
    isPhotographer &&
    !!primary &&
    secondary.length < PHOTOGRAPHER_MAX_STATIONS - 1 &&
    addable.length > 0;

  const changeDistance = (next: string) => {
    if (!next || next === distanceId) return;
    // Đổi cự ly: giữ nhiệm vụ chính (không gắn cự ly), bỏ checkpoint của cự ly cũ.
    const kept = primary && !primary.startsWith("map:") ? [primary] : [];
    setAdding(false);
    onSave(next, kept);
  };

  const changePrimary = (next: string | string[]) => {
    const id = Array.isArray(next) ? next[0] ?? "" : next;
    const rest = secondary.filter((s) => s !== id);
    // Bỏ vị trí chính: vị trí phụ đầu tiên thành vị trí chính.
    onSave(distanceId, id ? [id, ...rest] : rest);
  };

  const removeSecondary = (id: string) =>
    onSave(
      distanceId,
      stationIds.filter((s) => s !== id)
    );

  const addSecondary = (id: string) => {
    setAdding(false);
    if (!id) return;
    onSave(distanceId, [...stationIds, id]);
  };

  return (
    <div className="@container min-w-0">
      <div className="grid gap-3 @xs:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor={`${fieldId}-distance`} className={FIELD_LABEL}>
            <Route className="h-3.5 w-3.5" aria-hidden /> Cự ly
          </label>
          {distances.length === 0 ? (
            <p className="text-xs text-muted-foreground">Giải chưa có cự ly.</p>
          ) : (
            <select
              id={`${fieldId}-distance`}
              value={knownDistance ? distanceId! : ""}
              disabled={disabled}
              onChange={(e) => changeDistance(e.target.value)}
              className={`h-10 w-full rounded-xl border bg-background px-3 text-sm font-medium outline-none transition-colors hover:border-orange-300 focus:border-orange-500/60 focus:ring-2 focus:ring-orange-500/20 disabled:opacity-50 ${
                knownDistance
                  ? "border-border"
                  : "border-amber-400 bg-amber-50/60 text-amber-900"
              }`}
            >
              {!knownDistance ? <option value="">Chọn cự ly…</option> : null}
              {distances.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="min-w-0">
          <p id={`${fieldId}-station`} className={FIELD_LABEL}>
            <MapPin className="h-3.5 w-3.5" aria-hidden />{" "}
            {isPhotographer ? "Vị trí chính" : "Vị trí"}
          </p>
          {knownDistance ? (
            <div role="group" aria-labelledby={`${fieldId}-station`}>
              <StationPicker
                value={primary}
                stations={available}
                disabled={disabled}
                onChange={changePrimary}
              />
            </div>
          ) : (
            <p className="flex h-10 items-center rounded-xl border border-dashed border-border px-3 text-xs text-muted-foreground">
              Chọn cự ly trước
            </p>
          )}
        </div>

        {isPhotographer && knownDistance ? (
          <div className="min-w-0 @xs:col-span-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-muted-foreground">
                Vị trí phụ ({secondary.length}/{PHOTOGRAPHER_MAX_STATIONS - 1})
              </p>
              {canAddMore && !adding ? (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => setAdding(true)}
                  className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-orange-700 hover:bg-orange-50 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" /> Thêm vị trí phụ
                </button>
              ) : null}
            </div>
            {secondary.length > 0 ? (
              <ul className="flex flex-wrap gap-1.5">
                {secondary.map((id) => (
                  <li
                    key={id}
                    className="inline-flex max-w-full items-center gap-1 rounded-full border border-orange-200 bg-orange-50 py-0.5 pl-2.5 pr-1 text-xs font-semibold text-orange-900"
                  >
                    <span className="truncate">{pointLabel(stations, id)}</span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => removeSecondary(id)}
                      aria-label={`Bỏ vị trí phụ ${pointLabel(stations, id)}`}
                      className="flex h-6 w-6 items-center justify-center rounded-full hover:bg-orange-200 disabled:opacity-40"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </li>
                ))}
              </ul>
            ) : !adding ? (
              <p className="text-xs text-muted-foreground">
                {primary
                  ? addable.length > 0
                    ? "Chưa có vị trí phụ."
                    : "Cự ly không còn checkpoint để thêm."
                  : "Gán vị trí chính trước."}
              </p>
            ) : null}
            {adding ? (
              <select
                autoFocus
                defaultValue=""
                disabled={disabled}
                onChange={(e) => addSecondary(e.target.value)}
                onBlur={() => setAdding(false)}
                aria-label="Thêm vị trí phụ"
                className="mt-1.5 h-10 w-full rounded-xl border border-orange-300 bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-orange-500/20"
              >
                <option value="">Chọn checkpoint…</option>
                {addable.map((s) => (
                  <option key={s.id} value={s.id}>
                    {pointLabel(stations, s.id)}
                  </option>
                ))}
              </select>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
