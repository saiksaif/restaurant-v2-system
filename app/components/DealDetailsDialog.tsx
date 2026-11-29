"use client";

import { useEffect, useId, useState } from "react";
import { createPortal } from "react-dom";
import { Deal, dealImageUrl, money } from "../lib/api";
import { AddToCartButton } from "./AddToCartButton";
import { OptimizedImage } from "./OptimizedImage";

type DealDetailsDialogProps = {
  deal: Deal;
  className?: string;
};

export function DealDetailsDialog({ deal, className }: DealDetailsDialogProps) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const modal = open ? (
    <div
      className="fixed inset-0 z-[120] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <div className="min-h-full px-4 py-6 sm:px-6 sm:py-10">
        <button
          aria-label="Close deal details"
          className="absolute inset-0 h-full w-full cursor-default bg-[rgba(28,25,23,0.72)] backdrop-blur-[3px]"
          type="button"
          onClick={() => setOpen(false)}
        />

        <div className="relative mx-auto flex min-h-[calc(100vh-3rem)] max-w-4xl items-center sm:min-h-[calc(100vh-5rem)]">
          <div className="relative w-full overflow-hidden rounded-[28px] border border-red-900/10 bg-[#fffaf0] shadow-[0_28px_90px_rgba(28,25,23,0.28)]">
            <div className="absolute inset-x-0 top-0 h-24 bg-[linear-gradient(90deg,rgba(185,28,28,0.12),rgba(245,158,11,0.12),rgba(255,250,240,0))]" />
            <button
              aria-label="Close deal details"
              className="absolute right-4 top-4 z-10 grid h-11 w-11 place-items-center rounded-full border border-red-900/10 bg-white text-lg font-black text-stone-500 shadow-sm transition hover:-translate-y-0.5 hover:bg-stone-50 hover:text-stone-950"
              type="button"
              onClick={() => setOpen(false)}
            >
              x
            </button>

            <div className="grid lg:grid-cols-[1.05fr_.95fr]">
              <div className="relative bg-stone-950">
                <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(12,10,9,0.04),rgba(12,10,9,0.58))]" />
                <OptimizedImage alt={deal.name} className="h-full min-h-[300px] w-full object-cover lg:min-h-[620px]" src={dealImageUrl(deal.image)} width={900} height={900} sizes="(min-width: 1024px) 50vw, 100vw" />
                <div className="absolute inset-x-0 bottom-0 p-6 text-white sm:p-8">
                  <div className="inline-flex rounded-full bg-white/14 px-3 py-1 text-[0.7rem] font-black uppercase tracking-[0.2em] text-amber-200 backdrop-blur">
                    {deal.discountPercent ? `Save ${deal.discountPercent}%` : deal.isFeatured ? "Featured deal" : "House deal"}
                  </div>
                  <h3 className="mt-4 max-w-md text-3xl font-black leading-tight sm:text-4xl" id={titleId}>
                    {deal.name}
                  </h3>
                  <p className="mt-3 max-w-lg text-sm leading-7 text-stone-100" id={descriptionId}>
                    {deal.description || "Freshly prepared meal from Heera Chargha with bold flavor and crowd-friendly portions."}
                  </p>
                </div>
              </div>

              <div className="relative p-6 sm:p-8">
                <div className="flex items-start justify-between gap-4 border-b border-red-900/10 pb-5">
                  <div>
                    <p className="text-xs font-black uppercase tracking-[0.22em] text-red-700">Meal details</p>
                    <p className="mt-2 text-sm leading-6 text-stone-600">
                      Everything included in this deal, ready to add straight to your cart.
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white px-4 py-3 text-right shadow-sm ring-1 ring-red-900/5">
                    {deal.originalPrice ? <p className="text-sm text-stone-400 line-through">{money(deal.originalPrice)}</p> : null}
                    <p className="text-2xl font-black text-red-700">{money(deal.salePrice)}</p>
                  </div>
                </div>

                <div className="mt-6 rounded-[24px] border border-stone-200 bg-white p-5 shadow-[0_14px_34px_rgba(28,25,23,0.06)]">
                  <p className="text-xs font-black uppercase tracking-[0.2em] text-stone-500">This deal includes</p>
                  <ul className="mt-4 grid gap-3">
                    {deal.products.map((product) => (
                      <li
                        className="flex items-center justify-between gap-3 rounded-2xl border border-stone-200/80 bg-[#fbfaf7] px-4 py-3"
                        key={product.productId}
                      >
                        <div className="flex items-center gap-3">
                          <span className="grid h-9 w-9 place-items-center rounded-full bg-red-700 text-sm font-black text-white">
                            {product.quantity}x
                          </span>
                          <span className="text-sm font-bold text-stone-900">{product.name}</span>
                        </div>
                        <span className="text-xs font-black uppercase tracking-[0.18em] text-stone-400">Included</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 rounded-[24px] bg-stone-950 p-5 text-white shadow-[0_18px_40px_rgba(28,25,23,0.18)]">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <p className="text-xs font-black uppercase tracking-[0.2em] text-amber-300">Ready to order</p>
                      <p className="mt-2 text-sm leading-6 text-stone-200">
                        Add this meal to your cart and keep browsing, or head to checkout whenever you are ready.
                      </p>
                    </div>
                    <AddToCartButton
                      item={deal}
                      type="deal"
                      className="button-lift rounded-full bg-red-700 px-6 py-3 text-sm font-black text-white hover:bg-red-800"
                    >
                      Add to cart
                    </AddToCartButton>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        className={className || "text-sm font-black text-red-700 underline decoration-red-200 underline-offset-4 hover:text-red-900"}
        type="button"
        onClick={() => setOpen(true)}
      >
        Details
      </button>

      {open && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
