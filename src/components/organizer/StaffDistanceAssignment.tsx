"use client";

import { useState } from "react";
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

/**
 * Cự ly + vị trí của một phân công trên card nhân sự.
 * Mỗi nhân sự thuộc đúng 1 cự ly; vị trí chính là checkpoint của cự ly đó hoặc nhiệm vụ.
 * Photographer có thêm vị trí phụ (chỉ checkpoint cùng cự ly), thêm bằng nút «Thêm».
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
    <div className="mt-2 space-y-2">
      <div>
        <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <Route className="h-3 w-3" /> Cự ly
        </p>
        {distances.length === 0 ? (
          <p className="text-xs text-muted-foreground">Giải chưa có cự ly.</p>
        ) : (
          <select
            value={knownDistance ? distanceId! : ""}
            disabled={disabled}
            onChange={(e) => changeDistance(e.target.value)}
            aria-label="Cự ly phụ trách"
            className={`w-full rounded-xl border bg-background px-3 py-1.5 text-xs font-semibold outline-none hover:border-orange-300 focus:border-orange-500/50 disabled:opacity-50 ${
              knownDistance ? "border-border" : "border-amber-400 text-amber-800"
            }`}
          >
            {!knownDistance ? <option value="">— Chọn cự ly —</option> : null}
            {distances.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
        )}
      </div>

      <div>
        <p className="mb-1 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <MapPin className="h-3 w-3" /> {isPhotographer ? "Vị trí chính" : "Vị trí"}
        </p>
        {knownDistance ? (
          <StationPicker
            value={primary}
            stations={available}
            disabled={disabled}
            compact
            onChange={changePrimary}
          />
        ) : (
          <p className="text-xs text-muted-foreground">Chọn cự ly trước khi gán vị trí.</p>
        )}
      </div>

      {isPhotographer && knownDistance ? (
        <div>
          <div className="mb-1 flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Vị trí phụ ({secondary.length}/{PHOTOGRAPHER_MAX_STATIONS - 1})
            </p>
            {canAddMore && !adding ? (
              <button
                type="button"
                disabled={disabled}
                onClick={() => setAdding(true)}
                className="inline-flex items-center gap-0.5 rounded-md border border-orange-300 px-1.5 py-0.5 text-[10px] font-bold text-orange-700 hover:bg-orange-50 disabled:opacity-40"
              >
                <Plus className="h-2.5 w-2.5" /> Thêm
              </button>
            ) : null}
          </div>
          {secondary.length > 0 ? (
            <ul className="flex flex-wrap gap-1">
              {secondary.map((id) => (
                <li
                  key={id}
                  className="inline-flex max-w-full items-center gap-1 rounded-full border border-orange-200 bg-orange-50 py-0.5 pl-2 pr-1 text-[11px] font-semibold text-orange-900"
                >
                  <span className="truncate">{pointLabel(stations, id)}</span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => removeSecondary(id)}
                    aria-label={`Bỏ vị trí phụ ${pointLabel(stations, id)}`}
                    className="rounded-full p-0.5 hover:bg-orange-200 disabled:opacity-40"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          ) : !adding ? (
            <p className="text-[11px] text-muted-foreground">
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
              className="mt-1 w-full rounded-xl border border-orange-300 bg-background px-3 py-1.5 text-xs outline-none"
            >
              <option value="">— Chọn checkpoint —</option>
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
  );
}
