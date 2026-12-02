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
  ["/", "Home"],
  ["/menu", "Menu"],
  ["/deals", "Deals"],
  ["/about", "Our story"],
  ["/contact", "Contact"],
];

function MenuIcon() {
  return (
    <svg aria-hidden="true" className="icon" fill="none" viewBox="0 0 24 24">
      <path
        d="M4 7h16M4 12h16M4 17h16"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg aria-hidden="true" className="icon" fill="none" viewBox="0 0 24 24">
      <path
        d="m6 6 12 12M18 6 6 18"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function SiteHeader() {
  const { config } = useOrderAvailability();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileMenuClosing, setMobileMenuClosing] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const timing = config?.onlineOrdering
    ? `${config.onlineOrdering.startLabel} - ${config.onlineOrdering.endLabel}`
    : "2:00 PM - 4:00 AM";
  const branchQuery = selectedBranch
    ? `?branch=${encodeURIComponent(selectedBranch.slug)}`
    : "";
  const branchAwareHref = (href: string) =>
    href === "/" || href === "/menu" || href === "/deals"
      ? `${href}${branchQuery}`
      : href;
  const visibleLinks = config?.websiteDealsEnabled === false
    ? links.filter(([href]) => href !== "/deals")
    : links;
  const changeBranchHref = "/?changeBranch=1";

  const closeMobileMenu = useCallback(() => {
    if (!mobileMenuOpen || mobileMenuClosing) return;
    setMobileMenuClosing(true);
    closeTimerRef.current = window.setTimeout(() => {
      setMobileMenuOpen(false);
      setMobileMenuClosing(false);
      closeTimerRef.current = null;
    }, 220);
  }, [mobileMenuClosing, mobileMenuOpen]);

  useEffect(() => {
    const slug = window.localStorage.getItem("public_branch_slug");
    if (slug)
      getBranches()
        .then((branches) =>
          setSelectedBranch(
            branches.find((branch) => branch.slug === slug) || null,
          ),
        )
        .catch(() => {});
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
        <div className="site-notice">
          <div>
            <span className="site-notice-dot" /> Fresh desi food, served daily
          </div>
          <span className="hidden sm:inline">Order timings · {timing}</span>
        </div>
        <div className="site-header-inner">
          <Link className="site-brand" href="/" aria-label="Heera Chargha home">
            <span className="site-brand-mark">
              <img alt="Heera Chargha logo" src="/logo.jpeg" />
            </span>
            <span className="site-brand-name">
              Heera <strong>Chargha</strong>
            </span>
          </Link>
          <nav className="site-nav" aria-label="Primary navigation">
            {visibleLinks.map(([href, label]) => (
              <Link href={branchAwareHref(href)} key={href}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="site-header-actions">
            <Link className="site-branch-link" href={changeBranchHref}>
              <span>{selectedBranch?.name || "Choose branch"}</span>
              <small>Change</small>
            </Link>
            <OrderLinkWithCount />
            <button
              className="site-menu-button"
              type="button"
              aria-label="Open navigation"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen(true)}
            >
              <MenuIcon />
            </button>
          </div>
        </div>
      </header>

      {mobileMenuOpen ? (
        <div
          className={`mobile-menu-overlay ${mobileMenuClosing ? "is-closing" : "is-open"}`}
          role="dialog"
          aria-modal="true"
          aria-label="Site navigation"
        >
          <button
            className="mobile-menu-backdrop"
            aria-label="Close navigation"
            type="button"
            onClick={closeMobileMenu}
          />
          <div className="mobile-menu-drawer">
            <div className="mobile-drawer-head">
              <Link
                className="site-brand"
                href={branchAwareHref("/")}
                onClick={closeMobileMenu}
              >
                <span className="site-brand-mark">
                  <img alt="Heera Chargha logo" src="/logo.jpeg" />
                </span>
                <span className="site-brand-name">
                  Heera <strong>Chargha</strong>
                </span>
              </Link>
              <button
                className="mobile-close-button"
                type="button"
                aria-label="Close navigation"
                onClick={closeMobileMenu}
              >
                <CloseIcon />
              </button>
            </div>
            <nav className="mobile-nav">
              {visibleLinks.map(([href, label]) => (
                <Link
                  href={branchAwareHref(href)}
                  key={href}
                  onClick={closeMobileMenu}
                >
                  {label}
                </Link>
              ))}
              <Link href={changeBranchHref} onClick={closeMobileMenu}>
                Change branch
              </Link>
              <Link
                className="mobile-order-link"
                href="/order"
                onClick={closeMobileMenu}
              >
                Order now
              </Link>
            </nav>
            <div className="mobile-drawer-foot">
              Chargha · Sajji · BBQ · Karahi
            </div>
          </div>
        </div>
      ) : null}
      <CartToast />
    </>
  );
}

export function MobileBottomNav() {
  const { config } = useOrderAvailability();
  return (
    <nav className="mobile-bottom-nav">
      <Link href="/menu">
        <span>Menu</span>
      </Link>
      {config?.websiteDealsEnabled !== false ? <Link href="/deals"><span>Deals</span></Link> : null}
      <OrderLinkWithCount bottom />
      <Link href="/track">
        <span>Track</span>
      </Link>
    </nav>
  );
}

export function SiteFooter() {
  const { config } = useOrderAvailability();
  const [selectedBranch, setSelectedBranch] = useState<Branch | null>(null);
  const timing = config?.onlineOrdering
    ? `${config.onlineOrdering.startLabel} - ${config.onlineOrdering.endLabel}`
    : "2:00 PM - 4:00 AM";

  useEffect(() => {
    const loadSelectedBranch = () => {
      const slug = window.localStorage.getItem("public_branch_slug");
      if (!slug) {
        setSelectedBranch(null);
        return;
      }
      getBranches()
        .then((branches) =>
          setSelectedBranch(
            branches.find((branch) => branch.slug === slug) || null,
          ),
        )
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
        <div>
          <img
            className="site-footer-logo "
            src="/logo.jpeg"
            alt="Heera Chargha logo   "
          />
          <p className="site-footer-kicker">Taste the tradition</p>
          <h2>
            Traditional flavours, prepared with care and delivered with warmth.
          </h2>
          <Link className="site-footer-button" href="/order">
            Order now
          </Link>
        </div>
        <div className="site-footer-columns">
          <div>
            <h3>Explore</h3>
            <Link href="/menu">Menu</Link>
              {config?.websiteDealsEnabled !== false ? <Link href="/deals">Deals</Link> : null}
            <Link href="/about">Our story</Link>
            <Link href="/track">Track order</Link>
          </div>
          <div>
            <h3>Visit</h3>
            <span>{selectedBranch?.address || "Choose a branch to see its address"}</span>
            <span>{timing}</span>
            <span>Delivery & pickup</span>
            <Link href="/contact">Contact us</Link>
          </div>
        </div>
      </div>
      <div className="site-footer-bottom">
        <span>
          © {new Date().getFullYear()} Heera Chargha. All rights reserved.
        </span>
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
