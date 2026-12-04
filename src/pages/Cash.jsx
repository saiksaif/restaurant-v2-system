import { useState } from "react";
import { Table } from "../components/Table";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { cents } from "../lib/money";
import { canEdit } from "../lib/permissions";

export function Cash({ data, request, flash, setData, formatRs, isActionPending, user }) {
  const [openingCash, setOpeningCash] = useState(0);
  const [move, setMove] = useState({ direction: "in" });
  const [closingCash, setClosingCash] = useState("");
  const [tab, setTab] = useState("ledger");
  const [modal, setModal] = useState(null);
  const allowEdit = canEdit(user, "cash");

  async function submit(path, body, message) {
    try {
      const next = await request(path, body);
      setData(next);
      setModal(null);
      flash(message);
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="tabs tabs-border">
            <button role="tab" className={`tab ${tab === "ledger" ? "tab-active" : ""}`} onClick={() => setTab("ledger")}>Ledger</button>
            <button role="tab" className={`tab ${tab === "status" ? "tab-active" : ""}`} onClick={() => setTab("status")}>Register status</button>
          </div>
          {allowEdit ? <div className="join">
            <button className="btn btn-outline btn-sm join-item" disabled={Boolean(data.session)} onClick={() => setModal("open")}>Open</button>
            <button className="btn btn-primary btn-sm join-item" disabled={!data.session} onClick={() => setModal("move")}>Cash in/out</button>
            <button className="btn btn-warning btn-sm join-item" disabled={!data.session} onClick={() => setModal("close")}>Close</button>
          </div> : null}
        </div>
      </div>

      {tab === "ledger" ? (
        <div className="card border border-base-300 bg-base-100"><div className="card-body"><h2 className="card-title text-base">Cash Ledger</h2><Table resource="cash-ledger" searchPlaceholder="Search cash ledger" filterDefs={[
          { key: "type", label: "All types", options: ["OPENING_CASH", "CLOSING_CASH", "CASH_IN", "CASH_OUT", "SALE_CASH_IN", "SALE_RETURN_CASH_OUT", "PURCHASE_PAYMENT_OUT", "PURCHASE_RETURN_CASH_IN", "CUSTOMER_PAYMENT_IN", "SUPPLIER_PAYMENT_OUT"].map((type) => ({ value: type, label: type.replaceAll("_", " ") })) },
          { key: "direction", label: "All directions", options: [{ value: "in", label: "Cash in" }, { value: "out", label: "Cash out" }] },
          { key: "from", label: "From date", type: "date" },
          { key: "to", label: "To date", type: "date" }
        ]} columns={["created_at", "type", "direction", "amount", "note"]} currencySymbol={data.settings.currency_symbol} /></div></div>
      ) : (
        <div className="card border border-base-300 bg-base-100">
          <div className="card-body">
            <h2 className="card-title text-base">Register status</h2>
            <div className="stats stats-vertical border border-base-300 bg-base-100 shadow-none sm:stats-horizontal">
              <div className="stat">
                <div className="stat-title">State</div>
                <div className="stat-value text-xl">{data.session ? "Open" : "Closed"}</div>
              </div>
              <div className="stat">
                <div className="stat-title">Expected cash</div>
                <div className="stat-value text-xl">{formatRs(data.session?.expected_cash || 0)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <Modal open={modal === "open"} title="Open register" onClose={() => setModal(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); submit("/api/cash/open", { opening_cash: cents(openingCash) }, "Register opened."); }}>
          <label className="form-control w-full"><span className="label-text">Opening cash</span><input className="input input-bordered w-full" type="number" step="0.01" value={openingCash} onChange={(event) => setOpeningCash(event.target.value)} /></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" disabled={Boolean(data.session)} loading={isActionPending?.("POST:/api/cash/open")} loadingText="Opening" type="submit">Open</LoadingButton></div>
        </form>
      </Modal>

      <Modal open={modal === "move"} title="Cash in / out" onClose={() => setModal(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); submit("/api/cash/move", { direction: move.direction, amount: cents(move.amount), note: move.note }, "Cash movement saved."); }}>
          <label className="form-control w-full"><span className="label-text">Direction</span><select className="select select-bordered w-full" value={move.direction} onChange={(event) => setMove({ ...move, direction: event.target.value })}><option value="in">Cash in</option><option value="out">Cash out</option></select></label>
          <label className="form-control w-full"><span className="label-text">Amount</span><input className="input input-bordered w-full" required type="number" step="0.01" value={move.amount || ""} onChange={(event) => setMove({ ...move, amount: event.target.value })} /></label>
          <label className="form-control w-full"><span className="label-text">Reason</span><input className="input input-bordered w-full" required value={move.note || ""} onChange={(event) => setMove({ ...move, note: event.target.value })} /></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-primary" loading={isActionPending?.("POST:/api/cash/move")} loadingText="Saving" type="submit">Record</LoadingButton></div>
        </form>
      </Modal>

      <Modal open={modal === "close"} title="Close register" onClose={() => setModal(null)} size="max-w-md">
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); submit("/api/cash/close", { closing_cash: cents(closingCash) }, "Register closed."); }}>
          <p>Expected cash: <strong>{formatRs(data.session?.expected_cash || 0)}</strong></p>
          <label className="form-control w-full"><span className="label-text">Physical cash counted</span><input className="input input-bordered w-full" required type="number" step="0.01" value={closingCash} onChange={(event) => setClosingCash(event.target.value)} /></label>
          <div className="modal-action"><button className="btn btn-ghost" type="button" onClick={() => setModal(null)}>Cancel</button><LoadingButton className="btn btn-warning" loading={isActionPending?.("POST:/api/cash/close")} loadingText="Closing" type="submit">Close</LoadingButton></div>
        </form>
      </Modal>
    </div>
  );
}
