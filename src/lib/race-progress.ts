import type { RegistrationDto } from "@/dto/event.dto";

/** Bước trên thanh tiến trình của thẻ đăng ký: Xác nhận → Check-in → Running → Hoàn thành → Công bố. */
export type RaceProgressStep = {
  key: "confirmed" | "checkin" | "running" | "finished" | "result";
  label: string;
  done: boolean;
  /** UTC khi bước hoàn thành (nếu biết). */
  atUtc: string | null;
};

export type RaceProgress = {
  steps: RaceProgressStep[];
  /** Index bước hiện tại (bước đầu chưa xong), = steps.length khi xong hết. */
  current: number;
  /** DNS / DNF / DQ: thanh dừng lại. */
  stopped: "dns" | "dnf" | "dq" | null;
};

function stepTime(reg: RegistrationDto, ...steps: string[]): string | null {
  const hit = (reg.timeline ?? []).find((t) => steps.includes(t.step));
  return hit?.occurredAtUtc ?? null;
}

/** Chỉ có ý nghĩa cho đăng ký confirmed / finished. */
export function hasRaceProgress(reg: Pick<RegistrationDto, "status">): boolean {
  return reg.status === "confirmed" || reg.status === "finished";
}

export function buildRaceProgress(reg: RegistrationDto): RaceProgress {
  const race = reg.raceStatus ?? "not_started";
  const finished = reg.status === "finished" || race === "finished" || Boolean(reg.finishedAtUtc);
  const running = finished || race === "running" || race === "dnf" || race === "dq" || Boolean(reg.startedAtUtc);
  const checkedIn = running || Boolean(reg.checkedInAtUtc);

  const steps: RaceProgressStep[] = [
    { key: "confirmed", label: "Xác nhận", done: true, atUtc: stepTime(reg, "Confirmed") },
    { key: "checkin", label: "Check-in", done: checkedIn, atUtc: reg.checkedInAtUtc ?? stepTime(reg, "CheckedIn") },
    {
      key: "running",
      label: "Running",
      done: running,
      atUtc: reg.startedAtUtc ?? stepTime(reg, "Running", "StartChip"),
    },
    { key: "finished", label: "Hoàn thành", done: finished, atUtc: reg.finishedAtUtc ?? stepTime(reg, "Finished") },
    { key: "result", label: "Công bố", done: finished && Boolean(reg.resultsPublished), atUtc: null },
  ];
  const current = steps.findIndex((s) => !s.done);
  return {
    steps,
    current: current < 0 ? steps.length : current,
    stopped: race === "dns" || race === "dnf" || race === "dq" ? race : null,
  };
}

/** Nút «Chưa nhận kit»: sau khi staff xác nhận phát kit, ẩn khi đã báo hoặc đã chuyển Running. */
export function canShowKitNotReceived(reg: RegistrationDto): boolean {
  if (typeof reg.canReportKitNotReceived === "boolean") return reg.canReportKitNotReceived;
  return (
    reg.status === "confirmed" &&
    Boolean(reg.kitCollectedAtUtc) &&
    !reg.kitNotReceivedReportedAtUtc &&
    (reg.raceStatus ?? "not_started") === "not_started"
  );
}

/** Tiêu đề cố định của báo cáo tự động «Chưa nhận thưởng» (gửi Manager + BTC). */
export const PRIZE_NOT_RECEIVED_TITLE = "Người chạy chưa nhận thưởng";

/** Nút «Chưa nhận thưởng?»: hiện ở bước Hoàn thành và Công bố (đã về đích, không DNS/DNF/DQ). */
export function canShowPrizeNotReceived(reg: RegistrationDto): boolean {
  if (!hasRaceProgress(reg)) return false;
  const progress = buildRaceProgress(reg);
  if (progress.stopped) return false;
  return progress.steps.find((s) => s.key === "finished")?.done === true;
}
