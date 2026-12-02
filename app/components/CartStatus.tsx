"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CartNotification, cartChangeEventName, cartItemCount, cartNotificationEventName, readCart } from "../lib/cart";

export function OrderLinkWithCount({ compact = false, bottom = false }: { compact?: boolean; bottom?: boolean }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    const syncCount = () => setCount(cartItemCount(readCart()));
    window.setTimeout(syncCount, 0);
    window.addEventListener(cartChangeEventName(), syncCount);
    window.addEventListener("storage", syncCount);
    return () => {
      window.removeEventListener(cartChangeEventName(), syncCount);
      window.removeEventListener("storage", syncCount);
    };
  }, []);

  if (bottom) {
    return (
      <Link aria-label={`Cart${count > 0 ? `, ${count} items` : ""}`} className="relative rounded-md px-2 py-2 text-center text-xs font-black text-stone-800 hover:bg-red-50 hover:text-red-800" href="/order">
        <svg aria-hidden="true" className="mobile-cart-icon" fill="none" viewBox="0 0 24 24">
          <path d="M4 5h2l1.5 10.2a2 2 0 0 0 2 1.8h7.8a2 2 0 0 0 1.9-1.4L21 9H7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.6" />
          <circle cx="10" cy="20" r="1" fill="currentColor" /><circle cx="18" cy="20" r="1" fill="currentColor" />
        </svg>
        <span>Cart</span>
        {count > 0 ? (
          <span className="absolute right-2 top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-800 px-1.5 py-0.5 text-[0.65rem] leading-none text-white">
            {count}
          </span>
        ) : null}
      </Link>
    );
  }

  return (
    <Link className={compact ? "relative shrink-0 rounded-full border border-red-900/10 bg-white px-4 py-2 transition hover:bg-red-800 hover:text-white" : "button-lift relative rounded-full bg-red-800 px-4 py-2.5 text-xs font-black uppercase tracking-wide text-white shadow-sm hover:bg-stone-950 sm:px-5 sm:py-3 sm:text-sm"} href="/order">
      Cart
      {count > 0 ? (
        <span className={compact ? "ml-2 rounded-full bg-red-800 px-2 py-0.5 text-xs text-white" : "ml-2 inline-flex min-w-6 items-center justify-center rounded-full bg-white px-2 py-0.5 text-xs text-red-800"}>
          {count}
        </span>
      ) : null}
    </Link>
  );
}

export function CartToast() {
  const [notification, setNotification] = useState<CartNotification | null>(null);

  useEffect(() => {
    let timer: number | undefined;
    const showNotification = (event: Event) => {
      const detail = (event as CustomEvent<CartNotification>).detail;
      setNotification(detail);
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setNotification(null), 2200);
    };
    window.addEventListener(cartNotificationEventName(), showNotification);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener(cartNotificationEventName(), showNotification);
    };
  }, []);

  if (!notification) return null;

  return (
    <div className="fixed right-4 top-28 z-50 max-w-xs rounded-md border border-red-100 bg-white p-4 text-sm shadow-2xl shadow-stone-950/15">
      <div className="font-black text-stone-950">Added to cart</div>
      <div className="mt-1 text-stone-600">{notification.name} · {notification.quantity} in cart</div>
      <Link className="mt-3 inline-flex rounded-full bg-red-700 px-4 py-2 text-xs font-black text-white hover:bg-red-800" href="/order">Checkout</Link>
    </div>
  );
}
