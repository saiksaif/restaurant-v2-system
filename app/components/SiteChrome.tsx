"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CartToast, OrderLinkWithCount } from "./CartStatus";
import { OrderAvailabilityProvider, useOrderAvailability } from "./OrderAvailability";

const links = [
  ["/", "Home"],
  ["/menu", "Menu"],
  ["/deals", "Deals"],
  ["/track", "Track"],
  ["/about", "About"],
  ["/contact", "Contact"],
];

export function SiteHeader() {
  const { config } = useOrderAvailability();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuClosing, setMobileMenuClosing] = useState(false);
  const closeTimerRef = useRef<number | null>(null);
  const logoUrl = "/logo.jpeg";
  const restaurantName = "Heera Chargha";

  const openMobileMenu = useCallback(() => {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    setMobileMenuClosing(false);
    setMobileMenuOpen(true);
  }, []);

  const closeMobileMenu = useCallback(() => {
    if (!mobileMenuOpen || mobileMenuClosing) return;

    setMobileMenuClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setMobileMenuOpen(false);
      setMobileMenuClosing(false);
      closeTimerRef.current = null;
    }, 240);
  }, [mobileMenuClosing, mobileMenuOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeMobileMenu();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [closeMobileMenu, mobileMenuOpen]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-red-900/10 bg-white/95 shadow-[0_14px_35px_rgba(28,25,23,0.08)] backdrop-blur">
        <div className="bg-red-800 text-white">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-2 text-[0.7rem] font-black uppercase tracking-[0.2em] text-white/90 sm:px-6">
            <span>Traditional taste, made fresh</span>
            <span className="hidden text-white/75 md:inline">Chargha - sajji - BBQ - karahi</span>
          </div>
        </div>

        <div className="bg-[#fff8ea]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <Link className="group flex min-w-0 items-center gap-3" href="/">
              <span className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full border border-red-900/20 bg-white shadow-sm ring-4 ring-red-800/10 transition group-hover:-translate-y-0.5 sm:h-14 sm:w-14">
                <img alt={`${restaurantName} logo`} className="h-12 w-auto" src={logoUrl} />
              </span>
              <span className="grid min-w-0 leading-none">
                <span className="truncate text-base font-black uppercase text-stone-950 sm:text-xl">{restaurantName}</span>
                <span className="hidden text-xs font-black uppercase tracking-[0.18em] text-red-800 sm:block">Authentic Pakistani cuisine</span>
              </span>
            </Link>

            <nav className="hidden items-center rounded-full border border-red-900/10 bg-white p-1 text-sm font-black text-stone-800 shadow-sm lg:flex">
              {links.map(([href, label]) => (
                <Link className="rounded-full px-4 py-2 transition hover:bg-red-800 hover:text-white" href={href} key={href}>
                  {label}
                </Link>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <OrderLinkWithCount />
              <button
                aria-controls="mobile-site-navigation"
                aria-expanded={mobileMenuOpen}
                aria-label="Open navigation menu"
                className="grid h-11 w-11 place-items-center rounded-full border border-red-900/10 bg-white text-stone-950 shadow-sm transition hover:border-red-800/30 hover:bg-red-50 lg:hidden"
                type="button"
                onClick={openMobileMenu}
              >
                <span className="sr-only">Open navigation menu</span>
                <span className="grid gap-1.5">
                  <span className="block h-0.5 w-5 rounded-full bg-stone-950" />
                  <span className="block h-0.5 w-5 rounded-full bg-stone-950" />
                  <span className="block h-0.5 w-5 rounded-full bg-stone-950" />
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {mobileMenuOpen ? (
        <div className={`mobile-menu-overlay ${mobileMenuClosing ? "is-closing" : "is-open"}`} role="dialog" aria-modal="true" aria-label="Site navigation">
          <button
            aria-label="Close navigation menu"
            className="mobile-menu-backdrop"
            type="button"
            onClick={closeMobileMenu}
          />
          <div
            id="mobile-site-navigation"
            className="mobile-menu-drawer"
          >
            <div className="flex items-center justify-between gap-4 border-b border-red-900/10 bg-white px-5 py-4">
              <Link className="flex min-w-0 items-center gap-3" href="/" onClick={closeMobileMenu}>
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-red-900/20 bg-red-800 text-base font-black text-white shadow-sm ring-4 ring-red-800/10">
                  {restaurantName.charAt(0)}
                </span>
                <span className="grid min-w-0 leading-none">
                  <span className="truncate text-sm font-black uppercase text-stone-950">{restaurantName}</span>
                  <span className="text-[0.65rem] font-black uppercase tracking-[0.18em] text-red-800">Heera Chargha</span>
                </span>
              </Link>
              <button
                aria-label="Close navigation menu"
                className="relative h-10 w-10 shrink-0 rounded-full border border-red-900/10 bg-[#fff8ea] text-stone-950 shadow-sm transition hover:border-red-800/30 hover:bg-red-50"
                type="button"
                onClick={closeMobileMenu}
              >
                <span className="absolute left-1/2 top-1/2 block h-0.5 w-4 -translate-x-1/2 -translate-y-1/2 rotate-45 rounded-full bg-stone-950" />
                <span className="absolute left-1/2 top-1/2 block h-0.5 w-4 -translate-x-1/2 -translate-y-1/2 -rotate-45 rounded-full bg-stone-950" />
              </button>
            </div>

            <nav className="grid gap-2 px-4 py-5 text-base font-black text-stone-950">
              {links.map(([href, label]) => (
                <Link
                  className="rounded-md border border-red-900/10 bg-white px-4 py-3 shadow-sm transition hover:border-red-800/30 hover:bg-red-800 hover:text-white"
                  href={href}
                  key={href}
                  onClick={closeMobileMenu}
                >
                  {label}
                </Link>
              ))}
            </nav>

            <div className="mt-auto border-t border-red-900/10 bg-white/75 px-5 py-4 text-xs font-black uppercase tracking-[0.18em] text-red-800">
              Chargha - sajji - BBQ - karahi
            </div>
          </div>
        </div>
      ) : null}
      <CartToast />
    </>
  );
}

export function MobileBottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-50 border-t border-red-900/10 bg-white/95 px-3 py-2 shadow-[0_-14px_35px_rgba(28,25,23,0.12)] backdrop-blur lg:hidden">
      <div className="mx-auto grid max-w-md grid-cols-4 items-center gap-2 text-center text-xs font-black text-stone-800">
        <Link className="rounded-md px-2 py-2 hover:bg-red-50 hover:text-red-800" href="/menu">
          <span className="block text-lg leading-none">M</span>
          <span>Menu</span>
        </Link>
        <Link className="rounded-md px-2 py-2 text-red-800 hover:bg-red-50" href="/deals">
          <span className="block text-lg leading-none">%</span>
          <span>Deals</span>
        </Link>
        <OrderLinkWithCount bottom />
        <Link className="rounded-md px-2 py-2 hover:bg-red-50 hover:text-red-800" href="/track">
          <span className="block text-lg leading-none">#</span>
          <span>Track</span>
        </Link>
      </div>
    </nav>
  );
}

export function SiteFooter() {
  const { config } = useOrderAvailability();
  const logoUrl = "/logo.jpeg";
  const restaurantName = "Heera Chargha";
  const timing = config?.onlineOrdering ? `${config.onlineOrdering.startLabel} - ${config.onlineOrdering.endLabel}` : "12:00 PM - 5:00 AM";
  return (
    <footer className="footer-section overflow-hidden bg-stone-950 text-stone-200">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_.9fr] lg:items-end">
        <div className="animate-rise">
          <img alt={`${restaurantName} logo`} className="h-16 w-auto" src={logoUrl} />
          <p className="mt-5 text-sm font-black uppercase tracking-[0.24em] text-amber-300">Traditional taste, made fresh</p>
          <h2 className="mt-6 max-w-2xl text-2xl font-black leading-tight text-white sm:text-4xl">
            Authentic chargha, sajji, BBQ, karahi, and Pakistani favorites delivered to your door.
          </h2>
          <div className="mt-7 flex flex-wrap gap-3 text-sm font-bold">
            <Link className="button-lift rounded-full bg-red-700 px-5 py-3 text-white hover:bg-red-800" href="/order">
              Cart
            </Link>
            <Link className="button-lift rounded-full border border-white/20 px-5 py-3 text-white hover:bg-white/10" href="/menu">
              View menu
            </Link>
          </div>
        </div>
        <div className="animate-card grid gap-6 rounded-md border border-white/10 bg-white/5 p-6 backdrop-blur">
          <div className="grid gap-2 text-sm text-stone-400">
            <span className="font-bold uppercase tracking-[0.2em] text-amber-300">Open daily</span>
            <span>{timing}</span>
            <span>Delivery and pickup</span>
          </div>
          <div className="grid gap-3 text-sm">
            <Link className="text-stone-300 hover:text-white" href="/menu">
              Menu
            </Link>
            <Link className="text-stone-300 hover:text-white" href="/track">
              Track order
            </Link>
            <Link className="text-stone-300 hover:text-white" href="/about">
              About
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <OrderAvailabilityProvider>
      <div className="min-h-screen bg-stone-50 text-stone-950">
        <SiteHeader />
        <div className="pb-20 lg:pb-0">{children}</div>
        <SiteFooter />
        <MobileBottomNav />
      </div>
    </OrderAvailabilityProvider>
  );
}
