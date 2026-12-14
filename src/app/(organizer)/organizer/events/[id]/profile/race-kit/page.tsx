"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AlertCircle, Check, ImagePlus, Plus, Save, Shirt, Trash2 } from "lucide-react";
import { getRaceKit, saveRaceKit } from "@/api/race-kit";
import { uploadOrganizerFile } from "@/api/organizer";
import EventProfileSectionHeader from "@/components/organizer/EventProfileSectionHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PageLoading from "@/components/ui/PageLoading";
import { Textarea } from "@/components/ui/textarea";
import type { RaceKit, Design, ShirtSize } from "@/dto/race-kit.dto";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";
import { unisexRange, unisexSizes } from "@/lib/shirt-sizes";
import { toastSuccess } from "@/lib/toast";

const card = "min-w-0 space-y-4 rounded-2xl border bg-card p-4 shadow-sm sm:p-6";
const label = "grid min-w-0 gap-2 text-sm font-medium";
const measurements = [
  ["chestWidth", "Ngang ngực"],
  ["shirtLength", "Dài áo"],
  ["sleeveLength", "Dài tay"],
] as const;

export default function RaceKitPage() {
  const { id } = useParams<{ id: string }>();
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="space-y-5">
      <EventProfileSectionHeader eventId={id} title="Áo và BIB"
        description="Cập nhật mẫu áo, bảng kích thước và mẫu BIB cho VĐV." />
      <LoadRaceKit key={id + attempt} id={id} retry={() => setAttempt(attempt + 1)} />
    </div>
  );
}

function LoadRaceKit({ id, retry }: { id: string; retry: () => void }) {
  const [data, setData] = useState<RaceKit>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    getRaceKit(id).then((result) => {
      if (active) setData(result);
    }).catch((err) => {
      if (active) setError(getApiErrorMessage(err, "Không thể tải cấu hình áo và BIB."));
    });
    return () => { active = false; };
  }, [id]);

  if (error) return (
    <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-700">
      <p className="flex min-w-0 items-start gap-2">
        <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden /> {error}
      </p>
      <Button type="button" variant="outline" className="h-11" onClick={retry}>Thử lại</Button>
    </div>
  );
  if (!data) return <PageLoading title="Đang tải mẫu áo và BIB…" icon={Shirt} />;
  return <Editor id={id} initial={data} />;
}

function Editor({ id, initial }: { id: string; initial: RaceKit }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [images, setImages] = useState({
    front: initial.shirt?.imageUrl ?? null,
    back: initial.shirt?.backImageUrl ?? null,
    bib: initial.bib?.imageUrl ?? null,
  });
  const [saved, setSaved] = useState(initial);
  const [rows, setRows] = useState<{ key: number; size: string; value?: ShirtSize }[]>(() =>
    (initial.shirt?.availableSizes ?? []).map((value, key) => ({ key, size: value.size, value })));
  const [useRanges, setUseRanges] = useState(() =>
    rows.every(({ size, value }) => measurements.every(([field]) => {
      const { min, max } = unisexRange(size, field);
      return value && value[field] >= min && value[field] <= max;
    })));
  const nextKey = useRef(rows.length);

  function addSize(value?: ShirtSize) {
    setRows([...rows, { key: nextKey.current++, size: value?.size ?? "", value }]);
  }

  async function upload(slot: keyof typeof images, file: File) {
    setBusy("Đang tải ảnh…");
    setError("");
    try {
      const result = await uploadOrganizerFile(file, slot === "bib" ? "bib" : "shirt");
      setImages((old) => ({ ...old, [slot]: result.fileUrl }));
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể tải ảnh. Vui lòng thử lại."));
    } finally {
      setBusy("");
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    const read = (field: string) => String(form.get(field) ?? "").trim();
    const availableSizes = rows.map(({ key }) => ({
      size: read("size" + key),
      chestWidth: Number(read("chestWidth" + key)),
      shirtLength: Number(read("shirtLength" + key)),
      sleeveLength: Number(read("sleeveLength" + key)),
    }));
    const names = availableSizes.map((row) => row.size.toUpperCase());
    if (new Set(names).size !== names.length) {
      return setError("Tên size áo không được trùng nhau.");
    }

    const shirt = {
      name: read("shirtName"), description: read("shirtDescription") || null,
      imageUrl: images.front, backImageUrl: images.back, availableSizes,
    };
    const bib = {
      name: read("bibName"), description: read("bibDescription") || null,
      imageUrl: images.bib,
    };
    if (!shirt.name && (shirt.description || images.front || images.back || rows.length)) {
      return setError("Vui lòng nhập tên mẫu áo.");
    }
    if (!bib.name && (bib.description || images.bib)) {
      return setError("Vui lòng nhập tên mẫu BIB.");
    }
    if (!shirt.name && !bib.name && !saved.shirt && !saved.bib) {
      return setError("Hãy nhập tên mẫu áo hoặc mẫu BIB để bắt đầu.");
    }
    if (((saved.shirt && !shirt.name) || (saved.bib && !bib.name)) &&
        !window.confirm("Mẫu đã để trống sẽ bị xóa khỏi giải. Bạn muốn tiếp tục?")) return;

    setError("");
    setBusy("Đang lưu…");
    try {
      setSaved(await saveRaceKit(id, { shirt: shirt.name ? shirt : null, bib: bib.name ? bib : null }));
      toastSuccess("Đã lưu cấu hình áo và BIB.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể lưu. Vui lòng thử lại."));
    } finally {
      setBusy("");
    }
  }

  function photo(slot: keyof typeof images, title: string) {
    const url = images[slot];
    return (
      <div className="min-w-0 space-y-1">
        <label className={label}>
          {title}
          <span className="flex cursor-pointer flex-col items-center gap-2 overflow-hidden rounded-xl border border-dashed bg-muted/40 p-3 text-orange-700 transition-colors hover:border-orange-500 hover:bg-orange-50/60 focus-within:ring-2 focus-within:ring-orange-500">
            <span className="relative grid h-32 w-full place-items-center sm:h-36">
              {url
                ? <Image unoptimized fill sizes="300px" className="object-contain" src={mediaDisplayUrl(url)} alt={title} />
                : <ImagePlus className="size-7" aria-hidden />}
            </span>
            <span className="text-center">{url ? "Đổi ảnh" : "Chọn ảnh"}</span>
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(slot, file);
            }} />
          </span>
        </label>
        {url && <Button type="button" variant="ghost" className="h-11 px-2 text-destructive hover:text-destructive"
          aria-label={"Gỡ ảnh " + title} onClick={() => setImages({ ...images, [slot]: null })}>
          <Trash2 aria-hidden /> Gỡ ảnh
        </Button>}
      </div>
    );
  }

  function details(kind: "shirt" | "bib", design: Design | null) {
    return (
      <div className="space-y-4">
        <label className={label}>Tên mẫu {kind === "shirt" ? "áo" : "BIB"}
          <Input className="h-11" name={kind + "Name"} maxLength={200} defaultValue={design?.name} />
        </label>
        <label className={label}>Mô tả (không bắt buộc)
          <Textarea name={kind + "Description"} maxLength={1000} defaultValue={design?.description ?? ""} />
        </label>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={!!busy} className="min-w-0 space-y-5">
        <section className={card}>
          <h2 className="text-lg font-bold">Mẫu áo</h2>
          <div className="grid gap-5 xl:grid-cols-[2fr_3fr]">
            {details("shirt", initial.shirt)}
            <div className="grid grid-cols-2 items-start gap-3 sm:gap-4">
              {photo("front", "Mặt trước")}
              {photo("back", "Mặt sau")}
            </div>
          </div>
        </section>
        <section className={card}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">Bảng size áo</h2>
              <p className="text-sm text-muted-foreground">Số đo từ 1 đến 200 cm · {rows.length}/20 size</p>
            </div>
            <Button type="button" variant="outline" className="h-11" disabled={rows.length >= 20}
              onClick={() => addSize()}>
              <Plus /> Size tùy chỉnh
            </Button>
          </div>
          <div className="rounded-xl bg-muted/50 p-4">
            <p className="text-sm font-semibold">Thêm nhanh size áo unisex</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Chọn size để điền sẵn số đo giữa mỗi khoảng. Bạn có thể chỉnh lại trước khi lưu.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {unisexSizes.map((preset) => {
                const added = rows.some((row) => row.size.trim().toUpperCase() === preset.size);
                return (
                  <Button key={preset.size} type="button" variant="outline"
                    className={"h-11 min-w-14 " + (added
                      ? "border-orange-300 bg-orange-50 text-orange-800 disabled:opacity-100"
                      : "")}
                    disabled={added || rows.length >= 20}
                    aria-label={added ? `Đã thêm size ${preset.size}` : `Thêm size ${preset.size}`}
                    onClick={() => addSize(preset)}>
                    {added ? <Check aria-hidden /> : <Plus aria-hidden />} {preset.size}
                  </Button>
                );
              })}
            </div>
            <label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 shrink-0 accent-orange-700" checked={useRanges}
                onChange={(e) => setUseRanges(e.target.checked)} />
              Giới hạn số đo theo bảng unisex (S–XXL)
            </label>
          </div>
          {rows.length === 0 && (
            <p className="rounded-xl border border-dashed p-4 text-center text-sm text-muted-foreground">
              Chưa có size nào. Chọn size unisex ở trên hoặc thêm size tùy chỉnh.
            </p>
          )}
          {rows.length > 0 && <ol className="space-y-3">
          {rows.map(({ key, size, value }, index) => (
            <li key={key} className="rounded-xl border bg-background p-3 sm:p-4">
              <div className="mb-2 flex items-center justify-between gap-2">
                <p className="min-w-0 truncate text-sm font-semibold">
                  {size.trim() ? `Size ${size.trim()}` : `Size #${index + 1}`}
                </p>
                <Button type="button" variant="ghost" className="size-11 shrink-0 text-destructive hover:text-destructive"
                  aria-label={`Xóa size ở dòng ${index + 1}`}
                  onClick={() => setRows(rows.filter((row) => row.key !== key))}>
                  <Trash2 />
                </Button>
              </div>
              <div className="grid grid-cols-2 items-start gap-3 sm:grid-cols-4">
              <label className={label}>Tên size
                <Input className="h-11" required pattern=".*\S.*" maxLength={20}
                  name={"size" + key} value={size} placeholder="XS"
                  onChange={(e) => setRows(rows.map((row) =>
                    row.key === key ? { ...row, size: e.target.value } : row))} />
              </label>
              {measurements.map(([field, title]) => {
                const { min, max } = unisexRange(useRanges ? size : "", field);
                const hint = `range-${field}-${key}`;
                return (
                  <label key={field} className={label}>{title} (cm)
                    <Input inputMode="decimal" className="peer h-11 out-of-range:border-destructive" type="number"
                      required min={min} max={max} step="any" aria-describedby={hint}
                      name={field + key} defaultValue={value?.[field]} />
                    <span id={hint} className="text-xs text-muted-foreground peer-out-of-range:text-destructive">
                      {min}–{max} cm
                    </span>
                  </label>
                );
              })}
              </div>
            </li>
          ))}
          </ol>}
        </section>
        <section className={card}>
          <h2 className="text-lg font-bold">Mẫu BIB</h2>
          <div className="grid items-start gap-5 md:grid-cols-2">
            {details("bib", initial.bib)}
            {photo("bib", "Ảnh BIB")}
          </div>
        </section>
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">Nhập tên cho mỗi mẫu muốn lưu. Để trống toàn bộ phần nếu không sử dụng.</p>
        <Button type="submit" disabled={!!busy} className="h-11 w-full bg-orange-700 text-white hover:bg-orange-800 sm:w-auto">
          <Save /> {busy || "Lưu cấu hình"}
        </Button>
      </div>
    </form>
  );
}
