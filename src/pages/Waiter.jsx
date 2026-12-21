import { useCallback, useEffect, useMemo, useState } from "react";
import { IconArrowLeft, IconBellRinging, IconChefHat, IconMinus, IconPlus, IconReceipt, IconSearch, IconSend, IconX } from "@tabler/icons-react";

const number = (value) => Number(value || 0);

export function WaiterPage({ request, flash, formatRs, isActionPending }) {
  const [overview, setOverview] = useState({ tables: [], openTableOrders: [], products: [], deals: [] });
  const [selectedTable, setSelectedTable] = useState(null);
  const [view, setView] = useState("tables");
  const [cart, setCart] = useState([]);
  const [orderNote, setOrderNote] = useState("");
  const [search, setSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    try { const result = await request("/api/waiter/overview", null, "GET", "waiter:overview"); setOverview(result); return result; }
    catch (error) { flash(error.message, true); }
  }, []);

  useEffect(() => {
    refresh();
    const timer = window.setInterval(refresh, 15000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const activeOrder = selectedTable?.open_sale_id
    ? overview.openTableOrders.find((order) => Number(order.id) === Number(selectedTable.open_sale_id))
    : null;

  function openTable(table) {
    const order = overview.openTableOrders.find((item) => Number(item.id) === Number(table.open_sale_id));
    setSelectedTable(table);
    setOrderNote(order?.note || "");
    setCart((order?.items || []).map((item) => ({
      ...(item.deal_id ? { type: "deal", deal_id: item.deal_id } : { product_id: item.product_id }),
      name: item.product_name,
      quantity: number(item.quantity) || 1,
      price: number(item.unit_price),
      discount: number(item.discount),
      unit_multiplier: number(item.unit_multiplier) || 1,
      note: item.note || ""
    })));
  }

  function addItem(item, deal = false) {
    const id = deal ? item.id : item.id;
    setCart((current) => {
      const found = current.findIndex((line) => deal ? line.type === "deal" && Number(line.deal_id) === Number(id) : !line.type && Number(line.product_id) === Number(id));
      if (found >= 0) return current.map((line, index) => index === found ? { ...line, quantity: number(line.quantity) + 1 } : line);
      return [...current, deal
        ? { type: "deal", deal_id: id, name: item.name, price: number(item.sale_price), quantity: 1, discount: 0, note: "" }
        : { product_id: id, name: item.name, price: number(item.sale_price), quantity: 1, unit_multiplier: number(item.sale_unit_size) || 1, discount: 0, note: "" }];
    });
  }

  function changeQuantity(index, delta) {
    setCart((current) => current.map((line, i) => i !== index ? line : { ...line, quantity: number(line.quantity) + delta }).filter((line) => number(line.quantity) > 0));
  }

  const visibleProducts = useMemo(() => overview.products.filter((item) => `${item.name} ${item.barcode || ""}`.toLowerCase().includes(search.toLowerCase())), [overview.products, search]);
  const visibleDeals = useMemo(() => overview.deals.filter((item) => `${item.name} ${item.serial_number || item.serialNumber || ""}`.toLowerCase().includes(search.toLowerCase())), [overview.deals, search]);
  const total = cart.reduce((sum, line) => sum + Math.max(0, number(line.price) * number(line.quantity) - number(line.discount)), 0);

  async function sendOrder() {
    if (!selectedTable || !cart.length) return;
    setSaving(true);
    try {
      const result = await request("/api/waiter/orders", {
        sale_id: selectedTable.open_sale_id || undefined,
        table_id: selectedTable.id,
        items: cart.map(({ type, deal_id, product_id, quantity, discount, unit_multiplier, note }) => ({ type, deal_id, product_id, quantity, discount, unit_multiplier, note })),
        note: orderNote
      }, "POST", "waiter:send-order");
      const updated = await refresh();
      if (!updated) return;
      setOverview(updated);
      const nextTable = updated.tables.find((table) => Number(table.id) === Number(selectedTable.id)) || null;
      setSelectedTable(nextTable);
      const nextOrder = updated.openTableOrders.find((order) => Number(order.id) === Number(nextTable?.open_sale_id));
      setCart((nextOrder?.items || []).map((item) => ({
        ...(item.deal_id ? { type: "deal", deal_id: item.deal_id } : { product_id: item.product_id }),
        name: item.product_name,
        quantity: number(item.quantity) || 1,
        price: number(item.unit_price),
        discount: number(item.discount),
        unit_multiplier: number(item.unit_multiplier) || 1,
        note: item.note || ""
      })));
      setOrderNote(nextOrder?.note || "");
      flash(result.saleId ? "Order sent to kitchen." : "Order updated and sent to kitchen.");
    } catch (error) { flash(error.message, true); }
    finally { setSaving(false); }
  }

  async function requestService(type) {
    try {
      const result = await request("/api/waiter/service-request", { table_id: selectedTable.id, type }, "POST", `waiter:${type}:${selectedTable.id}`);
      setOverview((current) => ({ ...current, ...result, products: current.products, deals: current.deals, openTableOrders: current.openTableOrders }));
      const updatedTable = result.tables.find((table) => Number(table.id) === Number(selectedTable.id));
      if (updatedTable) setSelectedTable(updatedTable);
      flash(result.message || "Request sent.");
    } catch (error) { flash(error.message, true); }
  }

  async function markTableAvailable() {
    if ((!selectedTable?.open_sale_id && Number(selectedTable?.waiter_release_required) !== 1) || selectedTable.guest_left) return;
    try {
      const result = await request("/api/waiter/table-available", { table_id: selectedTable.id }, "POST", `waiter:table-available:${selectedTable.id}`);
      setOverview((current) => ({ ...current, ...result, products: current.products, deals: current.deals }));
      const updatedTable = result.tables.find((table) => Number(table.id) === Number(selectedTable.id));
      if (updatedTable) setSelectedTable(updatedTable);
      flash(selectedTable.waiter_release_required ? "Table confirmed available." : "Table marked available. Its open bill remains with the cashier.");
    } catch (error) { flash(error.message, true); }
  }

  if (selectedTable && Number(selectedTable.waiter_release_required) === 1) return <div className="mx-auto max-w-2xl space-y-4"><div className="flex items-center gap-3"><button className="btn btn-ghost btn-sm" onClick={() => setSelectedTable(null)}><IconArrowLeft size={17} />Tables</button><div><h1 className="text-xl font-semibold">{selectedTable.name}</h1><p className="text-sm text-base-content/60">Cashier checkout is complete. Confirm when the guests have left and the table is ready.</p></div></div><div className="alert border border-warning/40 bg-warning/10">This table stays unavailable until you confirm it is free.</div><button className="btn btn-success" onClick={markTableAvailable}>Confirm table is free</button></div>;

  if (selectedTable && Number(selectedTable.guest_left) === 1) return <div className="mx-auto max-w-3xl space-y-4"><div className="flex items-center gap-3"><button className="btn btn-ghost btn-sm" onClick={() => setSelectedTable(null)}><IconArrowLeft size={17} />Tables</button><div><h1 className="text-xl font-semibold">{selectedTable.name} · Available</h1><p className="text-sm text-base-content/60">The existing bill stays open for cashier checkout. No new order can be started on this table yet.</p></div></div><div className="alert border border-success/40 bg-success/10">Guests have left. The cashier can still review or edit the open bill, print its receipt, and complete checkout.</div>{activeOrder ? <section className="card border border-base-300 bg-base-100"><div className="card-body"><div className="flex items-center justify-between"><h2 className="card-title text-base">Open bill {activeOrder.invoice_no}</h2><span className="font-semibold">{formatRs(activeOrder.balance_amount || activeOrder.grand_total)}</span></div><div className="divide-y divide-base-300">{(activeOrder.items || []).map((item, index) => <div className="flex justify-between gap-3 py-2 text-sm" key={`${item.id || item.product_id}-${index}`}><span>{item.quantity} × {item.product_name}{item.note ? <span className="block text-xs text-base-content/55">{item.note}</span> : null}</span><span>{formatRs(item.line_total)}</span></div>)}</div><button className="btn btn-warning btn-sm self-start" onClick={() => requestService("bill")}><IconReceipt size={16} />{Number(selectedTable.bill_requested) ? "Request bill again" : "Request bill"}</button></div></section> : null}</div>;

  if (selectedTable) return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><button className="btn btn-ghost btn-sm" onClick={() => setSelectedTable(null)}><IconArrowLeft size={17} />Tables</button><div><h1 className="text-xl font-semibold">{selectedTable.name}</h1><p className="text-sm text-base-content/60">{activeOrder ? `Open order ${activeOrder.invoice_no}` : "New table order"} · payment is handled by the cashier</p></div></div>
        <div className="flex flex-wrap gap-2"><button className={`btn btn-sm ${Number(selectedTable.help_requested) ? "btn-error" : "btn-outline"}`} onClick={() => requestService("help")}><IconBellRinging size={16} />{Number(selectedTable.help_requested) ? "Assistance requested" : "Request assistance"}</button><button className={`btn btn-sm ${Number(selectedTable.bill_requested) ? "btn-warning" : "btn-outline"}`} onClick={() => requestService("bill")}><IconReceipt size={16} />{Number(selectedTable.bill_requested) ? "Bill requested" : "Request bill"}</button>{activeOrder && !Number(selectedTable.guest_left) ? <button className="btn btn-success btn-sm" onClick={markTableAvailable}>Mark table available</button> : null}</div>
      </div>
      {(Number(selectedTable.help_requested) || Number(selectedTable.bill_requested)) ? <div className="alert border border-warning/40 bg-warning/10 py-3"><IconBellRinging size={18} /><span>{Number(selectedTable.bill_requested) ? "The cashier has been notified that this table is requesting the bill." : "The team has been notified that this table needs assistance."}</span></div> : null}
      {Number(selectedTable.guest_left) ? <div className="alert border border-success/40 bg-success/10 py-3"><span>The table is marked available for staff. Its existing bill is still open; another order cannot be started until the cashier closes it.</span></div> : null}
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(320px,0.8fr)]">
        <section className="card border border-base-300 bg-base-100"><div className="card-body gap-3 p-4"><label className="input input-bordered flex items-center gap-2"><IconSearch size={16} /><input className="grow" placeholder="Search menu or scan barcode" value={search} onChange={(event) => setSearch(event.target.value)} /></label><div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{visibleProducts.map((item) => <button key={`p-${item.id}`} className="rounded-box border border-base-300 p-3 text-left hover:border-primary" onClick={() => addItem(item)}><span className="block font-semibold">{item.name}</span><span className="mt-1 block text-sm text-base-content/60">{formatRs(item.sale_price)}{item.barcode ? ` · ${item.barcode}` : ""}</span></button>)}{visibleDeals.map((item) => <button key={`d-${item.id}`} className="rounded-box border border-secondary/40 bg-secondary/5 p-3 text-left hover:border-secondary" onClick={() => addItem(item, true)}><span className="block font-semibold">Deal · {item.name}</span><span className="mt-1 block text-sm text-base-content/60">{formatRs(item.sale_price)}</span></button>)}</div>{!visibleProducts.length && !visibleDeals.length ? <p className="py-6 text-center text-sm text-base-content/55">No matching menu items.</p> : null}</div></section>
        <section className="card border border-base-300 bg-base-100"><div className="card-body gap-3 p-4"><div className="flex items-center justify-between"><h2 className="card-title text-base">Review order</h2><span className="badge badge-ghost">{cart.length} items</span></div><div className="max-h-[48vh] space-y-2 overflow-auto">{cart.map((line, index) => <div className="rounded-box border border-base-300 p-3" key={`${line.type || "product"}-${line.product_id || line.deal_id}-${index}`}><div className="flex items-start justify-between gap-2"><div><div className="font-medium">{line.name}</div><div className="text-xs text-base-content/55">{formatRs(line.price)} each</div></div><button className="btn btn-ghost btn-xs" aria-label="Remove item" onClick={() => changeQuantity(index, -number(line.quantity))}><IconX size={15} /></button></div><div className="mt-2 flex items-center gap-2"><button className="btn btn-square btn-xs" onClick={() => changeQuantity(index, -1)}><IconMinus size={14} /></button><span className="min-w-8 text-center">{line.quantity}</span><button className="btn btn-square btn-xs" onClick={() => changeQuantity(index, 1)}><IconPlus size={14} /></button><span className="ml-auto font-semibold">{formatRs(line.price * line.quantity - number(line.discount))}</span></div><input className="input input-bordered input-xs mt-2 w-full" placeholder="Item note (optional)" value={line.note} onChange={(event) => setCart((current) => current.map((item, i) => i === index ? { ...item, note: event.target.value } : item))} /></div>)}{!cart.length ? <p className="py-8 text-center text-sm text-base-content/55">Choose menu items to start this order.</p> : null}</div><textarea className="textarea textarea-bordered" placeholder="Order note (optional)" value={orderNote} onChange={(event) => setOrderNote(event.target.value)} /><div className="flex items-center justify-between border-t border-base-300 pt-3"><span className="font-semibold">Running total</span><span className="text-lg font-bold">{formatRs(total)}</span></div><button className="btn btn-primary" disabled={!cart.length || saving} onClick={sendOrder}>{saving ? <span className="loading loading-spinner loading-xs" /> : <IconSend size={16} />} {activeOrder ? "Update order" : "Send order to kitchen"}</button></div></section>
      </div>
    </div>
  );

  if (view === "menu") return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><button className="btn btn-ghost btn-sm" onClick={() => setView("tables")}><IconArrowLeft size={17} />Tables</button><div><h1 className="text-xl font-semibold">Menu</h1><p className="text-sm text-base-content/60">Browse products, prices, and enabled deals.</p></div></div></div><label className="input input-bordered flex w-full max-w-xl items-center gap-2"><IconSearch size={16} /><input className="grow" placeholder="Search menu or barcode" value={search} onChange={(event) => setSearch(event.target.value)} /></label><section><h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-base-content/55">Products</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{visibleProducts.map((item) => <article key={`menu-product-${item.id}`} className="rounded-box border border-base-300 bg-base-100 p-4"><h3 className="font-semibold">{item.name}</h3><p className="mt-1 text-sm text-base-content/55">{item.category_name || "Menu item"}{item.barcode ? ` · ${item.barcode}` : ""}</p>{item.online_description ? <p className="mt-2 text-sm text-base-content/70">{item.online_description}</p> : null}<p className="mt-3 font-bold">{formatRs(item.sale_price)}</p></article>)}</div>{!visibleProducts.length ? <p className="rounded-box border border-dashed border-base-300 p-5 text-sm text-base-content/55">No matching products.</p> : null}</section><section><h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-base-content/55">Deals</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{visibleDeals.map((item) => <article key={`menu-deal-${item.id}`} className="rounded-box border border-secondary/40 bg-secondary/5 p-4"><h3 className="font-semibold">{item.name}</h3>{item.description ? <p className="mt-2 text-sm text-base-content/70">{item.description}</p> : null}<p className="mt-3 font-bold">{formatRs(item.sale_price)}</p></article>)}</div>{!visibleDeals.length ? <p className="rounded-box border border-dashed border-base-300 p-5 text-sm text-base-content/55">No enabled deals match your search.</p> : null}</section></div>;

  return <div className="space-y-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-xl font-semibold">Waiter tables</h1><p className="text-sm text-base-content/60">Tables for your selected branch. An open bill blocks a new order on the same table.</p></div><button className="btn btn-outline btn-sm" onClick={() => { setSearch(""); setView("menu"); }}>Browse menu</button></div><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">{overview.tables.filter((table) => Number(table.is_active) !== 0).map((table) => { const occupied = Boolean(table.open_sale_id); const guestLeft = Number(table.guest_left) === 1; const releasePending = Number(table.waiter_release_required) === 1; const blocked = table.status !== "available" && !occupied && !releasePending; const attention = Boolean(Number(table.help_requested) || Number(table.bill_requested)); return <button key={table.id} className={`rounded-box border p-4 text-left shadow-sm ${attention ? "border-error bg-error/5" : guestLeft ? "border-success/50 bg-success/5" : occupied || releasePending ? "border-warning bg-warning/5" : blocked ? "border-base-300 bg-base-200" : "border-success/40 bg-success/5"}`} disabled={blocked} onClick={() => openTable(table)}><div className="flex items-start justify-between gap-2"><div><div className="text-lg font-semibold">{table.name}</div><div className="text-xs text-base-content/55">{table.seats} seats</div></div><span className={`badge ${guestLeft ? "badge-success" : occupied || releasePending ? "badge-warning" : blocked ? "badge-ghost" : "badge-success"}`}>{releasePending ? "Confirm table free" : guestLeft ? "Available · bill open" : occupied ? "Occupied" : blocked ? "Unavailable" : "Available"}</span></div>{occupied ? <div className="mt-4"><div className="font-medium">{table.open_invoice_no}</div><div className="text-sm text-base-content/60">{formatRs(table.open_grand_total)} · {guestLeft ? "Cashier checkout pending" : activeStatus(table.open_sale_id, overview.openTableOrders)}</div></div> : <div className="mt-4 text-sm text-base-content/55">{releasePending ? "Bill settled · waiter confirmation needed" : blocked ? "Unavailable" : "Tap to start an order"}</div>}{attention ? <div className="mt-3 flex flex-wrap gap-1">{Number(table.help_requested) ? <span className="badge badge-error badge-sm">Assistance requested</span> : null}{Number(table.bill_requested) ? <span className="badge badge-warning badge-sm">Bill requested</span> : null}</div> : null}</button>; })}</div>{!overview.tables.length ? <div className="rounded-box border border-dashed border-base-300 p-8 text-center text-sm text-base-content/55">No tables are configured for this branch.</div> : null}<div className="flex items-center gap-2 text-xs text-base-content/50"><IconChefHat size={15} />Orders stay open for cashier payment and receipt.</div></div>;
}

function activeStatus(saleId, orders) {
  const order = orders.find((item) => Number(item.id) === Number(saleId));
  return order?.order_status === "open" ? "Open order" : "";
}
