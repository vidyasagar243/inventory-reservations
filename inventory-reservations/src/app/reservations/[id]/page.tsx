import { ReservationView } from "@/components/reservation-view";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function ReservationPage({ params }: PageProps) {
  const { id } = await params;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">Checkout / Reservation</h1>
      <ReservationView reservationId={id} />
    </main>
  );
}
