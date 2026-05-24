"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Warehouse } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type ProductStock = {
  warehouseId: string;
  warehouseCode: string;
  warehouseName: string;
  city: string;
  totalUnits: number;
  reservedUnits: number;
  availableUnits: number;
};

type Product = {
  id: string;
  sku: string;
  name: string;
  description: string | null;
  stocks: ProductStock[];
};

export function ProductsView() {
  const router = useRouter();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [quantity, setQuantity] = useState<Record<string, number>>({});
  const [submittingKey, setSubmittingKey] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    async function loadProducts() {
      try {
        const response = await fetch("/api/products", { cache: "no-store" });
        const json = await response.json();

        if (!response.ok) {
          throw new Error(json.error ?? "Failed to fetch products");
        }

        if (isMounted) {
          setProducts(json.products);
        }
      } catch (err) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "Failed to fetch products");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    void loadProducts();

    return () => {
      isMounted = false;
    };
  }, []);

  async function handleReserve(productId: string, warehouseId: string, availableUnits: number) {
    setError(null);

    const mapKey = `${productId}:${warehouseId}`;
    const selectedQty = Math.max(1, quantity[mapKey] ?? 1);

    if (selectedQty > availableUnits) {
      setError("Requested quantity exceeds available stock.");
      return;
    }

    setSubmittingKey(mapKey);

    try {
      const response = await fetch("/api/reservations", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({
          productId,
          warehouseId,
          quantity: selectedQty,
        }),
      });

      const json = await response.json();
      if (!response.ok) {
        throw new Error(json.error ?? "Failed to reserve");
      }

      router.push(`/reservations/${json.reservation.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reserve stock");
    } finally {
      setSubmittingKey(null);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-xl border border-zinc-800 bg-zinc-900/60 p-12">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-300" /> Loading inventory...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="error">{error}</Alert> : null}
      <div className="grid gap-6 md:grid-cols-2">
        {products.map((product) => (
          <Card key={product.id}>
            <CardHeader>
              <CardTitle>{product.name}</CardTitle>
              <CardDescription>
                SKU: {product.sku}
                {product.description ? ` - ${product.description}` : ""}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {product.stocks.map((stock) => {
                const key = `${product.id}:${stock.warehouseId}`;
                return (
                  <div key={key} className="rounded-lg border border-zinc-800 bg-zinc-950/70 p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="flex items-center gap-2 text-sm font-medium text-zinc-100">
                          <Warehouse className="h-4 w-4 text-emerald-300" />
                          {stock.warehouseName} ({stock.warehouseCode})
                        </p>
                        <p className="text-xs text-zinc-400">{stock.city}</p>
                      </div>
                      <Badge variant={stock.availableUnits > 0 ? "default" : "danger"}>
                        {stock.availableUnits} available
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, stock.availableUnits)}
                        value={quantity[key] ?? 1}
                        onChange={(event) => {
                          const value = Number(event.target.value);
                          setQuantity((prev) => ({
                            ...prev,
                            [key]: Number.isFinite(value) ? value : 1,
                          }));
                        }}
                        className="h-10 w-20 rounded-md border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100"
                      />
                      <Button
                        className="flex-1"
                        onClick={() => handleReserve(product.id, stock.warehouseId, stock.availableUnits)}
                        disabled={submittingKey === key || stock.availableUnits <= 0}
                      >
                        {submittingKey === key ? "Reserving..." : "Reserve"}
                      </Button>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
