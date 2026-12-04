import {
  IconAlertTriangle,
  IconChartBar,
  IconClipboardList,
  IconPackageImport,
  IconPlus,
  IconReceipt,
  IconRefresh,
  IconShoppingCart,
  IconTrendingUp,
} from "@tabler/icons-react";
import { Table } from "../components/Table";

export function Dashboard({ data, formatRs, navigate }) {
  const d = data.dashboard || {};
  const recentSales = d.recentSales || data.sales || [];
  const recentMovements = d.recentMovements || data.movements || [];

  return (
    <div className="space-y-3">
      <section className="card border border-base-300 bg-base-100">
        <div className="card-body p-4">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-end">
            <div>
              <div className="badge badge-outline badge-sm mb-2"><IconTrendingUp size={13} stroke={1.8} />Live overview</div>
              <h1 className="text-2xl font-semibold tracking-tight">Today’s operations</h1>
              <p className="mt-1 max-w-2xl text-sm leading-6 text-base-content/60">Track sales, cash, inventory risk, and account balances from one workspace.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button className="btn btn-primary btn-sm" onClick={() => navigate("/pos")}><IconShoppingCart size={15} stroke={1.8} />Open checkout</button>
              <button className="btn btn-outline btn-sm" onClick={() => navigate("/reports")}><IconChartBar size={15} stroke={1.8} />Reports</button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {[
          ["Today sales", formatRs(d.todaySales), "Gross collected today"],
          ["Today returns", formatRs(d.todayReturns), "Refunds processed"],
          ["Receivables", formatRs(d.customerReceivables), "Customer account balance"],
          ["Payables", formatRs(d.supplierPayables), "Supplier account balance"]
        ].map(([label, value, helper]) => (
          <div className="card border border-base-300 bg-base-100 transition-colors hover:bg-base-200/40" key={label}>
            <div className="card-body gap-1 p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-base-content/50">{label}</div>
              <div className="text-2xl font-semibold text-base-content">{value}</div>
              <div className="text-xs text-base-content/55">{helper}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.2fr_.8fr]">
        <div className="card border border-base-300 bg-base-100">
          <div className="card-body p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="card-title text-base"><IconAlertTriangle size={18} stroke={1.8} />Low Stock Watchlist</h2>
              <span className="badge badge-warning badge-sm">{d.lowStockCount ?? d.lowStock?.length ?? 0} items</span>
            </div>
            <Table resource="low-stock" queryParams={{ location: "front" }} columns={["name", "front_stock", "minimum_stock", "unit"]} currencySymbol={data.settings.currency_symbol} />
          </div>
        </div>

        <div className="card border border-base-300 bg-base-100">
          <div className="card-body p-4">
            <h2 className="card-title text-base"><IconClipboardList size={18} stroke={1.8} />Quick Actions</h2>
            <div className="grid gap-2">
              <button className="btn btn-primary btn-sm justify-start" onClick={() => navigate("/pos")}><IconPlus size={15} stroke={1.8} />Start a sale</button>
              <button className="btn btn-outline btn-sm justify-start" onClick={() => navigate("/inventory")}><IconRefresh size={15} stroke={1.8} />Record stock movement</button>
              <button className="btn btn-outline btn-sm justify-start" onClick={() => navigate("/purchases")}><IconPackageImport size={15} stroke={1.8} />Create purchase</button>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-2">
        <div className="card border border-base-300 bg-base-100">
          <div className="card-body p-4">
            <h2 className="card-title text-base"><IconReceipt size={18} stroke={1.8} />Recent Sales</h2>
            {recentSales.length ? (
              <div className="divide-y divide-base-300 rounded-box border border-base-300">
                {recentSales.map((sale) => (
                  <div className="flex items-center justify-between gap-3 px-3 py-2" key={sale.id}>
                    <div className="min-w-0">
                      <div className="font-medium">{sale.invoice_no}</div>
                      <div className="text-xs text-base-content/55">{sale.customer_name || "Walk-in"} · {sale.payment_status}</div>
                    </div>
                    <div className="shrink-0 text-right font-semibold">{formatRs(sale.grand_total)}</div>
                  </div>
                ))}
              </div>
            ) : <p className="text-base-content/60">No sales yet.</p>}
          </div>
        </div>

        <div className="card border border-base-300 bg-base-100">
          <div className="card-body p-4">
            <h2 className="card-title text-base"><IconRefresh size={18} stroke={1.8} />Inventory Activity</h2>
            {recentMovements.length ? (
              <div className="divide-y divide-base-300 rounded-box border border-base-300">
                {recentMovements.map((movement) => (
                  <div className="flex items-center justify-between gap-3 px-3 py-2" key={movement.id}>
                    <div className="min-w-0">
                      <div className="break-words font-medium">{movement.product_name}</div>
                      <div className="text-xs text-base-content/55">{movement.movement_type}</div>
                    </div>
                    <span className="badge badge-outline badge-sm">{movement.quantity}</span>
                  </div>
                ))}
              </div>
            ) : <p className="text-base-content/60">No inventory activity yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
