"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CartToast, OrderLinkWithCount } from "./CartStatus";
import {
  OrderAvailabilityProvider,
  useOrderAvailability,
} from "./OrderAvailability";
import { getBranches, type Branch } from "../lib/api";

const links = [
  ["/menu", "Menu"],
  ["/about", "Our story"],
  ["/track", "Track order"],
  ["/contact", "Contact"],
];

function MenuIcon() {
  return (
    <svg aria-hidden="true" className="icon" fill="none" viewBox="0 0 24 24">
      <path d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" className="icon" fill="none" viewBox="0 0 24 24">
      <path d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="1.7" />
    </svg>
  );
}

function ArrowIcon() {
  return <svg aria-hidden="true" viewBox="0 0 16 16" fill="none"><path d="M3.5 12.5 12 4m0 0H5m7 0v7" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.4" /></svg>;
}

function BottomIcon({ kind }: { kind: "menu" | "track" }) {
  return kind === "menu" ? (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><path d="M4 6h16M4 12h16M4 18h16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" /></svg>
  ) : (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.4" /><path d="m14.9 9.1-2 4.3-3.8 1.5 1.5-3.8 4.3-2Z" stroke="currentColor" strokeLinejoin="round" strokeWidth="1.4" /></svg>
  );
}

export function SiteHeader() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuClosing, setMobileMenuClosing] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const branchQuery = selectedBranch
    ? `?branch=${encodeURIComponent(selectedBranch.slug)}`
    : "";
  const branchAwareHref = (href: string) =>
    href === "/" || href === "/menu" ? `${href}${branchQuery}` : href;

  const closeMobileMenu = useCallback(() => {
    if (!mobileMenuOpen || mobileMenuClosing) return;
    setMobileMenuClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setMobileMenuOpen(false);
      setMobileMenuClosing(false);
      closeTimerRef.current = null;
    }, 180);
  }, [mobileMenuClosing, mobileMenuOpen]);

  useEffect(() => {
    const slug = window.localStorage.getItem("public_branch_slug");
    if (slug) {
      getBranches()
        .then((branches) =>
          setSelectedBranch(branches.find((branch) => branch.slug === slug) || null),
        )
        .catch(() => {});
    }
  }, []);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeMobileMenu();
    };
    const previousOverflow = document.body.style.overflow;
    document.addEventListener("keydown", handleKeyDown);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [closeMobileMenu, mobileMenuOpen]);

  useEffect(
    () => () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    },
    [],
  );

  return (
    <>
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="site-brand" href={branchAwareHref("/")} aria-label="Heera Chargha home">
            <span className="site-brand-mark"><img alt="" src="/logo.jpeg" /></span>
            <span className="site-brand-name">Heera <strong>Chargha</strong></span>
          </Link>
          <nav className="site-nav" aria-label="Primary navigation">
            {links.map(([href, label]) => <Link href={branchAwareHref(href)} key={href}>{label}</Link>)}
          </nav>
          <div className="site-header-actions">
            <Link className="site-branch-link" href="/?changeBranch=1" aria-label={`Change branch. Current branch: ${selectedBranch?.name || "Choose branch"}`}>
              <span className="branch-marker" aria-hidden="true" />
              <span>{selectedBranch?.name || "Choose branch"}</span>
            </Link>
            <OrderLinkWithCount />
            <button
              className="site-menu-button"
              type="button"
              aria-label="Open navigation"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            ><MenuIcon /></button>
          </div>
        </div>
      </header>

      {mobileMenuOpen ? (
        <div className={`mobile-menu-overlay ${mobileMenuClosing ? "is-closing" : "is-open"}`} role="dialog" aria-modal="true" aria-label="Site navigation">
          <button className="mobile-menu-backdrop" aria-label="Close navigation" type="button" onClick={closeMobileMenu} />
          <div className="mobile-menu-drawer">
            <div className="mobile-drawer-head">
              <Link className="site-brand" href={branchAwareHref("/")} onClick={closeMobileMenu}>
                <span className="site-brand-mark"><img alt="" src="/logo.jpeg" /></span>
                <span className="site-brand-name">Heera <strong>Chargha</strong></span>
              </Link>
              <button className="mobile-close-button" type="button" aria-label="Close navigation" onClick={closeMobileMenu}><CloseIcon /></button>
            </div>
            <nav className="mobile-nav" aria-label="Mobile navigation">
              {links.map(([href, label]) => <Link href={branchAwareHref(href)} key={href} onClick={closeMobileMenu}>{label}<ArrowIcon /></Link>)}
              <Link href="/?changeBranch=1" onClick={closeMobileMenu}>Change branch<ArrowIcon /></Link>
              <Link className="mobile-order-link" href="/menu" onClick={closeMobileMenu}>Order from the menu</Link>
            </nav>
            <div className="mobile-drawer-foot"><span>{selectedBranch?.name || "Choose a branch"}</span><span>{timing}</span></div>
          </div>
        </div>
      ) : null}
      <CartToast />
    </>
  );
}

export function MobileBottomNav() {
  return (
    <nav className="mobile-bottom-nav" aria-label="Quick navigation">
      <Link href="/menu"><BottomIcon kind="menu" /><span>Menu</span></Link>
      <Link href="/track"><BottomIcon kind="track" /><span>Track</span></Link>
      <OrderLinkWithCount bottom />
    </nav>
  );
}

export function SiteFooter() {
  const { config } = useOrderAvailability();
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const timing = config?.onlineOrdering
    ? `${config.onlineOrdering.startLabel} – ${config.onlineOrdering.endLabel}`
    : "2:00 PM – 4:00 AM";

  useEffect(() => {
    const loadSelectedBranch = () => {
      const slug = window.localStorage.getItem("public_branch_slug");
      if (!slug) {
        setSelectedBranch(null);
        return;
      }
      getBranches()
        .then((branches) => setSelectedBranch(branches.find((branch) => branch.slug === slug) || null))
        .catch(() => setSelectedBranch(null));
    };
    loadSelectedBranch();
    window.addEventListener("storage", loadSelectedBranch);
    window.addEventListener("public-branch-change", loadSelectedBranch);
    return () => {
      window.removeEventListener("storage", loadSelectedBranch);
      window.removeEventListener("public-branch-change", loadSelectedBranch);
    };
  }, []);

  return (
    <footer className="site-footer">
      <div className="site-footer-main">
        <div className="site-footer-intro">
          <Link className="footer-brand" href="/" aria-label="Heera Chargha home">
            <img src="/logo.jpeg" alt="" />
            <span>Heera <strong>Chargha</strong></span>
          </Link>
          <h2>Gather round.<br /><em>The good food’s here.</em></h2>
          <Link className="site-footer-button" href="/menu">Explore the menu <ArrowIcon /></Link>
        </div>
        <div className="site-footer-columns">
          <div>
            <h3>Explore</h3>
            <Link href="/menu">Menu</Link>
            <Link href="/about">Our story</Link>
            <Link href="/track">Track an order</Link>
            <Link href="/contact">Contact</Link>
          </div>
          <div>
            <h3>Visit</h3>
            <Link className="footer-branch" href="/?changeBranch=1">{selectedBranch?.name || "Choose a branch"}<ArrowIcon /></Link>
            <span>{selectedBranch?.address || "Select a branch to see its address"}</span>
            <span>Online ordering {timing}</span>
          </div>
        </div>
      </div>
      <div className="site-footer-bottom">
        <span>© {new Date().getFullYear()} Heera Chargha</span>
        <span>Made for memorable meals.</span>
      </div>
    </footer>
  );
}

export function PageShell({ children }: { children: ReactNode }) {
  return (
    <OrderAvailabilityProvider>
      <div className="site-page">
        <SiteHeader />
        <div className="site-content">{children}</div>
        <SiteFooter />
        <MobileBottomNav />
      </div>
    </OrderAvailabilityProvider>
  );
}
