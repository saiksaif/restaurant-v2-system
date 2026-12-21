import { useEffect, useState } from "react";
import {
  IconBan,
  IconCash,
  IconCircleCheck,
  IconClock,
  IconEdit,
  IconPencilPlus,
  IconReceipt,
  IconTrash,
} from "@tabler/icons-react";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { ReceiptPrintModal } from "../components/ReceiptPrintModal";
import { cents, formatMinorAmount } from "../lib/money";
import { formatPakistanTime } from "../lib/dateTime";
import { canDelete, canEdit } from "../lib/permissions";

export function TablesPage({ data, request, flash, setData, formatRs, isActionPending, user, navigate }) {
  const [tableModal, setTableModal] = useState(null);
  const [checkoutOrder, setCheckoutOrder] = useState(null);
  const [checkoutMethod, setCheckoutMethod] = useState("cash");
  const [checkoutAmount, setCheckoutAmount] = useState("");
  const [receipt, setReceipt] = useState(null);
  const [tick, setTick] = useState(0);
  const allowEdit = canEdit(user, "tables");
  const allowDelete = canDelete(user, "tables");

  useEffect(() => {
    const interval = window.setInterval(() => setTick((value) => value + 1), 30000);
    return () => window.clearInterval(interval);
  }, []);

  async function saveTable(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    try {
      setData(await request("/api/tables", {
        id: tableModal?.id,
        name: form.get("name"),
        seats: Number(form.get("seats") || 1),
        status: form.get("status"),
        is_active: form.get("is_active") === "on"
      }, "POST", "tables:save"));
      setTableModal(null);
      flash("Table saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function toggleTable(table) {
    try {
      setData(await request("/api/tables", {
        id: table.id,
        name: table.name,
        seats: table.seats,
        status: table.status === "available" ? "unavailable" : "available",
        is_active: Number(table.is_active) !== 0
      }, "POST", `tables:toggle:${table.id}`));
      flash(table.status === "available" ? "Table marked unavailable." : "Table marked available.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteTable(table) {
    if (!window.confirm(`Delete ${table.name}?`)) return;
    try {
      setData(await request("/api/tables/delete", { id: table.id }, "POST", `tables:delete:${table.id}`));
      flash("Table deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function clearServiceRequest(table, type) {
    try {
      setData(await request("/api/tables/service-request", { table_id: table.id, type }, "POST", `tables:clear-${type}:${table.id}`));
      flash(type === "bill" ? "Bill request cleared." : "Assistance request cleared.");
    } catch (err) { flash(err.message, true); }
  }

  async function loadReceipt(order) {
    try {
      const saleId = order.open_sale_id || order.id;
      const result = await request(`/api/receipt?id=${saleId}`, null, "GET", `tables:receipt:${saleId}`);
      setReceipt({ text: result.receipt?.text || "", data: result.receiptData });
    } catch (err) {
      flash(err.message, true);
    }
  }

  function openCheckout(order) {
    setCheckoutOrder(order);
    setCheckoutMethod("cash");
    setCheckoutAmount(formatMinorAmount(order.open_grand_total || order.balance_amount || order.grand_total));
  }

  function editOrder(order) {
    const saleId = order.open_sale_id || order.id;
    if (!saleId) return;
    navigate("/pos", { state: { editSaleId: saleId } });
  }

  async function settleOrder(event) {
    event.preventDefault();
    try {
      const saleId = checkoutOrder.open_sale_id || checkoutOrder.id;
      const amountDue = Number(checkoutOrder.balance_amount || checkoutOrder.open_grand_total || checkoutOrder.grand_total || 0);
      const result = await request("/api/table-order/settle", {
        sale_id: saleId,
        method: checkoutMethod,
        amount: checkoutAmount.trim() ? cents(checkoutAmount) : amountDue
      }, "POST", `tables:settle:${saleId}`);
      setData(result);
      setReceipt({ text: result.receipt?.text || "", data: result.receiptData });
      setCheckoutOrder(null);
      flash("Dine-in order checked out.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function elapsedTime(value) {
    if (!value) return "0m";
    tick;
    const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours ? `${hours}h ${mins}m` : `${mins}m`;
  }

  function OccupiedTimer({ since }) {
    return (
      <div className="inline-grid min-w-24 rounded-box border border-warning/40 bg-base-100/85 px-3 py-2 text-center shadow-sm">
        <span className="flex items-center justify-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-base-content/50"><IconClock size={12} stroke={1.8} />Occupied</span>
        <span className="text-sm font-semibold text-warning-content">{elapsedTime(since)}</span>
      </div>
    );
  }

  function activeOrderCard(order) {
    const label = order.table_name || order.order_label || "Dine-in";
    return (
      <div className="rounded-box border border-warning bg-warning/10 p-4 shadow-sm" key={order.id}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{label}</div>
            <div className="text-xs text-base-content/55">{order.invoice_no}</div>
          </div>
          {Number(order.guest_left) ? <span className="badge badge-success">Table available · bill open</span> : <OccupiedTimer since={order.created_at} />}
        </div>
        <div className="mt-3 grid gap-1 text-sm">
          <div>{formatRs(order.balance_amount || order.grand_total)}</div>
          <div className="text-xs text-base-content/55">Open since {formatPakistanTime(order.created_at)}</div>
          {order.items?.length ? <div className="mt-2 rounded-box bg-base-100/70 p-2 text-xs"><div className="mb-1 font-semibold">Ordered items</div>{order.items.map((item, index) => <div className="flex justify-between gap-2" key={`${item.id || item.product_id}-${index}`}><span>{item.quantity} × {item.product_name}</span><span>{formatRs(item.line_total)}</span></div>)}</div> : null}
        </div>
        <div className="mt-4 flex flex-wrap justify-end gap-1">
          <LoadingButton className="btn btn-outline btn-xs" loading={isActionPending?.(`tables:receipt:${order.open_sale_id || order.id}`)} loadingText="Loading" onClick={() => loadReceipt(order)}><IconReceipt size={14} stroke={1.8} />Receipt</LoadingButton>
          {allowEdit ? <button className="btn btn-secondary btn-xs" onClick={() => editOrder(order)}><IconPencilPlus size={14} stroke={1.8} />Edit order</button> : null}
          {allowEdit ? <button className="btn btn-primary btn-xs" onClick={() => openCheckout(order)}><IconCash size={14} stroke={1.8} />Checkout</button> : null}
        </div>
      </div>
    );
  }

  function tableCard(table) {
    const occupied = Boolean(table.open_sale_id);
    const guestLeft = Number(table.guest_left) === 1;
    const manuallyUnavailable = table.status !== "available";
    const stateClass = guestLeft
      ? "border-success/50 bg-success/10"
      : occupied
      ? "border-warning bg-warning/10"
      : manuallyUnavailable
        ? "border-error/50 bg-error/10"
        : "border-success/50 bg-success/10";
    const badgeClass = guestLeft ? "badge-success" : occupied ? "badge-warning" : manuallyUnavailable ? "badge-error" : "badge-success";
    const statusLabel = guestLeft ? "Available · bill open" : occupied ? "Occupied" : manuallyUnavailable ? "Unavailable" : "Available";
    return (
      <div className={`grid min-h-44 rounded-box border p-4 shadow-sm ${stateClass}`} key={table.id}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-lg font-semibold">{table.name}</div>
            <div className="text-xs text-base-content/55">{table.seats} seats</div>
          </div>
          {occupied && !guestLeft ? <OccupiedTimer since={table.occupied_since} /> : <span className={`badge ${badgeClass}`}>{statusLabel}</span>}
        </div>
        <div className="mt-4 grid gap-1 text-sm">
          {occupied ? (
            <>
              <div className="font-medium">{table.open_invoice_no}</div>
              <div>{formatRs(table.open_grand_total)}</div>
              <div className="text-xs text-base-content/55">{guestLeft ? "Guests have left; cashier checkout is still pending." : `Occupied since ${formatPakistanTime(table.occupied_since)}`}</div>
            </>
          ) : (
            <div className="text-base-content/65">{manuallyUnavailable ? "Blocked manually" : "Ready for dine-in"}</div>
          )}
        </div>
        {(Number(table.help_requested) || Number(table.bill_requested)) ? <div className="mt-3 flex flex-wrap gap-2">{Number(table.help_requested) ? <span className="badge badge-error">Assistance requested</span> : null}{Number(table.bill_requested) ? <span className="badge badge-warning">Bill requested</span> : null}</div> : null}
        <div className="mt-4 flex flex-wrap justify-end gap-1 self-end">
          {allowEdit && Number(table.help_requested) ? <button className="btn btn-error btn-xs" onClick={() => clearServiceRequest(table, "help")}>Clear assistance</button> : null}
          {allowEdit && Number(table.bill_requested) ? <button className="btn btn-warning btn-xs" onClick={() => clearServiceRequest(table, "bill")}>Clear bill request</button> : null}
          {occupied ? <LoadingButton className="btn btn-outline btn-xs" loading={isActionPending?.(`tables:receipt:${table.open_sale_id || table.id}`)} loadingText="Loading" onClick={() => loadReceipt(table)}><IconReceipt size={14} stroke={1.8} />Receipt</LoadingButton> : null}
          {allowEdit && occupied ? <button className="btn btn-secondary btn-xs" onClick={() => editOrder(table)}><IconPencilPlus size={14} stroke={1.8} />Edit order</button> : null}
          {allowEdit && occupied ? <button className="btn btn-primary btn-xs" onClick={() => openCheckout(table)}><IconCash size={14} stroke={1.8} />Checkout</button> : null}
          {allowEdit ? <button className="btn btn-outline btn-xs" onClick={() => setTableModal(table)}><IconEdit size={14} stroke={1.8} />Edit</button> : null}
          {allowDelete && !occupied && Number(table.is_active) !== 0 ? <LoadingButton className="btn btn-error btn-xs" loading={isActionPending?.(`tables:delete:${table.id}`)} loadingText="Deleting" onClick={() => deleteTable(table)}><IconTrash size={14} stroke={1.8} />Delete</LoadingButton> : null}
          {allowEdit ? <LoadingButton className={`btn btn-xs ${manuallyUnavailable ? "btn-success" : "btn-warning"}`} loading={isActionPending?.(`tables:toggle:${table.id}`)} loadingText="Saving" onClick={() => toggleTable(table)}>
            {manuallyUnavailable ? <IconCircleCheck size={14} stroke={1.8} /> : <IconBan size={14} stroke={1.8} />}
            {manuallyUnavailable ? "Make available" : "Make unavailable"}
          </LoadingButton> : null}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">Active dine-in orders</h2>
          <p className="text-sm text-base-content/60">Generate receipts or checkout unpaid dine-in orders from here.</p>
        </div>
        {allowEdit ? <button className="btn btn-primary btn-sm" onClick={() => setTableModal({ seats: 4, status: "available", is_active: 1 })}>Add table</button> : null}
      </div>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title text-base">Table dine-in orders</h2>
            <span className="badge badge-ghost">{(data.openTableOrders || []).length}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(data.openTableOrders || []).map(activeOrderCard)}
            {!(data.openTableOrders || []).length ? (
              <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">No active table orders.</div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title text-base">Non-table dine-in orders</h2>
            <span className="badge badge-ghost">{(data.nonTableDineInOrders || []).length}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {(data.nonTableDineInOrders || []).map(activeOrderCard)}
            {!(data.nonTableDineInOrders || []).length ? (
              <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">No active non-table dine-in orders.</div>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body">
          <div className="flex items-center justify-between gap-3">
            <h2 className="card-title text-base">Tables</h2>
            <span className="badge badge-ghost">{(data.tables || []).length}</span>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {(data.tables || []).map(tableCard)}
            {!(data.tables || []).length ? (
              <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">No tables configured.</div>
            ) : null}
          </div>
        </div>
      </section>

      <Modal open={Boolean(tableModal)} title={tableModal?.id ? "Edit table" : "Add table"} onClose={() => setTableModal(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={saveTable}>
          <label className="form-control w-full"><span className="label-text">Table name</span><input className="input input-bordered w-full" name="name" required defaultValue={tableModal?.name || ""} /></label>
          <label className="form-control w-full"><span className="label-text">Seats</span><input className="input input-bordered w-full" name="seats" type="number" min="1" defaultValue={tableModal?.seats || 4} /></label>
          <label className="form-control w-full"><span className="label-text">Manual availability</span><select className="select select-bordered w-full" name="status" defaultValue={tableModal?.status === "available" ? "available" : "unavailable"}><option value="available">Available</option><option value="unavailable">Unavailable</option></select></label>
          <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3"><input className="checkbox checkbox-primary" name="is_active" type="checkbox" defaultChecked={Number(tableModal?.is_active ?? 1) !== 0} /><span className="label-text">Active in POS</span></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setTableModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("tables:save")} loadingText="Saving" type="submit">Save table</LoadingButton></div>
        </form>
      </Modal>

      <Modal open={Boolean(checkoutOrder)} title="Checkout dine-in order" onClose={() => setCheckoutOrder(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={settleOrder}>
          <div className="rounded-box border border-base-300 bg-base-200/60 p-3 text-sm">
            <div className="font-semibold">{checkoutOrder?.table_name || checkoutOrder?.name || checkoutOrder?.order_label || checkoutOrder?.invoice_no}</div>
            <div className="text-base-content/60">{formatRs(checkoutOrder?.open_grand_total || checkoutOrder?.balance_amount || checkoutOrder?.grand_total)}</div>
          </div>
          <label className="form-control w-full"><span className="label-text">Payment method</span><select className="select select-bordered w-full" value={checkoutMethod} onChange={(event) => setCheckoutMethod(event.target.value)}><option value="cash">Cash</option><option value="card">Card</option><option value="customer_account">Account</option></select></label>
          <label className="form-control w-full"><span className="label-text">Amount received</span><input className="input input-bordered w-full" type="text" inputMode="decimal" value={checkoutAmount} onChange={(event) => setCheckoutAmount(event.target.value)} /><span className="label-text-alt text-base-content/55">Leave blank to use the full bill amount. Less than the amount due is not accepted.</span></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setCheckoutOrder(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.(`tables:settle:${checkoutOrder?.open_sale_id || checkoutOrder?.id}`)} loadingText="Settling" type="submit">Checkout</LoadingButton></div>
        </form>
      </Modal>

      <ReceiptPrintModal open={Boolean(receipt)} receipt={receipt} onClose={() => setReceipt(null)} flash={flash} />
    </div>
  );
}
