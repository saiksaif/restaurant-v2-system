"use client";

import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { OnlineOrder, money, publicApi } from "../lib/api";
import { PageShell } from "../components/SiteChrome";

const deliverySteps = ["pending", "accepted", "preparing", "out_for_delivery", "delivered"];
const pickupSteps = ["pending", "accepted", "preparing", "ready_for_pickup", "picked_up"];

function TrackContent() {
  const params = useSearchParams();
  const initialCode = params.get("code") || "";
  const initialPhone = params.get("phone") || "";
  const [code, setCode] = useState(initialCode);
  const [phone, setPhone] = useState(initialPhone);
  const [order, setOrder] = useState<OnlineOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const lookup = useCallback(async (nextCode: string, nextPhone: string) => {
    if (!nextCode || !nextPhone) return;
    setBusy(true);
    setError("");
    try {
      const result = await publicApi<{ order: OnlineOrder }>(`/api/public/orders/track?code=${encodeURIComponent(nextCode)}&phone=${encodeURIComponent(nextPhone)}`);
      setOrder(result.order);
    } catch (err) {
      setOrder(null);
      setError(err instanceof Error ? err.message : "Order not found");
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    if (!initialCode || !initialPhone) return undefined;
    const timer = window.setTimeout(() => {
      lookup(initialCode, initialPhone);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [initialCode, initialPhone, lookup]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    lookup(code, phone);
  }

  const steps = order?.fulfillment_type === "pickup" ? pickupSteps : deliverySteps;
  const activeIndex = order ? steps.indexOf(order.status) : -1;

  return (
    <main className="track-page reference-section">
      <section>
        <p className="reference-eyebrow">Track order</p>
        <div className="about-title text-xl">Know where your order is.</div>
        <form className="track-form" onSubmit={submit}>
          <input className="rounded-md border border-stone-200 px-3 py-2" required placeholder="Order code" value={code} onChange={(event) => setCode(event.target.value)} />
          <input className="rounded-md border border-stone-200 px-3 py-2" required placeholder="Phone number" value={phone} onChange={(event) => setPhone(event.target.value)} />
          <button className="reference-button" disabled={busy}>{busy ? "Checking..." : "Track order"}</button>
        </form>
        {error ? <div className="mt-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div> : null}
      </section>

      <section className="track-result">
        {order ? (
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-sm text-stone-500">Order #{order.order_code}</div>
                <h2 className="mt-1 text-2xl font-semibold">{order.customer_name}</h2>
                <div className="mt-2 inline-flex rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold uppercase text-stone-600">{order.fulfillment_type === "pickup" ? "Pickup" : "Delivery"}</div>
              </div>
              <div className="text-right">
                <div className="font-semibold">{money(order.grand_total)}</div>
                <div className="text-sm text-stone-500">{order.payment_preference.replaceAll("_", " ")}</div>
              </div>
            </div>

            <div className="mt-6 grid gap-3">
              {steps.map((step, index) => {
                const active = index <= activeIndex && order.status !== "cancelled";
                return (
                  <div className="flex items-center gap-3" key={step}>
                    <span className={`grid h-8 w-8 place-items-center rounded-full text-sm font-semibold ${active ? "bg-red-700 text-white" : "bg-stone-100 text-stone-500"}`}>{index + 1}</span>
                    <span className="font-medium capitalize">{step.replaceAll("_", " ")}</span>
                  </div>
                );
              })}
              {order.status === "cancelled" ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-800">Order cancelled</div> : null}
            </div>

            <div className="mt-6 divide-y divide-stone-200 rounded-md border border-stone-200">
              {order.items.map((item) => (
                <div className="flex justify-between gap-3 p-3 text-sm" key={item.id}>
                  <span>{item.product_name} x{item.quantity}</span>
                  <span>{money(item.line_total)}</span>
                </div>
              ))}
            </div>
            {order.fulfillment_type === "delivery" && order.rider_name ? <div className="mt-4 rounded-md bg-stone-100 p-3 text-sm">Rider: <strong>{order.rider_name}</strong>{order.rider_phone ? `, ${order.rider_phone}` : ""}</div> : null}
          </div>
        ) : (
          <div className="grid min-h-80 place-items-center text-center text-stone-500">
            Enter your order code and phone number to see the current status.
          </div>
        )}
      </section>
    </main>
  );
}

export default function TrackPage() {
  return (
    <PageShell>
      <Suspense fallback={<main className="mx-auto max-w-5xl px-4 py-12 text-stone-500">Loading tracker...</main>}>
        <TrackContent />
      </Suspense>
    </PageShell>
  );
}
