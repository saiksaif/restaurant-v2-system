"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Layer, Map, Marker, NavigationControl, Source, type MapMouseEvent, type MarkerDragEvent } from "react-map-gl/maplibre";
import { DeliveryConfig, DeliveryRoute, dealImageUrl, money, productImageUrl, publicApi, validatePublicCart } from "../lib/api";
import { StoredCartItem, changeCartItemQuantity, clearCart, readCart, writeCart } from "../lib/cart";
import { OptimizedImage } from "../components/OptimizedImage";
import { useOrderAvailability } from "../components/OrderAvailability";
import { PageShell } from "../components/SiteChrome";

type PinLocation = { latitude: number; longitude: number };
type LocationStatus = "idle" | "requesting" | "granted" | "denied" | "insecure" | "unavailable";

const PROTOMAPS_KEY = process.env.NEXT_PUBLIC_PROTO_MAPS_KEY || "";
const PROTOMAPS_LIGHT_STYLE = PROTOMAPS_KEY ? `https://api.protomaps.com/styles/v5/light/en.json?key=${encodeURIComponent(PROTOMAPS_KEY)}` : "";

function decodePolyline6(encoded: string) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates: [number, number][] = [];
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    lng += result & 1 ? ~(result >> 1) : result >> 1;
    coordinates.push([lng / 1e6, lat / 1e6]);
  }
  return coordinates;
}

function OrderPageContent() {
  const { acceptingOrders, onlineOrdering } = useOrderAvailability();
  const [cart, setCart] = useState<StoredCartItem[]>([]);
  const [deliveryConfig, setDeliveryConfig] = useState<DeliveryConfig | null>(null);
  const [pin, setPin] = useState<PinLocation | null>(null);
  const [deliveryRoute, setDeliveryRoute] = useState<DeliveryRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [locationStatus, setLocationStatus] = useState<LocationStatus>("idle");
  const [fulfillmentType, setFulfillmentType] = useState<"delivery" | "pickup">("delivery");
  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    customer_address: "",
    note: "",
    payment_preference: "cash_on_delivery",
  });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cartNotice, setCartNotice] = useState("");
  const [orderCode, setOrderCode] = useState("");

  useEffect(() => {
    const syncCart = () => setCart(readCart());
    window.setTimeout(syncCart, 0);
    window.addEventListener("storage", syncCart);
    window.addEventListener("pfc-cart-change", syncCart);
    publicApi<DeliveryConfig>("/api/public/delivery-config")
      .then((configResult) => setDeliveryConfig(configResult))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
    return () => {
      window.removeEventListener("storage", syncCart);
      window.removeEventListener("pfc-cart-change", syncCart);
    };
  }, []);

  useEffect(() => {
    if (!onlineOrdering) return;
    if (!onlineOrdering.acceptingOrders) {
      clearCart();
      return;
    }
    validateCart();
  }, [onlineOrdering?.acceptingOrders]);

  useEffect(() => {
    if (fulfillmentType !== "delivery" || !deliveryConfig?.configured || pin) return;
    requestCurrentLocation();
  }, [deliveryConfig, fulfillmentType, pin]);

  useEffect(() => {
    if (fulfillmentType !== "delivery" || !pin || !deliveryConfig?.configured) {
      return;
    }
    const timer = window.setTimeout(() => {
      setRouteLoading(true);
      publicApi<DeliveryRoute>("/api/public/delivery-route", {
        method: "POST",
        body: JSON.stringify({
          customer_latitude: pin.latitude,
          customer_longitude: pin.longitude,
          bookingId: "checkout-preview"
        })
      })
        .then((route) => {
          setDeliveryRoute(route);
          setError("");
        })
        .catch((err) => {
          setDeliveryRoute(null);
          setError(err instanceof Error ? err.message : "Unable to calculate delivery route");
        })
        .finally(() => setRouteLoading(false));
    }, 350);
    return () => window.clearTimeout(timer);
  }, [deliveryConfig?.configured, fulfillmentType, pin]);

  const routeGeoJson = useMemo(() => {
    if (!deliveryRoute?.geometry) return null;
    const coordinates = decodePolyline6(deliveryRoute.geometry);
    if (coordinates.length < 2) return null;
    return {
      type: "Feature" as const,
      properties: {},
      geometry: {
        type: "LineString" as const,
        coordinates
      }
    };
  }, [deliveryRoute?.geometry]);
  const totals = useMemo(() => {
    const subtotal = cart.reduce((sum, item) => sum + (item.type === "deal" ? item.salePrice : item.sale_price) * item.quantity, 0);
    const itemDiscount = cart.reduce((sum, item) => item.type === "deal" ? sum : sum + Math.max(0, item.sale_price - (item.discounted_sale_price || item.sale_price)) * item.quantity, 0);
    const deliveryFee = fulfillmentType === "delivery" ? deliveryRoute?.deliveryFee || 0 : 0;
    return { subtotal, itemDiscount, deliveryFee, grand: subtotal - itemDiscount + deliveryFee };
  }, [cart, deliveryRoute?.deliveryFee, fulfillmentType]);
  const insideDeliveryArea = fulfillmentType === "pickup" || Boolean(deliveryRoute?.deliverable);
  const mapReady = Boolean(deliveryConfig?.configured && deliveryConfig.center && PROTOMAPS_LIGHT_STYLE);

  function updateQuantity(type: "product" | "deal", id: number, delta: number) {
    if (delta > 0 && !acceptingOrders) return;
    changeCartItemQuantity(type, id, delta);
  }

  async function validateCart() {
    const current = readCart();
    if (!current.length) return current;
    const result = await validatePublicCart(current);
    writeCart(result.items);
    setCart(result.items);
    if (result.removed.length) {
      setCartNotice(`${result.removed.length} unavailable item${result.removed.length === 1 ? "" : "s"} removed from your cart.`);
    } else {
      setCartNotice("");
    }
    return result.items;
  }

  function requestCurrentLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocationStatus("unavailable");
      return;
    }
    if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost" && window.location.hostname !== "127.0.0.1") {
      setLocationStatus("insecure");
      return;
    }
    setLocationStatus("requesting");
    let settled = false;
    let watchId: number | null = null;
    let fallbackTimer: number | null = null;
    const applyPosition = (position: GeolocationPosition) => {
      if (settled) return;
      settled = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      setPin({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude
      });
      setLocationStatus("granted");
    };
    const applyError = (geoError: GeolocationPositionError) => {
      if (settled) return;
      settled = true;
      if (watchId !== null) navigator.geolocation.clearWatch(watchId);
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
      setLocationStatus(geoError.code === geoError.PERMISSION_DENIED ? "denied" : "unavailable");
    };
    navigator.geolocation.getCurrentPosition(
      applyPosition,
      applyError,
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 60000
      }
    );
    fallbackTimer = window.setTimeout(() => {
      if (settled) return;
      watchId = navigator.geolocation.watchPosition(applyPosition, applyError, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0
      });
    }, 2500);
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (!acceptingOrders) {
      setError(onlineOrdering?.message || "Online ordering is not available right now.");
      clearCart();
      setCart([]);
      return;
    }
    let validatedCart = cart;
    try {
      validatedCart = await validateCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to validate cart");
      return;
    }
    if (!validatedCart.length) {
      setError("Add at least one item to your cart.");
      return;
    }
    if (!cart.length) {
      setError("Add at least one item to your cart.");
      return;
    }
    if (fulfillmentType === "delivery" && !deliveryConfig?.configured) {
      setError("Delivery is not available right now.");
      return;
    }
    if (fulfillmentType === "delivery" && !pin) {
      setError("Select your delivery location on the map.");
      return;
    }
    if (fulfillmentType === "delivery" && !deliveryRoute) {
      setError("Wait for the delivery route to calculate.");
      return;
    }
    if (fulfillmentType === "delivery" && !insideDeliveryArea) {
      setError("This address is outside our delivery route limit.");
      return;
    }
    setBusy(true);
    try {
      const result = await publicApi<{ order_code: string }>("/api/public/orders", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          fulfillment_type: fulfillmentType,
          customer_latitude: fulfillmentType === "delivery" ? pin?.latitude : undefined,
          customer_longitude: fulfillmentType === "delivery" ? pin?.longitude : undefined,
          items: validatedCart.map((item) => item.type === "deal"
            ? { type: "deal", deal_id: item.id, quantity: item.quantity, note: item.note }
            : { product_id: item.id, quantity: item.quantity, note: item.note }),
        }),
      });
      setOrderCode(result.order_code);
      clearCart();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to place order");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <main className="order-page mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:px-6 lg:grid-cols-[minmax(0,1fr)_420px]">
        <section className="grid content-start gap-4">
          <div>
            <p className="text-sm font-semibold uppercase text-red-700">Order online</p>
            <h1 className="mt-2 text-4xl font-semibold">Review your cart</h1>
            <p className="mt-3 max-w-2xl leading-7 text-stone-600">Confirm the items you added from the menu, then choose delivery or pickup.</p>
          </div>
          {error ? <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div> : null}
          {cartNotice ? <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{cartNotice}</div> : null}
          {orderCode ? (
            <div className="rounded-md border border-green-200 bg-green-50 p-5">
              <div className="text-sm font-semibold text-green-800">Order placed</div>
              <div className="mt-2 text-3xl font-semibold">{orderCode}</div>
              <Link className="mt-4 inline-flex rounded-full bg-stone-950 px-5 py-2 text-sm font-semibold text-white" href={`/track?code=${orderCode}&phone=${encodeURIComponent(form.customer_phone)}`}>
                Track this order
              </Link>
            </div>
          ) : null}
          <section className="checkout-cart-card rounded-md border border-stone-200 bg-white p-4 shadow-sm">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
              <h2 className="text-xl font-semibold">Cart items</h2>
              <Link className={`rounded-full border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-800 hover:border-red-200 hover:text-red-800 ${!acceptingOrders ? "pointer-events-none opacity-50" : ""}`} href="/menu">Add more items</Link>
            </div>
            {loading ? <div className="text-sm text-stone-500">Loading checkout...</div> : null}
            <div className="grid gap-3">
              {cart.length ? cart.map((item) => (
                <div className="rounded-md border border-stone-200 p-3" key={`${item.type}-${item.id}`}>
                  <div className="flex items-start gap-3">
                    <OptimizedImage alt={item.name} className="h-20 w-24 rounded-md object-cover" src={item.type === "deal" ? dealImageUrl(item.image) : productImageUrl(item.online_image_url)} width={120} height={100} sizes="96px" />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold uppercase text-red-700">{item.type === "deal" ? "Deal" : item.sub_category_name || item.category_name || "Menu"}</div>
                      <div className="font-semibold">{item.name}</div>
                      <div className="mt-1 text-sm text-stone-500">{money((item.type === "deal" ? item.salePrice : (item.discounted_sale_price || item.sale_price)) * item.quantity)}</div>
                      {item.type === "deal" ? <div className="mt-1 text-xs text-stone-500">{item.products.map((part) => `${part.quantity}x ${part.name}`).join(", ")}</div> : null}
                    </div>
                    <div className="flex shrink-0 items-center rounded-full border border-stone-200">
                      <button className="px-3 py-1" type="button" onClick={() => updateQuantity(item.type, item.id, -1)}>-</button>
                      <span className="min-w-8 text-center text-sm font-semibold">{item.quantity}</span>
                      <button className="px-3 py-1" type="button" onClick={() => updateQuantity(item.type, item.id, 1)}>+</button>
                    </div>
                  </div>
                </div>
              )) : (
                <div className="rounded-md border border-dashed border-stone-300 bg-stone-50 p-8 text-center">
                  <div className="text-lg font-semibold text-stone-950">Your cart is empty</div>
                  <p className="mt-2 text-sm leading-6 text-stone-600">Add items from the menu or deals page, then return here to finish checkout.</p>
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <Link className="rounded-full bg-red-700 px-5 py-2 text-sm font-semibold text-white hover:bg-red-800" href="/menu">Browse menu</Link>
                    <Link className="rounded-full border border-stone-300 px-5 py-2 text-sm font-semibold text-stone-800 hover:border-red-200 hover:text-red-800" href="/deals">View deals</Link>
                  </div>
                </div>
              )}
            </div>
          </section>
        </section>

        <aside className="checkout-panel rounded-md border border-stone-200 bg-white p-4 shadow-sm lg:sticky lg:top-20 lg:self-start">
          <h2 className="text-xl font-semibold">{fulfillmentType === "delivery" ? "Delivery checkout" : "Pickup checkout"}</h2>

          <div className="mt-4 grid grid-cols-2 rounded-full border border-stone-200 bg-stone-100 p-1 text-sm font-semibold">
            {(["delivery", "pickup"] as const).map((type) => (
              <button
                className={`rounded-full px-4 py-2 transition ${fulfillmentType === type ? "bg-white text-stone-950 shadow-sm" : "text-stone-600 hover:text-stone-950"}`}
                key={type}
                type="button"
                onClick={() => {
                  setFulfillmentType(type);
                  if (type === "pickup") setDeliveryRoute(null);
                  setError("");
                }}
              >
                {type === "delivery" ? "Delivery" : "Pickup"}
              </button>
            ))}
          </div>

          <div className="my-4 grid gap-2 border-y border-stone-200 py-4 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>{money(totals.subtotal)}</span></div>
            <div className="flex justify-between"><span>Discount</span><span>-{money(totals.itemDiscount)}</span></div>
            <div className="flex justify-between"><span>Delivery fee</span><span>{fulfillmentType === "delivery" ? (deliveryRoute ? money(totals.deliveryFee) : "Select location") : money(0)}</span></div>
            <div className="flex justify-between text-base font-semibold"><span>Total</span><span>{money(totals.grand)}</span></div>
          </div>

          <form className="grid gap-3" onSubmit={submitOrder}>
            <input className="rounded-md border border-stone-200 px-3 py-2" required placeholder="Name" value={form.customer_name} onChange={(event) => setForm({ ...form, customer_name: event.target.value })} />
            <input className="rounded-md border border-stone-200 px-3 py-2" required placeholder="Phone" value={form.customer_phone} onChange={(event) => setForm({ ...form, customer_phone: event.target.value })} />
            {fulfillmentType === "delivery" ? <textarea className="min-h-24 rounded-md border border-stone-200 px-3 py-2" required placeholder="Delivery address" value={form.customer_address} onChange={(event) => setForm({ ...form, customer_address: event.target.value })} /> : null}
            {fulfillmentType === "delivery" ? <div className="grid gap-2">
              <div>
                <div className="text-sm font-semibold text-stone-900">Delivery pin</div>
                <p className="text-xs text-stone-500">Click the map or drag the pin to mark your exact delivery location.</p>
              </div>
              {mapReady && deliveryConfig?.center ? (
                <div className="h-64 overflow-hidden rounded-md border border-stone-200">
                  <Map
                    workerUrl="/maplibre/maplibre-gl-worker.mjs"
                    initialViewState={{
                      latitude: deliveryConfig.center.latitude,
                      longitude: deliveryConfig.center.longitude,
                      zoom: 14
                    }}
                    mapStyle={PROTOMAPS_LIGHT_STYLE}
                    style={{ width: "100%", height: "100%" }}
                    onClick={(event: MapMouseEvent) => setPin({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })}
                  >
                    <NavigationControl position="top-right" showCompass={false} />
                    {routeGeoJson ? (
                      <Source id="delivery-route" type="geojson" data={routeGeoJson}>
                        <Layer
                          id="delivery-route-line"
                          type="line"
                          paint={{
                            "line-color": "#b91c1c",
                            "line-width": 4,
                            "line-opacity": 0.82
                          }}
                        />
                      </Source>
                    ) : null}
                    <Marker latitude={deliveryConfig.center.latitude} longitude={deliveryConfig.center.longitude} color="#111827" />
                    {pin ? (
                      <Marker
                        latitude={pin.latitude}
                        longitude={pin.longitude}
                        color="#b91c1c"
                        draggable
                        onDragEnd={(event: MarkerDragEvent) => setPin({ latitude: event.lngLat.lat, longitude: event.lngLat.lng })}
                      />
                    ) : null}
                  </Map>
                </div>
              ) : (
                <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                  Delivery map is not configured. Please contact the restaurant to place this order.
                </div>
              )}
              {mapReady ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button className="rounded-full border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-800 hover:border-red-200 hover:text-red-800 disabled:cursor-wait disabled:opacity-60" type="button" onClick={requestCurrentLocation} disabled={locationStatus === "requesting"}>
                    {locationStatus === "requesting" ? "Finding location..." : "Use current location"}
                  </button>
                  {locationStatus === "granted" ? <span className="text-xs text-green-700">Current location pinned.</span> : null}
                  {locationStatus === "denied" ? <span className="text-xs text-stone-500">Location sharing was blocked. You can enable it in browser settings or select the pin manually.</span> : null}
                  {locationStatus === "insecure" ? <span className="text-xs text-stone-500">Current location requires HTTPS on Safari, Firefox, and mobile browsers. Select the pin manually or open the secure site.</span> : null}
                  {locationStatus === "unavailable" ? <span className="text-xs text-stone-500">Current location is unavailable. Select the pin manually.</span> : null}
                </div>
              ) : null}
              {pin ? (
                <div className={`rounded-md border p-2 text-sm ${insideDeliveryArea ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`}>
                  {routeLoading ? "Calculating road route..." : deliveryRoute ? (
                    insideDeliveryArea
                      ? `Route is ${deliveryRoute.distanceKm.toFixed(2)} km and about ${deliveryRoute.durationMinutes} min.`
                      : `Route is ${deliveryRoute.distanceKm.toFixed(2)} km and about ${deliveryRoute.durationMinutes} min. Limit is ${deliveryRoute.maxDistanceKm} km${deliveryRoute.maxDurationMinutes ? ` / ${deliveryRoute.maxDurationMinutes} min` : ""}.`
                  ) : "Delivery route could not be calculated."}
                </div>
              ) : null}
            </div> : null}
            <textarea className="min-h-20 rounded-md border border-stone-200 px-3 py-2" placeholder="Bill note" value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} />
            <select className="rounded-md border border-stone-200 px-3 py-2" value={form.payment_preference} onChange={(event) => setForm({ ...form, payment_preference: event.target.value })}>
              <option value="cash_on_delivery">{fulfillmentType === "delivery" ? "Cash on delivery" : "Cash at pickup"}</option>
              <option value="online_transfer_on_delivery">{fulfillmentType === "delivery" ? "Online transfer on delivery" : "Online transfer at pickup"}</option>
            </select>
            <button className="rounded-full bg-stone-950 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50" disabled={!acceptingOrders || busy || (fulfillmentType === "delivery" && routeLoading) || !cart.length || (fulfillmentType === "delivery" && (!pin || !insideDeliveryArea || !deliveryConfig?.configured))}>
              {!acceptingOrders ? "Online ordering closed" : busy ? "Placing order..." : fulfillmentType === "delivery" && routeLoading ? "Checking route..." : fulfillmentType === "delivery" ? "Place delivery order" : "Place pickup order"}
            </button>
          </form>
        </aside>
      </main>
    </>
  );
}

export default function OrderPage() {
  return (
    <PageShell>
      <OrderPageContent />
    </PageShell>
  );
}
