"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { dealImageUrl, money, productImageUrl } from "../lib/api";
import { StoredCartItem, cartChangeEventName, readCart, removeCartItem } from "../lib/cart";
import { OptimizedImage } from "./OptimizedImage";

export function MenuCartSummary() {
  const [cart, setCart] = useState<StoredCartItem[]>([]);

  useEffect(() => {
    const syncCart = () => setCart(readCart());
    window.setTimeout(syncCart, 0);
    window.addEventListener(cartChangeEventName(), syncCart);
    window.addEventListener("storage", syncCart);
    return () => {
      window.removeEventListener(cartChangeEventName(), syncCart);
      window.removeEventListener("storage", syncCart);
    };
  }, []);

  const totals = useMemo(() => {
    const itemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    const total = cart.reduce((sum, item) => sum + (item.type === "deal" ? item.salePrice : (item.discounted_sale_price || item.sale_price)) * item.quantity, 0);
    return { itemCount, total };
  }, [cart]);

  return (
    <>
    <aside className="cart-summary sticky top-28 hidden min-w-0 max-h-[calc(100vh-9rem)] content-start overflow-hidden lg:grid">
      <div className="border-b border-stone-200 p-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-black text-stone-950">Your order</h2>
          {totals.itemCount ? <span className="rounded-full bg-red-100 px-3 py-1 text-xs font-black text-red-800">{totals.itemCount} items</span> : null}
        </div>
        <p className="mt-1 text-sm text-stone-500">Review your selections before checkout.</p>
      </div>

      <div className="grid min-w-0 max-h-[52vh] gap-3 overflow-y-auto overflow-x-hidden p-4">
        {cart.length ? cart.map((item) => (
          <div className="group relative grid min-w-0 grid-cols-[48px_minmax(0,1fr)_auto] gap-3 border-b border-stone-100 p-2 pr-10" key={`${item.type}-${item.id}`}>
            <OptimizedImage className="h-14 w-12 rounded-md object-cover" alt={item.name} src={item.type === "deal" ? dealImageUrl(item.image) : productImageUrl(item.online_image_url)} width={96} height={112} sizes="48px" />
            <div className="min-w-0">
              <div className="break-words text-sm font-black leading-5 text-stone-950">{item.name}</div>
              <div className="mt-1 text-xs text-stone-500">Qty {item.quantity}</div>
            </div>
            <div className="max-w-24 shrink-0 whitespace-nowrap text-right text-sm font-black text-stone-950">
              {money((item.type === "deal" ? item.salePrice : (item.discounted_sale_price || item.sale_price)) * item.quantity)}
            </div>
            <button
              className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-stone-400 transition hover:bg-red-100 hover:text-red-700"
              type="button"
              onClick={() => removeCartItem(item.type, item.id)}
              aria-label={`Remove ${item.name}`}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
        )) : (
          <div className="border border-dashed border-stone-300 bg-stone-50 p-5 text-center text-sm text-stone-500">
            Add deals or menu items and they will appear here.
          </div>
        )}
      </div>

      <div className="border-t border-stone-200 p-4">
        <div className="mb-3 flex items-center justify-between text-sm">
          <span className="text-stone-500">Total</span>
          <strong className="text-lg text-stone-950">{money(totals.total)}</strong>
        </div>
        <Link className={`flex w-full justify-center rounded-full px-5 py-3 text-sm font-black text-white ${cart.length ? "bg-red-700 hover:bg-red-800" : "pointer-events-none bg-stone-300"}`} href="/order">
          Checkout
        </Link>
      </div>
    </aside>
    {cart.length ? <div className="mobile-cart-bar"><div><strong>{totals.itemCount} items</strong><span>{money(totals.total)}</span></div><Link href="/order">View cart</Link></div> : null}
    </>
  );
}
