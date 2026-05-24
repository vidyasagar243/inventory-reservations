import { ProductsView } from "@/components/products-view";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <section className="mb-8">
        <Card className="overflow-hidden">
          <CardContent className="space-y-4 p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-3">
              <Badge variant="default">Concurrency-safe reservations</Badge>
              <Badge variant="neutral">Next.js App Router</Badge>
              <Badge variant="neutral">Prisma + Postgres</Badge>
            </div>
            <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">
              Inventory Reservation Console
            </h1>
            <p className="max-w-3xl text-sm text-zinc-300 md:text-base">
              Reserve inventory per warehouse, then confirm or release reservations before expiry.
              The reservation API is transaction-safe under concurrent requests.
            </p>
            <p className="text-sm text-zinc-400">
              Existing reservation? Open the checkout route at /reservations/&lt;id&gt;.
            </p>
          </CardContent>
        </Card>
      </section>
      <ProductsView />
    </main>
  );
}
