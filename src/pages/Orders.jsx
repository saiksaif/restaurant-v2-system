import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Layer, Map, Marker, NavigationControl, Source } from "react-map-gl/maplibre";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import {
  IconBike,
  IconCheck,
  IconClock,
  IconEdit,
  IconMapPin,
  IconPackage,
  IconPrinter,
  IconReceipt,
  IconRefresh,
  IconTrash,
  IconTruckDelivery,
  IconX,
} from "@tabler/icons-react";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { ReceiptPrintModal } from "../components/ReceiptPrintModal";
import { canDelete, canEdit } from "../lib/permissions";
import { formatPakistanTime, pakistanDateKey } from "../lib/dateTime";

const statusLabel = {
  pending: "Pending",
  accepted: "Accepted",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  ready_for_pickup: "Ready for pickup",
  delivered: "Delivered",
  picked_up: "Picked up",
  cancelled: "Cancelled",
};

const paymentLabel = {
  cash_on_delivery: "Cash on delivery",
  online_transfer_on_delivery: "Online transfer on delivery",
};

const PROTOMAPS_KEY = import.meta.env.VITE_PROTO_MAPS_KEY || "";
const PROTOMAPS_LIGHT_STYLE = PROTOMAPS_KEY ? `https://api.protomaps.com/styles/v5/light/en.json?key=${encodeURIComponent(PROTOMAPS_KEY)}` : "";
const HISTORY_PAGE_SIZE = 4;
const ACTIVE_ORDER_STATUSES = ["accepted", "preparing", "out_for_delivery", "ready_for_pickup"];

function decodePolyline6(encoded) {
  let index = 0;
  let lat = 0;
  let lng = 0;
  const coordinates = [];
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

function routeGeoJson(order) {
  if (!order?.delivery_route_geometry) return null;
  const coordinates = decodePolyline6(String(order.delivery_route_geometry));
  if (coordinates.length < 2) return null;
  return {
    type: "Feature",
    properties: {},
    geometry: {
      type: "LineString",
      coordinates
    }
  };
}

function routeMapView(location, restaurantLocation, routeFeature) {
  const points = [
    [location.longitude, location.latitude],
    ...(restaurantLocation ? [[restaurantLocation.longitude, restaurantLocation.latitude]] : []),
    ...(routeFeature?.geometry?.coordinates || [])
  ];
  const lngs = points.map(([longitude]) => longitude);
  const lats = points.map(([, latitude]) => latitude);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const span = Math.max(maxLng - minLng, maxLat - minLat);
  const zoom = span > 0.15 ? 10 : span > 0.08 ? 11 : span > 0.04 ? 12 : span > 0.02 ? 13 : 14;
  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    zoom
  };
}

function deliveryDurationLabel(seconds) {
  const value = Number(seconds);
  if (!Number.isFinite(value) || value <= 0) return "";
  return `${Math.max(1, Math.round(value / 60))} min`;
}

function statusBadge(status) {
  if (status === "pending") return "badge-warning";
  if (["delivered", "picked_up"].includes(status)) return "badge-success";
  if (status === "cancelled") return "badge-error";
  if (["out_for_delivery", "ready_for_pickup"].includes(status)) return "badge-info";
  return "badge-primary";
}

function fulfillmentType(order) {
  return order?.fulfillment_type === "pickup" ? "pickup" : "delivery";
}

function paymentText(order) {
  if (fulfillmentType(order) === "pickup") {
    return order.payment_preference === "cash_on_delivery" ? "Cash at pickup" : "Online transfer at pickup";
  }
  return paymentLabel[order.payment_preference];
}

function dateKey(value) {
  return pakistanDateKey(value || new Date());
}

function clockTime(value) {
  return formatPakistanTime(value);
}

export function Orders({ data, request, flash, setData, formatRs, isActionPending, dismissOrderNotifications, user }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [busy, setBusy] = useState(false);
  const [riderModal, setRiderModal] = useState(null);
  const [deliverMethod, setDeliverMethod] = useState("cash_on_delivery");
  const [tick, setTick] = useState(0);
  const [historyVisible, setHistoryVisible] = useState(HISTORY_PAGE_SIZE);
  const [cancelledModalOpen, setCancelledModalOpen] = useState(false);
  const [cancelledOrders, setCancelledOrders] = useState([]);
  const [cancelledOrdersLoading, setCancelledOrdersLoading] = useState(false);
  const orders = data.onlineOrders || [];
  const selected = orders.find((order) => order.id === selectedId) || null;
  const riders = data.riders || [];
  const allowEdit = canEdit(user, "orders");
  const allowDelete = canDelete(user, "orders");
  const restaurantLatitude = Number(data.settings?.restaurant_latitude);
  const restaurantLongitude = Number(data.settings?.restaurant_longitude);
  const groups = useMemo(() => ({
    pending: orders.filter((order) => order.status === "pending"),
    active: orders.filter((order) => ACTIVE_ORDER_STATUSES.includes(order.status)),
    history: orders.filter((order) => ["delivered", "picked_up", "cancelled"].includes(order.status)),
  }), [orders]);
  const historyKey = useMemo(() => groups.history.map((order) => `${order.id}:${order.status}:${order.updated_at}`).join("|"), [groups.history]);
  const visibleHistory = groups.history.slice(0, historyVisible);
  const completedTodayCount = groups.history.filter((order) => ["delivered", "picked_up"].includes(order.status) && dateKey(order.updated_at || order.created_at) === dateKey()).length;

  useEffect(() => {
    const interval = window.setInterval(() => setTick((value) => value + 1), 30000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    setHistoryVisible(HISTORY_PAGE_SIZE);
  }, [historyKey]);

  useEffect(() => {
    const orderId = Number(searchParams.get("order"));
    if (!Number.isFinite(orderId) || !orders.some((order) => order.id === orderId)) return;
    setSelectedId(orderId);
    dismissOrderNotifications?.(orderId);
    setSearchParams({}, { replace: true });
  }, [dismissOrderNotifications, orders, searchParams, setSearchParams]);

  useEffect(() => {
    if (selectedId) dismissOrderNotifications?.(selectedId);
  }, [dismissOrderNotifications, selectedId]);

  function actionKey(order, action) {
    return `orders:${action}:${order.id}`;
  }

  function isOrderBusy(order) {
    return ["reject", "accept", "preparing", "out_for_delivery", "ready_for_pickup", "delivered", "picked_up", "assign_rider", "cancel", "uncancel"].some((action) => isActionPending?.(actionKey(order, action)));
  }

  function elapsedTime(value) {
    if (!value) return "0m";
    tick;
    const timestamp = new Date(value).getTime();
    if (!Number.isFinite(timestamp)) return "0m";
    const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
    const days = Math.floor(minutes / 1440);
    const hours = Math.floor((minutes % 1440) / 60);
    const mins = minutes % 60;
    if (days) return `${days}d ${hours}h`;
    return hours ? `${hours}h ${mins}m` : `${mins}m`;
  }

  function OrderTimer({ createdAt }) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-info/35 bg-info/10 px-2.5 py-1 text-xs font-semibold text-info shadow-sm">
        <IconClock size={13} stroke={1.8} />
        {elapsedTime(createdAt)}
      </span>
    );
  }

  async function runAction(order, action, extra = {}) {
    if (["cancel", "reject"].includes(action) && order.status !== "pending" && !window.confirm(`Cancel in-progress order #${order.order_code}? This will reverse the linked open sale and restore stock.`)) return;
    if (action === "uncancel" && !window.confirm(`Restore order #${order.order_code} to the pending queue?`)) return;
    setBusy(true);
    try {
      const result = await request("/api/online-orders/status", { id: order.id, action, ...extra }, "POST", actionKey(order, action));
      setData(result);
      if (action === "uncancel") {
        setCancelledOrders((current) => current.filter((item) => item.id !== order.id));
      }
      if (result.receiptData) setReceipt({ data: result.receiptData, text: result.receipt?.text });
      flash(`Order ${statusLabel[result.order?.status] || "updated"}.`);
    } catch (err) {
      flash(err.message, true);
    } finally {
      setBusy(false);
    }
  }

  async function openCancelledOrders() {
    setCancelledModalOpen(true);
    setCancelledOrdersLoading(true);
    try {
      const result = await request("/api/list?resource=online-orders&status=cancelled&page_size=all", null, "GET", "orders:cancelled-list");
      setCancelledOrders(result.rows || []);
    } catch (err) {
      flash(err.message, true);
    } finally {
      setCancelledOrdersLoading(false);
    }
  }

  async function printCustomer(order) {
    if (!order.sale_id) {
      flash("Accept the order before printing a sale receipt.", true);
      return;
    }
    try {
      const result = await request(`/api/receipt?id=${order.sale_id}`, null, "GET", `orders:receipt:${order.id}`);
      setReceipt({ data: result.receiptData, text: result.receipt?.text });
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function saveRider(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      const next = await request("/api/riders", {
        id: riderModal?.id,
        name: form.get("name"),
        phone: form.get("phone"),
        vehicle: form.get("vehicle"),
        notes: form.get("notes"),
        is_active: form.get("is_active") === "on",
      }, "POST", "riders:save");
      setData(next);
      setRiderModal(null);
      flash("Rider saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteRider(rider) {
    if (!window.confirm(`Delete ${rider.name}?`)) return;
    try {
      const next = await request("/api/riders/delete", { id: rider.id }, "POST", `riders:delete:${rider.id}`);
      setData(next);
      flash("Rider deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function orderCard(order) {
    const isPickup = fulfillmentType(order) === "pickup";
    const pending = order.status === "pending";
    const selected = selectedId === order.id;
    const openOrder = () => {
      setSelectedId(order.id);
      setDeliverMethod(order.payment_preference || "cash_on_delivery");
    };
    return (
      <article key={order.id} className={`w-full rounded-box border p-3 transition hover:border-primary ${selected ? "border-primary bg-primary/5" : "border-base-300 bg-base-100"}`}>
        <div className="flex items-start justify-between gap-3">
          <button className="min-w-0 flex-1 text-left" type="button" onClick={openOrder}>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold">#{order.order_code}</span>
              <span className={`badge badge-xs ${isPickup ? "badge-secondary" : "badge-outline"}`}>{isPickup ? "Pickup" : "Delivery"}</span>
            </div>
            <div className="truncate text-sm text-base-content/65">{order.customer_name} · {order.customer_phone}</div>
          </button>
          <div className="grid shrink-0 justify-items-end gap-1">
            <span className={`badge ${statusBadge(order.status)}`}>{statusLabel[order.status]}</span>
            <OrderTimer createdAt={order.created_at} />
          </div>
        </div>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <button className="min-w-0 flex flex-wrap items-center gap-2 text-left text-xs text-base-content/55" type="button" onClick={openOrder}>
            <span>{formatRs(order.grand_total)}</span>
            <span>{paymentText(order)}</span>
            {!isPickup && order.rider_name ? <span>{order.rider_name}</span> : null}
            <span>Placed {clockTime(order.created_at)}</span>
          </button>
          {allowEdit && pending ? (
            <div className="join shrink-0">
              <LoadingButton className="btn btn-error btn-xs join-item" disabled={busy || isOrderBusy(order)} loading={isActionPending?.(actionKey(order, "reject"))} loadingText="" onClick={() => runAction(order, "reject")} aria-label={`Reject order ${order.order_code}`}><IconX size={14} stroke={1.8} /></LoadingButton>
              <LoadingButton className="btn btn-primary btn-xs join-item" disabled={busy || isOrderBusy(order)} loading={isActionPending?.(actionKey(order, "accept"))} loadingText="" onClick={() => runAction(order, "accept")} aria-label={`Accept order ${order.order_code}`}><IconCheck size={14} stroke={1.8} /></LoadingButton>
            </div>
          ) : null}
        </div>
      </article>
    );
  }

  function customerLocation(order) {
    const latitude = Number(order.customer_latitude);
    const longitude = Number(order.customer_longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return { latitude, longitude };
  }

  function mapDirectionsUrl(location) {
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${location.latitude},${location.longitude}`)}`;
  }

  function locationPanel(order) {
    const location = customerLocation(order);
    if (!location) return null;
    const restaurantLocation = Number.isFinite(restaurantLatitude) && Number.isFinite(restaurantLongitude)
      ? { latitude: restaurantLatitude, longitude: restaurantLongitude }
      : null;
    const routeFeature = routeGeoJson(order);
    const distanceLabel = Number.isFinite(Number(order.delivery_distance_km)) ? `${Number(order.delivery_distance_km).toFixed(2)} km` : "";
    const durationLabel = deliveryDurationLabel(order.delivery_duration_seconds);
    return (
      <div className="rounded-box border border-base-300 p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold"><IconMapPin size={15} stroke={1.8} />Delivery location</div>
            <div className="mt-1 text-xs text-base-content/55">
              {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
              {[distanceLabel, durationLabel].filter(Boolean).length ? ` · ${[distanceLabel, durationLabel].filter(Boolean).join(" · ")}` : ""}
            </div>
          </div>
          <a className="btn btn-outline btn-xs" href={mapDirectionsUrl(location)} target="_blank" rel="noreferrer">Directions</a>
        </div>
        {PROTOMAPS_LIGHT_STYLE ? (
          <div className="h-64 overflow-hidden rounded-box border border-base-300">
            <Map
              workerUrl={maplibreWorkerUrl}
              key={`${order.id}:${order.delivery_route_geometry || "pin"}`}
              initialViewState={routeMapView(location, restaurantLocation, routeFeature)}
              mapStyle={PROTOMAPS_LIGHT_STYLE}
              style={{ width: "100%", height: "100%" }}
              interactive={false}
            >
              <NavigationControl position="top-right" showCompass={false} />
              {routeFeature ? (
                <Source id="delivery-route" type="geojson" data={routeFeature}>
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
              {restaurantLocation ? <Marker latitude={restaurantLocation.latitude} longitude={restaurantLocation.longitude} color="#111827" /> : null}
              <Marker latitude={location.latitude} longitude={location.longitude} color="#dc2626" />
            </Map>
          </div>
        ) : (
          <div className="rounded-box border border-dashed border-base-300 p-3 text-sm text-base-content/60">Map preview needs VITE_PROTO_MAPS_KEY. Coordinates and directions link are available above.</div>
        )}
      </div>
    );
  }

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="grid gap-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold">Online orders</h1>
            <p className="text-sm text-base-content/55">Manage incoming restaurant-v2-site orders.</p>
          </div>
          <button className="btn btn-outline btn-sm" type="button" onClick={openCancelledOrders}>
            <IconRefresh size={15} stroke={1.8} />
            Cancelled orders
          </button>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          <div className="rounded-box border border-warning/35 bg-warning/10 p-4">
            <div className="flex items-center gap-2 text-sm font-medium"><IconClock size={16} stroke={1.8} />Pending</div>
            <div className="mt-2 text-3xl font-semibold">{groups.pending.length}</div>
          </div>
          <div className="rounded-box border border-info/35 bg-info/10 p-4">
            <div className="flex items-center gap-2 text-sm font-medium"><IconTruckDelivery size={16} stroke={1.8} />Active orders</div>
            <div className="mt-2 text-3xl font-semibold">{groups.active.length}</div>
          </div>
          <div className="rounded-box border border-success/35 bg-success/10 p-4">
            <div className="flex items-center gap-2 text-sm font-medium"><IconCheck size={16} stroke={1.8} />Completed today</div>
            <div className="mt-2 text-3xl font-semibold">{completedTodayCount}</div>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <section className="grid content-start gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-base-content/55">Pending queue</h2>
            {groups.pending.length ? groups.pending.map(orderCard) : <div className="rounded-box border border-dashed border-base-300 p-4 text-sm text-base-content/55">No pending online orders.</div>}
          </section>
          <section className="grid content-start gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-base-content/55">In progress</h2>
            {groups.active.length ? groups.active.map(orderCard) : <div className="rounded-box border border-dashed border-base-300 p-4 text-sm text-base-content/55">No active online orders.</div>}
          </section>
          <section className="grid content-start gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-base-content/55">Recent history</h2>
            {groups.history.length ? (
              <>
                {visibleHistory.map(orderCard)}
                {visibleHistory.length < groups.history.length ? (
                  <button className="btn btn-outline btn-sm" type="button" onClick={() => setHistoryVisible((value) => Math.min(value + HISTORY_PAGE_SIZE, groups.history.length))}>
                    Load more
                  </button>
                ) : null}
              </>
            ) : <div className="rounded-box border border-dashed border-base-300 p-4 text-sm text-base-content/55">No completed orders yet.</div>}
          </section>
        </div>
      </section>

      <aside className="grid content-start gap-4">
        <section className="rounded-box border border-base-300 bg-base-100 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h2 className="font-semibold">Riders</h2>
            {allowEdit ? <button className="btn btn-primary btn-xs" type="button" onClick={() => setRiderModal({ name: "", phone: "", vehicle: "", notes: "", is_active: true })}>
              <IconBike size={14} stroke={1.8} />
              Add
            </button> : null}
          </div>
          <div className="grid gap-2">
            {riders.map((rider) => (
              <div className="rounded-box border border-base-300 p-2 text-sm" key={rider.id}>
                <div className="flex items-center justify-between gap-2">
                  <strong>{rider.name}</strong>
                  <div className="join">
                    {allowEdit ? <button className="btn btn-ghost btn-xs join-item" type="button" onClick={() => setRiderModal({ ...rider, is_active: Number(rider.is_active) !== 0 })} aria-label={`Edit ${rider.name}`}><IconEdit size={14} stroke={1.8} /></button> : null}
                    {allowDelete && Number(rider.is_active) !== 0 ? <LoadingButton className="btn btn-error btn-xs join-item" loading={isActionPending?.(`riders:delete:${rider.id}`)} loadingText="" onClick={() => deleteRider(rider)} aria-label={`Delete ${rider.name}`}><IconTrash size={14} stroke={1.8} /></LoadingButton> : null}
                  </div>
                </div>
                <div className="text-xs text-base-content/55">{[rider.phone, rider.vehicle, Number(rider.is_active) ? "Active" : "Inactive"].filter(Boolean).join(" · ")}</div>
              </div>
            ))}
            {!riders.length ? <div className="rounded-box border border-dashed border-base-300 p-4 text-sm text-base-content/55">No riders configured.</div> : null}
          </div>
        </section>
      </aside>

      <Modal open={Boolean(selected)} title={selected ? `Online order #${selected.order_code}` : "Online order"} onClose={() => setSelectedId(null)} size="max-w-3xl">
        {selected ? (
          <div className="grid gap-4">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-box border border-base-300 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs uppercase tracking-wide text-base-content/50">Customer</div>
                  <span className={`badge badge-sm ${fulfillmentType(selected) === "pickup" ? "badge-secondary" : "badge-outline"}`}>
                    {fulfillmentType(selected) === "pickup" ? <IconPackage size={13} stroke={1.8} /> : <IconTruckDelivery size={13} stroke={1.8} />}
                    {fulfillmentType(selected) === "pickup" ? "Pickup" : "Delivery"}
                  </span>
                </div>
                <div className="mt-1 font-semibold">{selected.customer_name}</div>
                <div className="text-sm text-base-content/65">{selected.customer_phone}</div>
                {fulfillmentType(selected) === "delivery" ? <div className="mt-2 text-sm">{selected.customer_address}</div> : null}
              </div>
              <div className="rounded-box border border-base-300 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className={`badge ${statusBadge(selected.status)}`}>{statusLabel[selected.status]}</span>
                  <strong>{formatRs(selected.grand_total)}</strong>
                </div>
                <div className="mt-3 flex justify-end">
                  <OrderTimer createdAt={selected.created_at} />
                </div>
                <div className="mt-2 text-sm text-base-content/65">{paymentText(selected)}</div>
                <div className="mt-2 grid gap-1 text-xs text-base-content/60">
                  <div className="flex justify-between gap-3"><span>Subtotal</span><span>{formatRs(selected.subtotal - selected.item_discount_total)}</span></div>
                  {fulfillmentType(selected) === "delivery" ? <div className="flex justify-between gap-3"><span>Delivery fee</span><span>{formatRs(selected.delivery_fee || 0)}</span></div> : null}
                </div>
                {selected.note ? <div className="mt-2 rounded-box bg-base-200 p-2 text-sm">{selected.note}</div> : null}
              </div>
            </div>

            {fulfillmentType(selected) === "delivery" ? locationPanel(selected) : null}

            <div className="overflow-x-auto rounded-box border border-base-300">
              <table className="table table-sm">
                <thead><tr><th>Item</th><th>Qty</th><th>Note</th><th className="text-right">Total</th></tr></thead>
                <tbody>{(selected.items || []).map((item) => (
                  <tr key={item.id}><td>{item.product_name}</td><td>{item.quantity}</td><td>{item.note || "-"}</td><td className="text-right">{formatRs(item.line_total)}</td></tr>
                ))}</tbody>
              </table>
            </div>

            <div className={`grid gap-2 ${fulfillmentType(selected) === "delivery" ? "md:grid-cols-[1fr_auto]" : ""}`}>
              {allowEdit && fulfillmentType(selected) === "delivery" ? <select className="select select-bordered select-sm" value={selected.rider_id || ""} onChange={(event) => runAction(selected, "assign_rider", { rider_id: event.target.value })} disabled={busy || isOrderBusy(selected) || selected.status === "delivered" || selected.status === "cancelled"}>
                <option value="">Assign rider</option>
                {riders.filter((rider) => Number(rider.is_active) !== 0).map((rider) => <option key={rider.id} value={rider.id}>{rider.name} {rider.vehicle ? `· ${rider.vehicle}` : ""}</option>)}
              </select> : null}
              <div className="join">
                <LoadingButton className="btn btn-outline btn-sm join-item" loading={isActionPending?.(`orders:receipt:${selected.id}`)} loadingText="Printing" onClick={() => printCustomer(selected)}><IconPrinter size={15} stroke={1.8} />Receipt</LoadingButton>
                {allowEdit && selected.status === "pending" ? <LoadingButton className="btn btn-error btn-sm join-item" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "reject"))} loadingText="Rejecting" onClick={() => runAction(selected, "reject")}><IconX size={15} stroke={1.8} />Reject</LoadingButton> : null}
                {allowEdit && selected.status === "pending" ? <LoadingButton className="btn btn-primary btn-sm join-item" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "accept"))} loadingText="Accepting" onClick={() => runAction(selected, "accept")}><IconReceipt size={15} stroke={1.8} />Accept</LoadingButton> : null}
                {allowEdit && ACTIVE_ORDER_STATUSES.includes(selected.status) ? <LoadingButton className="btn btn-error btn-sm join-item" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "cancel"))} loadingText="Cancelling" onClick={() => runAction(selected, "cancel")}><IconX size={15} stroke={1.8} />Cancel</LoadingButton> : null}
                {allowEdit && selected.status === "accepted" ? <LoadingButton className="btn btn-info btn-sm join-item" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "preparing"))} loadingText="Saving" onClick={() => runAction(selected, "preparing")}>Preparing</LoadingButton> : null}
                {allowEdit && fulfillmentType(selected) === "delivery" && ["accepted", "preparing"].includes(selected.status) ? <LoadingButton className="btn btn-warning btn-sm join-item" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "out_for_delivery"))} loadingText="Dispatching" onClick={() => runAction(selected, "out_for_delivery")}>Dispatch</LoadingButton> : null}
                {allowEdit && fulfillmentType(selected) === "pickup" && ["accepted", "preparing"].includes(selected.status) ? <LoadingButton className="btn btn-warning btn-sm join-item" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "ready_for_pickup"))} loadingText="Saving" onClick={() => runAction(selected, "ready_for_pickup")}>Ready</LoadingButton> : null}
              </div>
            </div>

            {allowEdit && fulfillmentType(selected) === "delivery" && ["accepted", "preparing", "out_for_delivery"].includes(selected.status) ? (
              <div className="rounded-box border border-base-300 bg-base-200/50 p-3">
                <div className="mb-2 text-sm font-semibold">Settle delivery</div>
                <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                  <select className="select select-bordered select-sm" value={deliverMethod} onChange={(event) => setDeliverMethod(event.target.value)}>
                    <option value="cash_on_delivery">Cash on delivery</option>
                    <option value="online_transfer_on_delivery">Online transfer on delivery</option>
                  </select>
                  <LoadingButton className="btn btn-success btn-sm" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "delivered"))} loadingText="Saving" onClick={() => runAction(selected, "delivered", { payment_method: deliverMethod })}>Mark delivered</LoadingButton>
                </div>
              </div>
            ) : null}
            {allowEdit && fulfillmentType(selected) === "pickup" && ["accepted", "preparing", "ready_for_pickup"].includes(selected.status) ? (
              <div className="rounded-box border border-base-300 bg-base-200/50 p-3">
                <div className="mb-2 text-sm font-semibold">Settle pickup</div>
                <div className="grid gap-2 md:grid-cols-[1fr_auto]">
                  <select className="select select-bordered select-sm" value={deliverMethod} onChange={(event) => setDeliverMethod(event.target.value)}>
                    <option value="cash_on_delivery">Cash at pickup</option>
                    <option value="online_transfer_on_delivery">Online transfer at pickup</option>
                  </select>
                  <LoadingButton className="btn btn-success btn-sm" disabled={busy || isOrderBusy(selected)} loading={isActionPending?.(actionKey(selected, "picked_up"))} loadingText="Saving" onClick={() => runAction(selected, "picked_up", { payment_method: deliverMethod })}>Mark picked up</LoadingButton>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>

      <Modal open={Boolean(riderModal)} title={riderModal?.id ? "Edit rider" : "Add rider"} onClose={() => setRiderModal(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={saveRider}>
          <label className="form-control w-full"><span className="label-text">Name</span><input className="input input-bordered w-full" name="name" required defaultValue={riderModal?.name || ""} /></label>
          <label className="form-control w-full"><span className="label-text">Phone</span><input className="input input-bordered w-full" name="phone" defaultValue={riderModal?.phone || ""} /></label>
          <label className="form-control w-full"><span className="label-text">Vehicle</span><input className="input input-bordered w-full" name="vehicle" defaultValue={riderModal?.vehicle || ""} /></label>
          <label className="form-control w-full"><span className="label-text">Notes</span><textarea className="textarea textarea-bordered min-h-20 w-full" name="notes" defaultValue={riderModal?.notes || ""} /></label>
          <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3"><input className="checkbox checkbox-primary" name="is_active" type="checkbox" defaultChecked={Number(riderModal?.is_active ?? 1) !== 0} /><span className="label-text">Active</span></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setRiderModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("riders:save")} loadingText="Saving" type="submit">Save rider</LoadingButton></div>
        </form>
      </Modal>

      <Modal open={cancelledModalOpen} title="Cancelled orders" onClose={() => setCancelledModalOpen(false)} size="max-w-2xl">
        {cancelledOrdersLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-sm text-base-content/60"><span className="loading loading-spinner loading-sm" />Loading cancelled orders...</div>
        ) : cancelledOrders.length ? (
          <div className="grid gap-2">
            {cancelledOrders.map((order) => (
              <div className="rounded-box border border-base-300 p-3" key={order.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 text-left">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">#{order.order_code}</span>
                      <span className={`badge badge-sm ${fulfillmentType(order) === "pickup" ? "badge-secondary" : "badge-outline"}`}>{fulfillmentType(order) === "pickup" ? "Pickup" : "Delivery"}</span>
                    </div>
                    <div className="mt-1 text-sm text-base-content/65">{order.customer_name} · {order.customer_phone}</div>
                    <div className="mt-1 text-xs text-base-content/55">{formatRs(order.grand_total)} · Cancelled {clockTime(order.updated_at || order.created_at)}</div>
                    {order.rejection_reason ? <div className="mt-2 text-xs text-error">{order.rejection_reason}</div> : null}
                  </div>
                  {allowEdit ? <LoadingButton className="btn btn-primary btn-xs shrink-0" disabled={busy || isOrderBusy(order)} loading={isActionPending?.(actionKey(order, "uncancel"))} loadingText="Restoring" onClick={() => runAction(order, "uncancel")}><IconRefresh size={14} stroke={1.8} />Restore</LoadingButton> : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-box border border-dashed border-base-300 p-6 text-center text-sm text-base-content/55">No cancelled orders found.</div>
        )}
      </Modal>

      <ReceiptPrintModal open={Boolean(receipt)} receipt={receipt} onClose={() => setReceipt(null)} flash={flash} />
    </div>
  );
}
