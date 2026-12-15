"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Check, ChevronDown, Search } from "lucide-react";
import type { StaffStationDto } from "@/dto/event-staff.dto";
import {
  PHOTOGRAPHER_MAX_STATIONS,
  softWarnFarStations,
} from "@/dto/event-staff.dto";
import { toastError } from "@/lib/toast";

/**
 * Chọn vị trí / nhiệm vụ cho nhân sự (tách từ OrganizerEventStaff để dùng chung với StaffAssignDialog).
 * Mỗi nhân sự 1 vị trí mỗi giải: dùng chế độ đơn (multi = false) cho mọi vai trò.
 */
export default function StationPicker({
  value,
  stations,
  disabled,
  onChange,
  compact,
  multi,
  max,
  /** inline = panel trong form (modal); popover = dropdown trên card list */
  variant = "popover",
}: {
  /** Single: 1 id; multi (photographer): nhiều id. */
  value: string | string[];
  stations: StaffStationDto[];
  disabled?: boolean;
  onChange: (next: string | string[]) => void;
  compact?: boolean;
  multi?: boolean;
  max?: number;
  variant?: "popover" | "inline";
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [menuPos, setMenuPos] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
    openUp: boolean;
  } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const selectedIds = Array.isArray(value)
    ? value
    : value
      ? [value]
      : [];
  const limit = max ?? (multi ? PHOTOGRAPHER_MAX_STATIONS : 1);
  const inline = variant === "inline";

  const updateMenuPos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const gap = 6;
    const preferred = multi ? 280 : 240;
    const spaceBelow = window.innerHeight - r.bottom - gap - 12;
    const spaceAbove = r.top - gap - 12;
    const openUp = spaceBelow < 200 && spaceAbove > spaceBelow;
    const maxHeight = Math.max(
      160,
      Math.min(preferred, openUp ? spaceAbove : spaceBelow)
    );
    const width = Math.min(Math.max(r.width, 240), window.innerWidth - 16);
    const left = Math.min(r.left, Math.max(8, window.innerWidth - width - 8));
    setMenuPos({
      top: openUp ? r.top - gap : r.bottom + gap,
      left,
      width,
      maxHeight,
      openUp,
    });
  }, [multi]);

  useLayoutEffect(() => {
    if (inline || !open) {
      setMenuPos(null);
      return;
    }
    updateMenuPos();
    const onWin = () => updateMenuPos();
    window.addEventListener("resize", onWin);
    window.addEventListener("scroll", onWin, true);
    return () => {
      window.removeEventListener("resize", onWin);
      window.removeEventListener("scroll", onWin, true);
    };
  }, [open, updateMenuPos, inline]);

  useEffect(() => {
    if (inline || !open) return;
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (triggerRef.current?.contains(t) || menuRef.current?.contains(t)) {
        return;
      }
      setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open, inline]);

  const mapStations = stations.filter((s) => s.source === "map");
  const dutyStations = stations.filter((s) => s.source !== "map");

  const summary =
    selectedIds.length === 0
      ? "— Chưa gán —"
      : selectedIds.length === 1
        ? stations.find((s) => s.id === selectedIds[0])?.label ||
          selectedIds[0]
        : `${selectedIds.length} điểm đã chọn`;

  const farWarn = multi
    ? softWarnFarStations(selectedIds, stations)
    : null;

  const needle = q.trim().toLowerCase();
  const filterList = (list: StaffStationDto[]) =>
    needle
      ? list.filter(
          (s) =>
            s.label.toLowerCase().includes(needle) ||
            (s.distanceName || "").toLowerCase().includes(needle)
        )
      : list;
  const filteredMap = filterList(mapStations);
  const filteredDuty = filterList(dutyStations);

  const toggle = (id: string) => {
    if (!multi) {
      onChange(id);
      if (!inline) {
        setOpen(false);
        setQ("");
      }
      return;
    }
    if (!id) {
      onChange([]);
      return;
    }
    const has = selectedIds.includes(id);
    if (has) {
      onChange(selectedIds.filter((x) => x !== id));
      return;
    }
    if (selectedIds.length >= limit) {
      toastError(`Tối đa ${limit} điểm cho photographer.`);
      return;
    }
    onChange([...selectedIds, id]);
  };

  const row = (s: StaffStationDto) => {
    const checked = selectedIds.includes(s.id);
    const pointLabel = s.label.includes("—")
      ? s.label.split("—").slice(1).join("—").trim()
      : s.label;
    return (
      <button
        key={s.id}
        type="button"
        aria-pressed={checked}
        disabled={disabled}
        onClick={() => toggle(s.id)}
        className={`flex w-full items-start justify-between gap-2 px-3 py-2.5 text-left disabled:opacity-50 ${
          checked
            ? "bg-orange-500/10 text-orange-950"
            : "hover:bg-muted"
        } ${inline ? "text-sm" : "text-xs"}`}
      >
        <span className="min-w-0 space-y-0.5">
          {s.distanceName ? (
            <span
              className={`block truncate font-bold tracking-tight text-orange-700 ${
                inline ? "text-sm" : "text-xs"
              }`}
            >
              {s.distanceName}
            </span>
          ) : null}
          <span
            className={`block truncate ${
              s.distanceName
                ? "text-muted-foreground"
                : checked
                  ? "font-semibold"
                  : ""
            } ${inline ? "text-xs" : "text-[11px]"}`}
          >
            {s.distanceName ? pointLabel || s.label : s.label}
          </span>
        </span>
        {checked ? (
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
        ) : (
          <span className="mt-0.5 h-4 w-4 shrink-0 rounded-full border border-border" />
        )}
      </button>
    );
  };

  const warnBanner = farWarn ? (
    <div
      className={`flex items-start gap-2 rounded-xl border border-amber-400/60 bg-amber-50 px-3 py-2.5 text-amber-950 ${
        inline ? "text-sm" : "text-xs"
      }`}
      role="status"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
      <div className="min-w-0">
        <p className="font-bold">Cảnh báo phân bổ</p>
        <p className={`${inline ? "text-xs" : "text-[11px]"} leading-snug`}>
          {farWarn}
        </p>
      </div>
    </div>
  ) : null;

  const listBody = (
    <>
      <div className="flex shrink-0 items-center gap-2 border-b border-border px-3 py-2">
        <Search className="h-3.5 w-3.5 text-muted-foreground" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          disabled={disabled}
          aria-label="Tìm vị trí hoặc nhiệm vụ"
          placeholder="Tìm vị trí / nhiệm vụ…"
          className="w-full bg-transparent text-xs outline-none disabled:opacity-50"
        />
      </div>
      {multi ? (
        <p className="shrink-0 border-b border-border px-3 py-1.5 text-[10px] text-muted-foreground">
          Đã chọn {selectedIds.length}/{limit}
          {selectedIds.length > 0 ? ` · ${summary}` : ""}
        </p>
      ) : null}
      <div
        className={`min-h-0 overflow-y-auto py-1 ${
          inline ? "max-h-44" : "flex-1"
        }`}
      >
        <button
          type="button"
          disabled={disabled}
          onClick={() => toggle("")}
          className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-muted disabled:opacity-50"
        >
          <span className="text-muted-foreground">— Chưa gán —</span>
          {selectedIds.length === 0 ? (
            <Check className="h-3.5 w-3.5 text-orange-500" />
          ) : null}
        </button>
        {filteredDuty.length > 0 ? (
          <>
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Nhiệm vụ
            </p>
            {filteredDuty.map(row)}
          </>
        ) : null}
        {filteredMap.length > 0 ? (
          <>
            <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
              Checkpoint
            </p>
            {filteredMap.map(row)}
          </>
        ) : null}
        {filteredMap.length === 0 && filteredDuty.length === 0 ? (
          <p className="px-3 py-4 text-center text-xs text-muted-foreground">
            Không có kết quả.
          </p>
        ) : null}
      </div>
    </>
  );

  if (inline) {
    return (
      <div className="space-y-2">
        {warnBanner}
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          {listBody}
        </div>
      </div>
    );
  }

  const menu =
    open && menuPos
      ? createPortal(
          <div
            ref={menuRef}
            style={{
              position: "fixed",
              top: menuPos.openUp ? undefined : menuPos.top,
              bottom: menuPos.openUp
                ? window.innerHeight - menuPos.top
                : undefined,
              left: menuPos.left,
              width: menuPos.width,
              maxHeight: menuPos.maxHeight,
              zIndex: 200,
            }}
            className="flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl"
          >
            {listBody}
            {multi ? (
              <div className="shrink-0 border-t border-border px-3 py-2">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setQ("");
                  }}
                  className="w-full rounded-lg bg-orange-500/15 py-1.5 text-[11px] font-bold text-orange-700"
                >
                  Xong ({selectedIds.length}/{limit})
                </button>
              </div>
            ) : null}
          </div>,
          document.body
        )
      : null;

  return (
    <div className="relative space-y-1.5">
      {warnBanner}
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={`flex w-full items-center justify-between gap-2 rounded-xl border border-border bg-background px-3 text-left hover:border-orange-300 disabled:opacity-50 ${
          compact ? "py-1.5 text-xs" : "py-2 text-sm"
        }`}
      >
        <span
          className={`truncate ${selectedIds.length ? "text-foreground" : "text-muted-foreground"}`}
        >
          {summary}
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-muted-foreground transition ${open ? "rotate-180" : ""}`}
        />
      </button>
      {menu}
    </div>
  );
}

