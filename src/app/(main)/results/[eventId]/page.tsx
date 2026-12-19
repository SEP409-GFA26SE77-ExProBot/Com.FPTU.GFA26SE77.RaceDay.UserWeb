import EventLeaderboard from "@/components/results/EventLeaderboard";

export default async function EventResultsPage({ params, searchParams }: {
  params: Promise<{ eventId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { eventId } = await params;
  const { distanceId, distanceName } = await searchParams;
  return (
    <EventLeaderboard
      key={JSON.stringify([eventId, distanceId, distanceName])}
      eventId={eventId}
      initialDistanceId={typeof distanceId === "string" ? distanceId : undefined}
      distanceName={typeof distanceName === "string" ? distanceName : undefined}
    />
  );
}
