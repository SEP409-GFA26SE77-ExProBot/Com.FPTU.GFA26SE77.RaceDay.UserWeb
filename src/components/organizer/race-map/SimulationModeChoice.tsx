"use client";

import { useId } from "react";
import type { OrganizerSimulationMode } from "@/api/simulation";

const choices: { mode: OrganizerSimulationMode; label: string; description: string }[] = [
  {
    mode: "CheckInAtCreation",
    label: "Theo check-in thực tế",
    description: "Chốt check-in khi tạo lượt. VĐV chưa check-in được đánh dấu DNS trong lượt giả lập.",
  },
  {
    mode: "Standard",
    label: "Toàn bộ VĐV · không cần check-in",
    description: "Cho toàn bộ VĐV đủ điều kiện của cự ly tham gia giả lập, kể cả chưa check-in.",
  },
];

export function simulationModeLabel(mode?: string) {
  return choices.find((choice) => choice.mode === mode)?.label
    ?? (mode === "CheckInOnly" ? "Theo check-in lúc bắt đầu" : "Theo check-in thực tế");
}

export default function SimulationModeChoice({ value, onChange, disabled = false }: {
  value: OrganizerSimulationMode;
  onChange: (mode: OrganizerSimulationMode) => void;
  disabled?: boolean;
}) {
  const name = useId();
  return (
    <fieldset disabled={disabled} className="space-y-2">
      <legend className="mb-2 text-sm font-semibold">Chế độ tạo lượt</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map((choice) => (
          <label key={choice.mode} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border p-3 ${value === choice.mode ? "border-primary bg-primary/5" : "border-border bg-card"} ${disabled ? "cursor-not-allowed opacity-60" : "hover:bg-muted/50"}`}>
            <input type="radio" name={name} value={choice.mode} checked={value === choice.mode}
              onChange={() => onChange(choice.mode)} aria-describedby={`${name}-${choice.mode}`}
              className="mt-1 size-4 shrink-0 accent-primary" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{choice.label}</span>
              <span id={`${name}-${choice.mode}`} className="mt-1 block text-sm text-muted-foreground">{choice.description}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
