import { useState } from "react";
import { Modal } from "../components/Modal";
import { Table } from "../components/Table";
import { LoadingButton } from "../components/LoadingButton";
import { ReceiptPrintModal } from "../components/ReceiptPrintModal";
import { cents } from "../lib/money";
import { canEdit } from "../lib/permissions";

export function Sales({ data, request, flash, receipt, setReceipt, navigate, setSaleForReturn, isActionPending, user }) {
  const [showReceipt, setShowReceipt] = useState(false);
  const statusClass = {
    "No returns": "badge-ghost",
    "Partially returned": "badge-warning",
    "Fully returned": "badge-error"
  };
  const allowReturns = canEdit(user, "returns");

  async function reprint(id) {
    try {
      const result = await request(`/api/receipt?id=${id}`, null, "GET", `sales:receipt:${id}`);
      setReceipt({ text: result.receipt?.text || "", data: result.receiptData });
      setShowReceipt(true);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function loadReturn(id) {
    try {
      setSaleForReturn(await request(`/api/sale?id=${id}`, null, "GET", `sales:return-load:${id}`));
      navigate("/returns");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100 shadow"><div className="card-body">
        <h2 className="card-title">Completed sales</h2>
        <Table
          resource="sales"
          searchPlaceholder="Search sales"
          filterDefs={[
            { key: "payment_status", label: "All payment statuses", options: ["paid", "partial", "unpaid"].map((status) => ({ value: status, label: status })) },
            { key: "from", label: "From date", type: "date" },
            { key: "to", label: "To date", type: "date" }
          ]}
          columns={["invoice_no", "created_at", "order_type", "customer_name", "grand_total", "refunded_amount", "net_total", "payment_status", "return_status"]}
          currencySymbol={data.settings.currency_symbol}
          renderCell={(sale, col, value) => col === "return_status" ? <span className={`badge badge-sm ${statusClass[sale.return_status] || "badge-ghost"}`}>{value}</span> : value}
          renderActions={(sale) => (
          <>
            <LoadingButton className="btn btn-primary btn-sm" loading={isActionPending?.(`sales:receipt:${sale.id}`)} loadingText="Loading" onClick={() => reprint(sale.id)}>Receipt</LoadingButton>{" "}
            {allowReturns ? <LoadingButton className="btn btn-secondary btn-sm" disabled={sale.return_status === "Fully returned"} loading={isActionPending?.(`sales:return-load:${sale.id}`)} loadingText="Loading" onClick={() => loadReturn(sale.id)}>Return</LoadingButton> : null}
          </>
          )}
        />
      </div></div>
      <ReceiptPrintModal open={showReceipt && Boolean(receipt)} receipt={receipt} onClose={() => setShowReceipt(false)} flash={flash} />
    </div>
  );
}

export function Returns({ data, request, flash, setData, saleForReturn, setSaleForReturn, purchaseForReturn, setPurchaseForReturn, isActionPending, user }) {
  const [tab, setTab] = useState("sales");
  const [modal, setModal] = useState(null);
  const allowEdit = canEdit(user, "returns");

  async function saveSaleReturn(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const items = saleForReturn.items.map((item) => ({ sale_item_id: item.id, quantity: Number(form.get(`ret_${item.id}`) || 0) })).filter((item) => item.quantity > 0);
    try {
      setData(await request("/api/sale-return", { sale_id: saleForReturn.id, refund_method: form.get("refundMethod"), note: form.get("returnNote"), items }, "POST", "returns:sale-save"));
      setSaleForReturn(null);
      setModal(null);
      flash("Sale return saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function savePurchaseReturn(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const items = purchaseForReturn.items.map((item) => ({ purchase_item_id: item.id, quantity: Number(form.get(`pret_${item.id}`) || 0) })).filter((item) => item.quantity > 0);
    try {
      setData(await request("/api/purchase-return", { purchase_id: purchaseForReturn.id, refund_method: form.get("purchaseRefundMethod"), note: form.get("purchaseReturnNote"), items }, "POST", "returns:purchase-save"));
      setPurchaseForReturn(null);
      setModal(null);
      flash("Purchase return saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="tabs tabs-border">
            <button role="tab" className={`tab ${tab === "sales" ? "tab-active" : ""}`} onClick={() => setTab("sales")}>Sale returns</button>
            <button role="tab" className={`tab ${tab === "purchases" ? "tab-active" : ""}`} onClick={() => setTab("purchases")}>Purchase returns</button>
          </div>
          {allowEdit ? <button className="btn btn-primary btn-sm" disabled={tab === "sales" ? !saleForReturn : !purchaseForReturn} onClick={() => setModal(tab)}>
            {tab === "sales" ? "Process sale return" : "Process purchase return"}
          </button> : null}
        </div>
      </div>

      {tab === "sales" ? (
        <section className="card border border-base-300 bg-base-100"><div className="card-body"><h2 className="card-title text-base">Sale Return History</h2><Table resource="sale-returns" searchPlaceholder="Search sale returns" filterDefs={[
          { key: "method", label: "All methods", options: [{ value: "cash", label: "Cash" }, { value: "customer_account", label: "Customer account" }] },
          { key: "from", label: "From date", type: "date" },
          { key: "to", label: "To date", type: "date" }
        ]} columns={["return_no", "invoice_no", "created_at", "refund_method", "refund_amount"]} currencySymbol={data.settings.currency_symbol} /></div></section>
      ) : (
        <section className="card border border-base-300 bg-base-100"><div className="card-body"><h2 className="card-title text-base">Purchase Return History</h2><Table resource="purchase-returns" searchPlaceholder="Search purchase returns" filterDefs={[
          { key: "method", label: "All methods", options: [{ value: "cash", label: "Cash refund" }, { value: "supplier_account", label: "Supplier account" }] },
          { key: "from", label: "From date", type: "date" },
          { key: "to", label: "To date", type: "date" }
        ]} columns={["return_no", "purchase_no", "created_at", "refund_method", "refund_amount"]} currencySymbol={data.settings.currency_symbol} /></div></section>
      )}

      {!saleForReturn && tab === "sales" ? <div className="alert">Choose a sale from Sales History to create a return.</div> : null}
      {!purchaseForReturn && tab === "purchases" ? <div className="alert">Choose a purchase from Purchases to create a return.</div> : null}

      {saleForReturn ? <Modal open={modal === "sales"} title="Sale return" onClose={() => setModal(null)} size="max-w-2xl">
        <form className="grid gap-3" onSubmit={saveSaleReturn}>
              <p>Invoice <strong>{saleForReturn.invoice_no}</strong></p>
              {saleForReturn.items.map((item) => <label className="form-control w-full" key={item.id}><span className="label-text">{item.product_name} sold {item.quantity}, returned {item.returned_quantity}</span><input className="input input-bordered w-full" name={`ret_${item.id}`} type="number" min="0" max={item.quantity - item.returned_quantity} step="0.01" defaultValue="0" /></label>)}
              <label className="form-control w-full"><span className="label-text">Refund method</span><select className="select select-bordered w-full" name="refundMethod"><option value="cash">Cash</option><option value="customer_account">Customer account</option></select></label>
              <label className="form-control w-full"><span className="label-text">Note</span><input className="input input-bordered w-full" name="returnNote" /></label>
              <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("returns:sale-save")} loadingText="Saving" type="submit">Save sale return</LoadingButton></div>
            </form>
      </Modal> : null}

      {purchaseForReturn ? <Modal open={modal === "purchases"} title="Purchase return" onClose={() => setModal(null)} size="max-w-2xl">
        <form className="grid gap-3" onSubmit={savePurchaseReturn}>
              <p>Purchase <strong>{purchaseForReturn.purchase_no}</strong></p>
              {purchaseForReturn.items.map((item) => <label className="form-control w-full" key={item.id}><span className="label-text">{item.product_name} purchased {item.quantity}, returned {item.returned_quantity}</span><input className="input input-bordered w-full" name={`pret_${item.id}`} type="number" min="0" max={item.quantity - item.returned_quantity} step="0.01" defaultValue="0" /></label>)}
              <label className="form-control w-full"><span className="label-text">Refund method</span><select className="select select-bordered w-full" name="purchaseRefundMethod"><option value="cash">Cash refund</option><option value="supplier_account">Supplier account adjustment</option></select></label>
              <label className="form-control w-full"><span className="label-text">Note</span><input className="input input-bordered w-full" name="purchaseReturnNote" /></label>
              <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("returns:purchase-save")} loadingText="Saving" type="submit">Save purchase return</LoadingButton></div>
            </form>
      </Modal> : null}
    </div>
  );
}

export function Purchases({ data, request, flash, setData, navigate, setPurchaseForReturn, formatRs, isActionPending, user }) {
  const [cart, setCart] = useState([]);
  const [form, setForm] = useState({});
  const [tab, setTab] = useState("history");
  const [modal, setModal] = useState(false);
  const products = (data.products || []).filter((product) => Number(product.is_active) !== 0);
  const purchasableProducts = products.filter((product) => Number(product.component_count || 0) === 0);
  const suppliers = data.suppliers || [];
  const receiveLocations = (data.stockLocations || []).filter((location) => Number(location.is_sellable) !== 0);
  const purchases = data.purchases || [];
  const allowEdit = canEdit(user, "purchases");
  const allowReturns = canEdit(user, "returns");

  function addPurchaseItem() {
    const product = purchasableProducts.find((p) => p.id === Number(form.buyProduct));
    if (!product) return;
    setCart([...cart, { product_id: product.id, name: product.name, quantity: Number(form.buyQty || 1), unit_cost: cents(form.buyCost) || product.purchase_price }]);
  }

  async function savePurchase() {
    try {
      setData(await request("/api/purchases", { supplier_id: form.supplier_id, location_id: form.location_id, discount: cents(form.discount), paid_amount: cents(form.paid), note: form.note, items: cart }, "POST", "purchases:save"));
      setCart([]);
      setForm({});
      setModal(false);
      flash("Purchase saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function loadPurchaseReturn(id) {
    try {
      setPurchaseForReturn(await request(`/api/purchase?id=${id}`, null, "GET", `purchases:return-load:${id}`));
      navigate("/returns");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="tabs tabs-border">
            <button role="tab" className={`tab ${tab === "history" ? "tab-active" : ""}`} onClick={() => setTab("history")}>Purchase history</button>
            <button role="tab" className={`tab ${tab === "draft" ? "tab-active" : ""}`} onClick={() => setTab("draft")}>Current draft</button>
          </div>
          {allowEdit ? <button className="btn btn-primary btn-sm" onClick={() => setModal(true)}>New purchase</button> : null}
        </div>
      </div>

      {tab === "history" ? (
        <section className="card border border-base-300 bg-base-100"><div className="card-body"><h2 className="card-title text-base">Purchase History</h2><Table resource="purchases" searchPlaceholder="Search purchases" filterDefs={[
          { key: "payment_status", label: "All payment statuses", options: ["paid", "partial", "unpaid"].map((status) => ({ value: status, label: status })) },
          { key: "from", label: "From date", type: "date" },
          { key: "to", label: "To date", type: "date" }
        ]} columns={["purchase_no", "supplier_name", "created_at", "grand_total", "paid_amount", "balance_amount", "payment_status"]} currencySymbol={data.settings.currency_symbol} renderActions={(purchase) => allowReturns ? <LoadingButton className="btn btn-secondary btn-xs" loading={isActionPending?.(`purchases:return-load:${purchase.id}`)} loadingText="Loading" onClick={() => loadPurchaseReturn(purchase.id)}>Return</LoadingButton> : null} /></div></section>
      ) : (
        <section className="card border border-base-300 bg-base-100"><div className="card-body"><h2 className="card-title text-base">Current draft</h2>{!cart.length ? <p className="text-base-content/60">No purchase items in draft.</p> : <div className="overflow-x-auto"><table className="table table-zebra table-sm"><tbody>{cart.map((item, index) => <tr key={`${item.product_id}-${index}`}><td>{item.name}</td><td>{item.quantity}</td><td>{formatRs(item.unit_cost)}</td><td>{formatRs(item.quantity * item.unit_cost)}</td><td><button className="btn btn-error btn-xs" onClick={() => setCart(cart.filter((_, idx) => idx !== index))}>Remove</button></td></tr>)}</tbody></table></div>}</div></section>
      )}

      <Modal open={modal} title="Create purchase" onClose={() => setModal(false)} size="max-w-3xl">
        <div className="grid gap-3">
          <div className="grid gap-2 md:grid-cols-2"><label className="form-control w-full"><span className="label-text">Supplier</span><select className="select select-bordered w-full" value={form.supplier_id || ""} onChange={(event) => setForm({ ...form, supplier_id: event.target.value })}><option value="">Select supplier</option>{suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label className="form-control w-full"><span className="label-text">Receive into</span><select className="select select-bordered w-full" value={form.location_id || ""} onChange={(event) => setForm({ ...form, location_id: event.target.value })}><option value="">Warehouse / default</option>{receiveLocations.map((location) => <option key={location.id} value={location.id}>{location.name}</option>)}</select></label></div>
          <div className="grid items-end gap-2 md:grid-cols-[repeat(3,minmax(120px,1fr))_auto]">
            <label className="form-control w-full"><span className="label-text">Product</span><select className="select select-bordered w-full" value={form.buyProduct || ""} onChange={(event) => setForm({ ...form, buyProduct: event.target.value })}><option value="">Product</option>{purchasableProducts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            <label className="form-control w-full"><span className="label-text">Qty</span><input className="input input-bordered w-full" type="number" step="0.01" value={form.buyQty || ""} onChange={(event) => setForm({ ...form, buyQty: event.target.value })} /></label>
            <label className="form-control w-full"><span className="label-text">Unit cost</span><input className="input input-bordered w-full" type="number" step="0.01" value={form.buyCost || ""} onChange={(event) => setForm({ ...form, buyCost: event.target.value })} /></label>
            <button className="btn btn-primary" type="button" onClick={addPurchaseItem}>Add</button>
          </div>
          {!cart.length ? <p className="text-base-content/60">No purchase items.</p> : <div className="overflow-x-auto"><table className="table table-zebra table-sm"><tbody>{cart.map((item, index) => <tr key={`${item.product_id}-${index}`}><td>{item.name}</td><td>{item.quantity}</td><td>{formatRs(item.unit_cost)}</td><td>{formatRs(item.quantity * item.unit_cost)}</td><td><button className="btn btn-error btn-sm" onClick={() => setCart(cart.filter((_, idx) => idx !== index))}>Remove</button></td></tr>)}</tbody></table></div>}
          <label className="form-control w-full"><span className="label-text">Discount</span><input className="input input-bordered w-full" type="number" step="0.01" value={form.discount || 0} onChange={(event) => setForm({ ...form, discount: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Paid cash</span><input className="input input-bordered w-full" type="number" step="0.01" value={form.paid || 0} onChange={(event) => setForm({ ...form, paid: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Note</span><input className="input input-bordered w-full" value={form.note || ""} onChange={(event) => setForm({ ...form, note: event.target.value })} /></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(false)}>Cancel</button><LoadingButton className="btn btn-primary" disabled={!cart.length} loading={isActionPending?.("purchases:save")} loadingText="Saving" onClick={savePurchase}>Save purchase</LoadingButton></div>
        </div>
      </Modal>
    </div>
  );
}
