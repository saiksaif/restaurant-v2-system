"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Branch } from "../lib/api";
import { getBranches, publicApi } from "../lib/api";
import { clearCart, readCart } from "../lib/cart";

export function BranchSelector({
  forceOpen = false,
  redirectPath = "/",
}: {
  forceOpen?: boolean;
  redirectPath?: string;
}) {
  const router = useRouter();
  const [branches, setBranches] = useState<Branch[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    getBranches()
      .then(setBranches)
      .catch(() => setMessage("Unable to load branches."));
  }, []);
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);
  useEffect(() => {
    // The homepage intentionally keeps the chooser visible whenever it has no
    // branch query. Menu/deals can still restore the saved branch automatically.
    if (forceOpen || redirectPath === "/") return;
    const storedBranch = window.localStorage.getItem("public_branch_slug");
    if (storedBranch)
      router.replace(
        `${redirectPath}?branch=${encodeURIComponent(storedBranch)}`,
      );
  }, [forceOpen, redirectPath, router]);
  function choose(branch: Branch) {
    const currentBranch = window.localStorage.getItem("public_branch_slug");
    if (currentBranch && currentBranch !== branch.slug && readCart().length) {
      const confirmed = window.confirm(
        "Changing branches will clear your current cart so products from different menus are not mixed. Continue?",
      );
      if (!confirmed) return;
      clearCart();
    }
    window.localStorage.setItem("public_branch_slug", branch.slug);
    window.dispatchEvent(new Event("public-branch-change"));
    router.push(`${redirectPath}?branch=${encodeURIComponent(branch.slug)}`);
  }
  async function nearest() {
    if (!navigator.geolocation) {
      setMessage("Location is unavailable. Choose a branch manually.");
      return;
    }
    setBusy(true);
    setMessage("");
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const result = await publicApi<{ branch: Branch | null }>(
            `/api/public/branches/nearest?latitude=${position.coords.latitude}&longitude=${position.coords.longitude}`,
          );
          if (result.branch) choose(result.branch);
          else setMessage("No branch with a configured location was found.");
        } catch (error) {
          setMessage(
            error instanceof Error
              ? error.message
              : "Unable to find the nearest branch.",
          );
        } finally {
          setBusy(false);
        }
      },
      () => {
        setBusy(false);
        setMessage(
          "Location permission was not granted. Choose a branch manually.",
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }
  return (
    <div
      className="branch-modal-overlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="branch-modal-title"
    >
      <div className="branch-modal-backdrop" />
      <section className="branch-selector" id="branches">
        <div className="branch-selector-heading">
          <div>
            <div className="flex items-center gap-4">
              <div>
                {" "}
                <img
                  alt="Heera Chargha logo"
                  className="branch-selector-logo"
                  src="/logo.jpeg"
                />
              </div>
              <div>
                {" "}
                <p className="home-eyebrow-dark text-xl font-extrabold">Welcome to Heera Chargha</p>
              </div>
            </div>

            <div id="branch-modal-title" className="text-xl font-semibold">Choose your branch.</div>
            <p>
              Our branches have different menus. Select your preferred kitchen
              to discover its dishes and start your order.
            </p>
          </div>
          {/* <button
            className="home-primary-button"
            onClick={nearest}
            disabled={busy}
          >
            {busy ? "Finding branch..." : "Use my location"}
          </button> */}
        </div>
        <div className="branch-cards">
          {branches.map((branch, index) => (
            <button
              className="branch-card"
              key={branch.id}
              onClick={() => choose(branch)}
            >
              <div className="branch-card-image">
                <img
                  alt=""
                  src={
                    index === 0
                      ? "/heera-chargha-feast.png"
                      : "/heera-chargha-bbq.png"
                  }
                />
              </div>
              <div className="branch-card-body">
                <div>
                  <span className="branch-card-kicker">Branch {index + 1}</span>
                  <h3>{branch.name}</h3>
                </div>
                <span className="branch-card-arrow">→</span>
                <p>{branch.address || "Address not configured"}</p>
                <span className="branch-card-cuisine">
                  {index === 0
                    ? "Traditional Pakistani cuisine · Chargha · Karahi · BBQ"
                    : "Expanded menu · Fast food · Dahi bhallay · Desi favorites"}
                </span>
                <span className="branch-card-availability">
                  {branch.ordering_enabled
                    ? "Online ordering available"
                    : "Online ordering unavailable"}
                </span>
              </div>
            </button>
          ))}
        </div>
        {!branches.length && !message ? (
          <div className="branch-selector-loading">Loading branches…</div>
        ) : null}
        {message ? <p className="branch-selector-message">{message}</p> : null}
      </section>
    </div>
  );
}
