"use client";

import Image from "next/image";
import { useParams } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { AlertCircle, Hash, ImagePlus, Save, Shirt, Trash2 } from "lucide-react";
import { getEventById } from "@/api/events";
import { getRaceKit, RACE_KIT_IMAGE_TYPES, saveRaceKit, uploadRaceKitImage } from "@/api/race-kit";
import EventProfileSectionHeader from "@/components/organizer/EventProfileSectionHeader";
import ShirtSizePicker from "@/components/organizer/ShirtSizePicker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PageLoading from "@/components/ui/PageLoading";
import { Textarea } from "@/components/ui/textarea";
import type { RaceKit, Design, RaceKitImageKind } from "@/dto/race-kit.dto";
import { getApiErrorMessage } from "@/lib/error";
import { mediaDisplayUrl } from "@/lib/media-url";
import { DEFAULT_SHIRT_SIZES } from "@/lib/shirt-size-options";
import { toastSuccess } from "@/lib/toast";
import { canEditProfile } from "../_shared";

const card = "min-w-0 space-y-4 rounded-2xl border border-border/60 bg-card p-4 shadow-sm sm:p-5";
const heading = "flex items-center gap-2 text-sm font-bold";
const label = "grid min-w-0 gap-1.5 text-sm font-medium";

export default function RaceKitPage() {
  const { id } = useParams<{ id: string }>();
  const [attempt, setAttempt] = useState(0);
  return (
    <div className="space-y-5">
      <EventProfileSectionHeader eventId={id} title="Áo và BIB"
        description="Tải ảnh mẫu áo (gồm cả mặt trước và mặt sau), ảnh bảng size, chọn size áo và mẫu BIB cho VĐV." />
      <LoadRaceKit key={id + attempt} id={id} retry={() => setAttempt(attempt + 1)} />
    </div>
  );
}

function LoadRaceKit({ id, retry }: { id: string; retry: () => void }) {
  const [data, setData] = useState<{ kit: RaceKit; locked: boolean }>();
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    Promise.all([getRaceKit(id), getEventById(id)]).then(([kit, event]) => {
      if (active) setData({ kit, locked: !canEditProfile(event.status) });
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
  return <Editor id={id} initial={data.kit} locked={data.locked} />;
}

function Editor({ id, initial, locked }: { id: string; initial: RaceKit; locked: boolean }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [images, setImages] = useState<Record<RaceKitImageKind, string | null>>({
    shirt: initial.shirt?.imageUrl ?? null,
    "size-chart": initial.shirt?.sizeChartImageUrl ?? null,
    bib: initial.bib?.imageUrl ?? null,
  });
  const [shirtSizes, setShirtSizes] = useState(initial.shirtSizes ?? DEFAULT_SHIRT_SIZES);
  const [saved, setSaved] = useState(initial);

  async function upload(kind: RaceKitImageKind, file: File) {
    setBusy("Đang tải ảnh…");
    setError("");
    try {
      const url = await uploadRaceKitImage(id, kind, file);
      setImages((old) => ({ ...old, [kind]: url }));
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

    const shirt = {
      name: read("shirtName"), description: read("shirtDescription") || null,
      imageUrl: images.shirt, sizeChartImageUrl: images["size-chart"],
    };
    const bib = {
      name: read("bibName"), description: read("bibDescription") || null,
      imageUrl: images.bib,
    };
    if (!shirt.name && (shirt.description || images.shirt || images["size-chart"])) {
      return setError("Vui lòng nhập tên mẫu áo.");
    }
    if (!bib.name && (bib.description || images.bib)) {
      return setError("Vui lòng nhập tên mẫu BIB.");
    }
    if (!shirtSizes.length) return setError("Vui lòng chọn ít nhất một size áo.");
    if (((saved.shirt && !shirt.name) || (saved.bib && !bib.name)) &&
        !window.confirm("Mẫu đã để trống sẽ bị xóa khỏi giải. Bạn muốn tiếp tục?")) return;

    setError("");
    setBusy("Đang lưu…");
    try {
      setSaved(await saveRaceKit(id, { shirt: shirt.name ? shirt : null, bib: bib.name ? bib : null, shirtSizes }));
      toastSuccess("Đã lưu cấu hình áo và BIB.");
    } catch (err) {
      setError(getApiErrorMessage(err, "Không thể lưu. Vui lòng thử lại."));
    } finally {
      setBusy("");
    }
  }

  function photo(kind: RaceKitImageKind, title: string, hint: string) {
    const url = images[kind];
    const hintId = `race-kit-${kind}-hint`;
    return (
      <div className="min-w-0 space-y-1.5">
        <div className="flex min-h-9 items-center justify-between gap-2">
          <span className="text-sm font-medium">{title}</span>
          {url && !locked && <Button type="button" variant="ghost" size="sm" className="h-9 px-2 text-destructive hover:text-destructive"
            aria-label={"Gỡ ảnh " + title} onClick={() => setImages({ ...images, [kind]: null })}>
            <Trash2 aria-hidden /> Gỡ
          </Button>}
        </div>
        <label className="relative grid h-40 cursor-pointer place-items-center overflow-hidden rounded-xl border border-dashed bg-muted/40 text-orange-700 transition-colors hover:border-orange-500 hover:bg-orange-50/60 focus-within:ring-2 focus-within:ring-orange-500">
          {url ? <>
            <Image unoptimized fill sizes="(min-width: 1024px) 320px, 50vw" className="object-contain p-2" src={mediaDisplayUrl(url)} alt={title} />
            {!locked && <span className="absolute inset-x-0 bottom-0 bg-black/60 py-1.5 text-center text-xs font-medium text-white">Đổi ảnh</span>}
          </> : (
            <span className="flex flex-col items-center gap-1.5 px-2 text-center text-xs font-medium">
              <ImagePlus className="size-6" aria-hidden /> {locked ? "Chưa có ảnh" : "Chọn ảnh"}
            </span>
          )}
          <input type="file" aria-label={title} aria-describedby={hintId} accept={RACE_KIT_IMAGE_TYPES.join(",")}
            className="sr-only" onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void upload(kind, file);
            }} />
        </label>
        <p id={hintId} className="text-xs text-muted-foreground">{hint}</p>
      </div>
    );
  }

  function details(kind: "shirt" | "bib", design: Design | null) {
    return (
      <div className="grid gap-3">
        <label className={label}>Tên mẫu {kind === "shirt" ? "áo" : "BIB"}
          <Input className="h-11" name={kind + "Name"} maxLength={200} defaultValue={design?.name} />
        </label>
        <label className={label}>Mô tả (không bắt buộc)
          <Textarea name={kind + "Description"} maxLength={1000} rows={2} className="max-h-40"
            defaultValue={design?.description ?? ""} />
        </label>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {locked && <p className="rounded-xl bg-muted p-3 text-sm text-muted-foreground">
        Chỉ có thể chỉnh sửa khi giải ở trạng thái nháp hoặc bị từ chối.
      </p>}
      <fieldset disabled={!!busy || locked} className="grid min-w-0 items-start gap-4 lg:grid-cols-[3fr_2fr]">
        <section className={card} aria-labelledby="race-kit-shirt">
          <h2 id="race-kit-shirt" className={heading}>
            <Shirt className="size-4 text-orange-500" aria-hidden /> Mẫu áo
          </h2>
          {details("shirt", initial.shirt)}
          <div className="grid gap-3 sm:grid-cols-2">
            {photo("shirt", "Ảnh áo", "Một ảnh gồm cả mặt trước và mặt sau.")}
            {photo("size-chart", "Bảng size", "BTC tự thiết kế, số đo theo cm.")}
          </div>
          <ShirtSizePicker value={shirtSizes} onChange={setShirtSizes} />
        </section>
        <section className={card} aria-labelledby="race-kit-bib">
          <h2 id="race-kit-bib" className={heading}>
            <Hash className="size-4 text-orange-500" aria-hidden /> Mẫu BIB
          </h2>
          {details("bib", initial.bib)}
          {photo("bib", "Ảnh BIB", "Ảnh thiết kế BIB của giải.")}
        </section>
      </fieldset>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {!locked && <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-xs text-muted-foreground">Ảnh JPG, PNG hoặc WEBP, tối đa 10 MB. Để trống tên mẫu nếu không sử dụng mẫu đó.</p>
        <Button type="submit" disabled={!!busy} className="h-11 w-full bg-orange-700 text-white hover:bg-orange-800 sm:w-auto">
          <Save /> {busy || "Lưu cấu hình"}
        </Button>
      </div>}
    </form>
  );
}
