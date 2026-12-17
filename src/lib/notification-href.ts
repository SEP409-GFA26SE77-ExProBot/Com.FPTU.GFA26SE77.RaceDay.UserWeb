export function notificationHref(item: {
  category?: string;
  eventId?: string | null;
  distanceId?: string;
  title: string;
  clickUrl?: string | null;
}) {
  if (item.category !== "results_published" || !item.eventId) return item.clickUrl;

  const path = "/results/" + encodeURIComponent(item.eventId);
  if (item.distanceId) return path + "?distanceId=" + encodeURIComponent(item.distanceId);

  // Stored inbox items only include the distance name in the title.
  const name = item.title.split("·").slice(1).join("·").trim();
  return name ? path + "?distanceName=" + encodeURIComponent(name) : path;
}
