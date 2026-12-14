import api from "@/config/axios";
import type { RaceKit } from "@/dto/race-kit.dto";

function path(eventId: string) {
  return `api/v1/event/organizer/${encodeURIComponent(eventId)}/apparel`;
}

export function getRaceKit(eventId: string) {
  return api.get<RaceKit, RaceKit>(path(eventId));
}

export function getPublicRaceKit(eventId: string, signal: AbortSignal) {
  return api.get<RaceKit, RaceKit>(
    `api/v1/event/${encodeURIComponent(eventId)}/apparel`,
    { signal }
  );
}

export function saveRaceKit(eventId: string, data: RaceKit) {
  return api.put<RaceKit, RaceKit>(path(eventId), data);
}
