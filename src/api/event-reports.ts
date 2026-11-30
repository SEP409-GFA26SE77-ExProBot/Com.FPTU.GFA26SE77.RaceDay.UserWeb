/** Báo cáo vi phạm về giải — chỉ Manager RaceDay xem (BTC không thấy). BE `POST/GET /api/v1/event/{id}/reports`. */
import api from "@/config/axios";

export const EVENT_REPORT_CATEGORIES = [
  { id: "safety", label: "An toàn, y tế không bảo đảm" },
  { id: "fraud", label: "Lừa đảo, thu tiền sai" },
  { id: "misinformation", label: "Thông tin giải sai sự thật" },
  { id: "organization", label: "Tổ chức không đúng cam kết" },
  { id: "other", label: "Khác" },
] as const;

export type EventReportCategory = (typeof EVENT_REPORT_CATEGORIES)[number]["id"];

export type MyEventReport = {
  id: string;
  eventId: string;
  eventName: string;
  category: EventReportCategory | string;
  title: string;
  content: string;
  evidenceLinks: string[];
  /** open | resolved | dismissed */
  status: string;
  managerNote: string | null;
  createdAtUtc: string;
  handledAtUtc: string | null;
};

export type MyEventReports = {
  canReport: boolean;
  cannotReportReason: string | null;
  items: MyEventReport[];
};

export async function getMyEventReports(eventId: string): Promise<MyEventReports> {
  return (await api.get(`api/v1/event/${encodeURIComponent(eventId)}/reports/mine`)) as MyEventReports;
}

export async function createEventReport(
  eventId: string,
  body: { category: EventReportCategory; title: string; content: string; evidenceLinks?: string[] },
): Promise<MyEventReport> {
  return (await api.post(`api/v1/event/${encodeURIComponent(eventId)}/reports`, {
    category: body.category,
    title: body.title.trim(),
    content: body.content.trim(),
    evidenceLinks: (body.evidenceLinks ?? []).map((l) => l.trim()).filter(Boolean),
  })) as MyEventReport;
}
