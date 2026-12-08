import CreateComplaintForm from "@/components/complaints/CreateComplaintForm";

export default async function CreateDisputePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{
    distanceId?: string;
    category?: string;
    prizeTitle?: string;
    amount?: string;
  }>;
}) {
  const [{ id }, { distanceId, category, prizeTitle, amount }] =
    await Promise.all([params, searchParams]);
  return (
    <CreateComplaintForm
      eventId={id}
      distanceId={distanceId}
      initialCategory={category}
      initialPrizeTitle={prizeTitle}
      initialExpectedAmount={amount}
    />
  );
}
