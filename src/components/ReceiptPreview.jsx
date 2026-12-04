import { IconPrinter } from "@tabler/icons-react";
import { formatMinorAmount } from "../lib/money";
import { formatPakistanDateTime } from "../lib/dateTime";

function receiptText(receipt) {
  if (!receipt) return "";
  if (typeof receipt === "string") return receipt;
  return receipt.text || "";
}

function money(value, symbol) {
  return `${symbol} ${formatMinorAmount(value)}`;
}

function labelOrderType(type) {
  return String(type || "").replaceAll("_", " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function ReceiptPreview({ receipt, currencySymbol = "Rs" }) {
  const text = receiptText(receipt);
  const structured = receipt && typeof receipt === "object" ? receipt : null;

  if (!structured) {
    return (
      <div className="grid gap-3">
        <div className="flex justify-end print:hidden">
          <button className="btn btn-primary btn-sm" onClick={() => window.print()}><IconPrinter size={15} stroke={1.8} />Print</button>
        </div>
        <div className="mockup-code max-h-[65vh] overflow-auto whitespace-pre-wrap"><pre><code>{text}</code></pre></div>
      </div>
    );
  }

  const { restaurant, sale, items, totals, payments, footer } = structured;
  const serviceLabel = sale.tableName || sale.orderLabel || labelOrderType(sale.orderType);
  const isDelivery = sale.isDelivery === true || sale.is_delivery === true || sale.orderType === "delivery" || sale.order_type === "delivery";
  const customerAddress = sale.customerAddress || sale.customer_address || "";
  const deliveryFee = totals.deliveryFee ?? sale.deliveryFee ?? sale.delivery_fee ?? 0;

  return (
    <div className="grid gap-3">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #thermal-receipt, #thermal-receipt * { visibility: visible; }
          #thermal-receipt { position: absolute; left: 0; top: 0; width: 80mm; box-shadow: none; border: 0; }
          @page { size: 80mm auto; margin: 3mm; }
        }
      `}</style>
      <div className="flex justify-end print:hidden">
        <button className="btn btn-primary btn-sm" onClick={() => window.print()}><IconPrinter size={15} stroke={1.8} />Print</button>
      </div>
      <div id="thermal-receipt" className="mx-auto max-h-[70vh] w-[302px] overflow-auto bg-white p-4 font-mono text-[12px] leading-tight text-black shadow">
        <div className="text-center font-sans">
          <div className="text-base font-bold uppercase">{restaurant.name}</div>
          {restaurant.address ? <div>{restaurant.address}</div> : null}
          {restaurant.phone ? <div>Phone: {restaurant.phone}</div> : null}
          {restaurant.website ? <div>{restaurant.website}</div> : null}
          {restaurant.email ? <div>{restaurant.email}</div> : null}
          {restaurant.taxNumber ? <div>Tax No: {restaurant.taxNumber}</div> : null}
        </div>

        <div className="my-2 border-t border-dashed border-black" />

        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] gap-x-2 gap-y-1 font-sans text-[13px] leading-tight">
          <span>Invoice</span><span className="text-right">{sale.invoiceNo}</span>
          <span>Date</span><span className="text-right">{formatPakistanDateTime(sale.createdAt)}</span>
          <span>Cashier</span><span className="text-right">{sale.cashier}</span>
          <span>Order</span><span className="text-right">{labelOrderType(sale.orderType)}</span>
          {serviceLabel ? <><span>Service</span><span className="text-right">{serviceLabel}</span></> : null}
          {sale.customerName ? <><span>Customer</span><span className="text-right">{sale.customerName}</span></> : null}
          {sale.customerPhone ? <><span>Phone</span><span className="text-right">{sale.customerPhone}</span></> : null}
          {isDelivery && customerAddress ? <><span>Address</span><span className="min-w-0 break-words text-right [overflow-wrap:anywhere]">{customerAddress}</span></> : null}
        </div>

        <div className="my-2 border-t border-dashed border-black" />

        <table className="w-full table-fixed text-left">
          <thead>
            <tr className="border-b border-black">
              <th className="w-[42%] pb-1 font-bold">Item</th>
              <th className="w-[16%] pb-1 text-right font-bold">Qty</th>
              <th className="w-[20%] pb-1 text-right font-bold">Rate</th>
              <th className="w-[22%] pb-1 text-right font-bold">Amt</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, index) => (
              <tr key={`${item.name}-${index}`} className="align-top">
                <td className="py-1 pr-1 break-words">
                  <div>{item.name}</div>
                  {item.breakdown?.length ? item.breakdown.map((part) => <div className="text-[11px]" key={`${item.name}-${part.productId || part.name}`}>* {part.totalQuantity || part.quantity} x {part.name}</div>) : null}
                  {item.note ? <div className="text-[11px] italic">Note: {item.note}</div> : null}
                </td>
                <td className="py-1 text-right">{item.quantity}</td>
                <td className="py-1 text-right">{formatMinorAmount(item.unitPrice)}</td>
                <td className="py-1 text-right">{formatMinorAmount(item.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="my-2 border-t border-dashed border-black" />

        <div className="grid gap-0.5">
          <div className="flex justify-between"><span>Subtotal</span><span>{money(totals.subtotal, currencySymbol)}</span></div>
          {totals.discount ? <div className="flex justify-between"><span>Discount</span><span>-{money(totals.discount, currencySymbol)}</span></div> : null}
          {isDelivery || totals.showDeliveryFee ? <div className="flex justify-between"><span>Delivery fee</span><span>{money(deliveryFee, currencySymbol)}</span></div> : (totals.showTax ? <div className="flex justify-between"><span>Tax</span><span>{money(totals.tax, currencySymbol)}</span></div> : null)}
          <div className="mt-1 flex justify-between border-t border-black pt-1 text-sm font-bold"><span>Total</span><span>{money(totals.grandTotal, currencySymbol)}</span></div>
          <div className="flex justify-between"><span>Paid</span><span>{money(totals.paid, currencySymbol)}</span></div>
          {totals.balanceDue ? <div className="flex justify-between font-bold"><span>Balance due</span><span>{money(totals.balanceDue, currencySymbol)}</span></div> : <div className="flex justify-between"><span>Change</span><span>{money(totals.change, currencySymbol)}</span></div>}
        </div>

        {sale.note ? (
          <>
            <div className="my-2 border-t border-dashed border-black" />
            <div className="font-bold">Bill note</div>
            <div className="break-words italic">{sale.note}</div>
          </>
        ) : null}

        {payments?.length ? (
          <>
            <div className="my-2 border-t border-dashed border-black" />
            <div className="font-bold">Payments</div>
            {payments.map((payment, index) => (
              <div className="flex justify-between" key={`${payment.method}-${index}`}>
                <span>{labelOrderType(payment.method)}</span>
                <span>{money(payment.amount, currencySymbol)}</span>
              </div>
            ))}
          </>
        ) : null}

        <div className="my-2 border-t border-dashed border-black" />

        <div className="text-center">
          {footer ? <div>{footer}</div> : null}
          <div className="mt-1">Please keep this receipt for your records.</div>
        </div>
      </div>
    </div>
  );
}
