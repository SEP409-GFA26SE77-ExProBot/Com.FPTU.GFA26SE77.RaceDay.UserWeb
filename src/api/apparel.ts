import api from "@/config/axios";
import type { Apparel } from "@/dto/apparel.dto";

function path(eventId: string) {
  return `api/v1/event/organizer/${encodeURIComponent(eventId)}/apparel`;
}

export function getApparel(eventId: string) {
  return api.get<Apparel, Apparel>(path(eventId));
}

export function getPublicApparel(eventId: string, signal: AbortSignal) {
  return api.get<Apparel, Apparel>(
    `api/v1/event/${encodeURIComponent(eventId)}/apparel`,
    { signal }
  );
}

export function saveApparel(eventId: string, data: Apparel) {
  return api.put<Apparel, Apparel>(path(eventId), data);
}
