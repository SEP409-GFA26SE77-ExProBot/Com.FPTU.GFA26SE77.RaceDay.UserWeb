"use client";

import { useEffect, useState } from "react";
import { Clock, Loader2, MapPin, Package, RotateCcw, Save } from "lucide-react";
import { getKitPickup, updateKitPickup, type KitPickupInfo } from "@/api/kit-pickup";
import { getApiErrorMessage } from "@/lib/error";
import { toastError, toastSuccess } from "@/lib/toast";

const LOCATION_MAX = 300;

function formatLocal(value: string | null) {
  if (!value) return "—";
  const [date, time] = value.split("T");
  const [y, m, d] = (date ?? "").split("-");
  return `${time ?? ""} ${d}/${m}/${y}`.trim();
}

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm disabled:opacity-60 focus:border-orange-500/50 focus:outline-none focus:ring-2 focus:ring-orange-500/20";

type WindowInput = { opensAt: string; closesAt: string };

function windowError({ opensAt, closesAt }: WindowInput, whenBlank: string) {
  if (Boolean(opensAt) !== Boolean(closesAt)) return `Nhập cả giờ mở và giờ đóng, hoặc ${whenBlank}.`;
  return opensAt && opensAt >= closesAt ? "Giờ đóng phải sau giờ mở." : null;
}

/**
 * BTC đặt giờ mở / đóng và địa điểm nhận race kit: khung chung của giải và khung riêng từng cự ly.
 * Cự ly không có khung riêng thì theo khung chung; khung chung cũng bỏ trống thì mặc định: 3 giờ trước giờ xuất phát
 * của cự ly → giờ xuất phát. Check-in và phát kit chỉ được thực hiện trong khung giờ này, áp dụng cho mọi vai trò.
 */
export default function KitPickupSettings({ eventId, editable }: { eventId: string; editable: boolean }) {
  const [info, setInfo] = useState<KitPickupInfo | null>(null);
  const [opensAt, setOpensAt] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [location, setLocation] = useState("");
  const [own, setOwn] = useState<Record<string, WindowInput>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = (next: KitPickupInfo) => {
    setInfo(next);
    setOpensAt(next.configuredOpensAt ?? "");
    setClosesAt(next.configuredClosesAt ?? "");
    setLocation(next.location ?? "");
    setOwn(
      Object.fromEntries(
        (next.distances ?? []).map((d) => [
          d.distanceId,
          { opensAt: d.configuredOpensAt ?? "", closesAt: d.configuredClosesAt ?? "" },
        ]),
      ),
    );
  };

  const distances = info?.distances ?? [];

  useEffect(() => {
    let cancelled = false;
    getKitPickup(eventId)
      .then((next) => {
        if (!cancelled) apply(next);
      })
      .catch((e) => {
        if (!cancelled) setError(getApiErrorMessage(e, "Không tải được giờ nhận kit."));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const save = async (useDefault = false) => {
    if (!useDefault) {
      const problem = windowError({ opensAt, closesAt }, "bấm «Dùng mặc định»");
      if (problem) {
        setError(problem);
        return;
      }
      for (const d of distances) {
        const ownProblem = windowError(own[d.distanceId], "bỏ trống cả hai để theo khung chung");
        if (ownProblem) {
          setError(`Cự ly «${d.name}»: ${ownProblem}`);
          return;
        }
      }
    }
    setSaving(true);
    setError(null);
    try {
      const next = await updateKitPickup(eventId, {
        opensAt: useDefault ? null : opensAt || null,
        closesAt: useDefault ? null : closesAt || null,
        location: location.trim() || null,
        distances: distances.map((d) => ({
          distanceId: d.distanceId,
          opensAt: useDefault ? null : own[d.distanceId].opensAt || null,
          closesAt: useDefault ? null : own[d.distanceId].closesAt || null,
        })),
      });
      apply(next);
      toastSuccess("Đã lưu giờ nhận kit.");
    } catch (e) {
      const message = getApiErrorMessage(e, "Không lưu được giờ nhận kit.");
      setError(message);
      toastError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section aria-labelledby="kit-pickup-title" className="rounded-2xl border border-border bg-card p-5 shadow-sm">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-orange-600">
          <Package className="h-5 w-5" aria-hidden />
        </span>
        <div>
          <h2 id="kit-pickup-title" className="text-base font-bold text-foreground">
            Nhận race kit
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Khung giờ check-in và phát BIB/kit. Bỏ trống để dùng mặc định: mở 3 giờ trước giờ xuất phát của từng cự ly, đóng lúc
            xuất phát. Ngoài khung giờ, không thể check-in hoặc phát kit, kể cả ban tổ chức và Admin.
          </p>
        </div>
      </div>

      {loading ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Đang tải…
        </p>
      ) : (
        <>
          {info ? (
            <p className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-muted/60 px-3 py-2 text-sm">
              <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
              <span className="text-muted-foreground">Khung chung:</span>
              {info.opensAtLocal ? (
                <strong className="text-foreground">
                  {formatLocal(info.opensAtLocal)} → {formatLocal(info.closesAtLocal)}
                </strong>
              ) : (
                <strong className="text-foreground">Chưa có giờ xuất phát — chưa giới hạn giờ nhận kit</strong>
              )}
              {info.isDefault && info.opensAtLocal ? (
                <span className="text-xs text-muted-foreground">(mặc định, tính theo cự ly xuất phát sớm nhất)</span>
              ) : null}
            </p>
          ) : null}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-foreground">Mở nhận kit</span>
              <input
                type="datetime-local"
                value={opensAt}
                onChange={(e) => setOpensAt(e.target.value)}
                disabled={!editable || saving}
                className={inputClass}
              />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block font-semibold text-foreground">Đóng nhận kit</span>
              <input
                type="datetime-local"
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
                disabled={!editable || saving}
                className={inputClass}
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="mb-1 flex items-center gap-1 font-semibold text-foreground">
                <MapPin className="h-3.5 w-3.5" aria-hidden /> Địa điểm nhận kit
              </span>
              <input
                value={location}
                onChange={(e) => setLocation(e.target.value.slice(0, LOCATION_MAX))}
                disabled={!editable || saving}
                placeholder="VD: Nhà văn hoá Thanh Niên, 4 Phạm Ngọc Thạch, Q.1"
                className={inputClass}
              />
            </label>
          </div>
          {distances.length > 0 ? (
            <div className="mt-5 border-t border-border/60 pt-4">
              <h3 className="text-sm font-bold text-foreground">Khung giờ riêng từng cự ly</h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Bỏ trống cả hai ô thì cự ly theo khung chung ở trên. Khung chung cũng bỏ trống thì mở 3 giờ trước giờ xuất phát
                của cự ly đó và đóng lúc xuất phát.
              </p>
              <ul className="mt-3 space-y-3">
                {distances.map((d) => {
                  const value = own[d.distanceId];
                  const set = (patch: Partial<WindowInput>) =>
                    setOwn((prev) => ({ ...prev, [d.distanceId]: { ...prev[d.distanceId], ...patch } }));
                  return (
                    <li key={d.distanceId} className="rounded-xl border border-border/70 p-3">
                      <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                        <strong className="text-foreground">{d.name}</strong>
                        <span className="text-xs text-muted-foreground">
                          {d.opensAtLocal
                            ? `Đang áp dụng: ${formatLocal(d.opensAtLocal)} → ${formatLocal(d.closesAtLocal)}`
                            : "Chưa có giờ xuất phát, chưa giới hạn giờ check-in"}
                          {d.startedAtUtc ? " · đã xuất phát, không nhận check-in nữa" : ""}
                        </span>
                      </p>
                      <div className="mt-2 grid gap-3 sm:grid-cols-2">
                        <label className="block text-xs">
                          <span className="mb-1 block font-semibold text-muted-foreground">Mở check-in</span>
                          <input
                            type="datetime-local"
                            value={value.opensAt}
                            onChange={(e) => set({ opensAt: e.target.value })}
                            disabled={!editable || saving}
                            className={inputClass}
                          />
                        </label>
                        <label className="block text-xs">
                          <span className="mb-1 block font-semibold text-muted-foreground">Đóng check-in</span>
                          <input
                            type="datetime-local"
                            value={value.closesAt}
                            onChange={(e) => set({ closesAt: e.target.value })}
                            disabled={!editable || saving}
                            className={inputClass}
                          />
                        </label>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">Giờ Việt Nam (GMT+7).</p>

          {error ? (
            <p role="alert" className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </p>
          ) : null}

          {editable ? (
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => void save(true)}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border px-4 py-2 text-sm font-semibold hover:bg-muted disabled:opacity-60"
              >
                <RotateCcw className="h-4 w-4" aria-hidden /> Dùng mặc định
              </button>
              <button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-600 disabled:opacity-60"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
                Lưu giờ nhận kit
              </button>
            </div>
          ) : (
            <p className="mt-3 text-xs text-muted-foreground">Giải đã kết thúc, bị huỷ hoặc bị đình chỉ: không sửa được.</p>
          )}
        </>
      )}
    </section>
  );
}
