"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Countdown } from "@/components/countdown";

type ReservationStatus = "PENDING" | "CONFIRMED" | "RELEASED";

type Reservation = {
  id: string;
  status: ReservationStatus;
  quantity: number;
  expiresAt: string;
  createdAt: string;
  product: {
    name: string;
    sku: string;
  };
  warehouse: {
    name: string;
    code: string;
    city: string;
  };
};

function statusVariant(status: ReservationStatus) {
  switch (status) {
    case "CONFIRMED":
      return "default" as const;
    case "RELEASED":
      return "danger" as const;
    default:
      return "warning" as const;
  }
}

export function ReservationView({ reservationId }: { reservationId: string }) {
  const router = useRouter();
  const [reservation, setReservation] = useState<Reservation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<"confirm" | "release" | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(Date.now());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  const expired = useMemo(() => {
    if (!reservation || reservation.status !== "PENDING") {
      return false;
    }

    return new Date(reservation.expiresAt).getTime() <= now;
  }, [now, reservation]);

  useEffect(() => {
    let isMounted = true;

    async function loadReservation() {
      try {
        const response = await fetch(`/api/reservations/${reservationId}`, {
          cache: "no-store",
        });
        const json = await response.json();

        if (!response.ok) {
          throw new Error(json.error ?? "Failed to load reservation");
        }

        if (isMounted) {
          setReservation(json.reservation);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to load reservation");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadReservation();

    return () => {
      isMounted = false;
    };
  }, [reservationId]);

  async function runAction(action: "confirm" | "release") {
    setError(null);
    setPendingAction(action);

    try {
      const response = await fetch(`/api/reservations/${reservationId}/${action}`, {
        method: "POST",
        headers:
          action === "confirm"
            ? {
                "Idempotency-Key": crypto.randomUUID(),
              }
            : undefined,
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? `Failed to ${action} reservation`);
      }

      setReservation(json.reservation);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to ${action} reservation`);
    } finally {
      setPendingAction(null);
    }
  }

  if (loading) {
    return <Card className="p-6">Loading reservation...</Card>;
  }

  if (!reservation) {
    return <Alert variant="error">Reservation was not found.</Alert>;
  }

  return (
    <div className="space-y-4">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between gap-3">
            Reservation {reservation.id}
            <Badge variant={statusVariant(reservation.status)}>{reservation.status}</Badge>
          </CardTitle>
          <CardDescription>
            {reservation.product.name} ({reservation.product.sku})
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-zinc-200">
            Warehouse: {reservation.warehouse.name} ({reservation.warehouse.code}) - {reservation.warehouse.city}
          </p>
          <p className="text-sm text-zinc-200">Quantity: {reservation.quantity}</p>
          <div className="flex items-center gap-2 text-sm text-zinc-200">
            Expires in:
            <Countdown expiresAt={reservation.expiresAt} />
          </div>
          <div className="flex flex-wrap gap-3 pt-2">
            <Button
              onClick={() => runAction("confirm")}
              disabled={reservation.status !== "PENDING" || pendingAction !== null || expired}
            >
              {pendingAction === "confirm" ? "Confirming..." : "Confirm purchase"}
            </Button>
            <Button
              variant="outline"
              onClick={() => runAction("release")}
              disabled={reservation.status !== "PENDING" || pendingAction !== null}
            >
              {pendingAction === "release" ? "Cancelling..." : "Cancel"}
            </Button>
            <Button asChild variant="ghost">
              <Link href="/">Back to products</Link>
            </Button>
          </div>
          {expired && reservation.status === "PENDING" ? (
            <Alert variant="error">This reservation is expired. Confirming now will return 410.</Alert>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
