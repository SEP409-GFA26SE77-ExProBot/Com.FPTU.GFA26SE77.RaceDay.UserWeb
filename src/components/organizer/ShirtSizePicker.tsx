"use client";

import { useState } from "react";
import { Check, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  addShirtSize,
  PRESET_SHIRT_SIZES,
  SHIRT_SIZE_MAX_LENGTH,
  sortShirtSizes,
} from "@/lib/shirt-size-options";

const chip =
  "inline-flex min-h-11 min-w-14 items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-600 disabled:opacity-60";
const on = "border-orange-600 bg-orange-50 text-orange-800";

/** BTC chọn các size áo VĐV thấy khi đăng ký, và tự nhập thêm size chưa có sẵn. */
export default function ShirtSizePicker({ value, onChange }: { value: string[]; onChange: (sizes: string[]) => void }) {
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const custom = value.filter((size) => !PRESET_SHIRT_SIZES.includes(size));

  function change(sizes: string[]) {
    setError("");
    onChange(sizes);
  }

  function add() {
    const result = addShirtSize(value, draft);
    if (result.error) return setError(result.error);
    change(result.sizes);
    setDraft("");
  }

  return (
    <div role="group" aria-labelledby="shirt-sizes-title" className="min-w-0 space-y-3 border-t pt-4">
      <div className="space-y-1">
        <h3 id="shirt-sizes-title" className="text-sm font-medium">Size áo cho VĐV chọn</h3>
        <p className="text-xs text-muted-foreground">Chỉ các size được chọn mới hiện trong form đăng ký.</p>
      </div>
      <div className="flex flex-wrap gap-2">
        {PRESET_SHIRT_SIZES.map((size) => {
          const selected = value.includes(size);
          return (
            <button key={size} type="button" aria-pressed={selected}
              className={`${chip} ${selected ? on : "bg-card text-muted-foreground hover:border-orange-500"}`}
              onClick={() => change(selected ? value.filter((x) => x !== size) : sortShirtSizes([...value, size]))}>
              {selected && <Check className="size-4" aria-hidden />} {size}
            </button>
          );
        })}
        {custom.map((size) => (
          <button key={size} type="button" className={`${chip} ${on} max-w-full`} aria-label={`Xóa size ${size}`}
            onClick={() => change(value.filter((x) => x !== size))}>
            <span className="truncate">{size}</span> <X className="size-4 shrink-0" aria-hidden />
          </button>
        ))}
      </div>
      <div className="flex max-w-sm gap-2">
        <Input className="h-11" aria-label="Tên size mới" placeholder="Ví dụ XM, XXXL"
          maxLength={SHIRT_SIZE_MAX_LENGTH} value={draft} aria-invalid={error ? true : undefined}
          aria-describedby={error ? "shirt-size-error" : undefined}
          onChange={(e) => { setDraft(e.target.value); setError(""); }}
          onKeyDown={(e) => {
            // Enter thêm size, không gửi cả form; bỏ qua Enter của bộ gõ tiếng Việt.
            if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
            e.preventDefault();
            add();
          }} />
        <Button type="button" variant="outline" className="h-11 shrink-0" onClick={add}>
          <Plus aria-hidden /> Thêm size
        </Button>
      </div>
      {error && <p id="shirt-size-error" role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
