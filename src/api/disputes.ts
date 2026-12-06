import api from "@/config/axios";
import type { RecentJoinedEventDto, RunnerPageDto } from "@/dto/dispute.dto";

const EVENT_API = "api/v1/event";

export async function getRecentJoinedEvents(
  page = 1,
  pageSize = 20,
): Promise<RunnerPageDto<RecentJoinedEventDto>> {
  return (await api.get(`${EVENT_API}/joined/recent`, {
    params: { page, pageSize },
  })) as RunnerPageDto<RecentJoinedEventDto>;
}
