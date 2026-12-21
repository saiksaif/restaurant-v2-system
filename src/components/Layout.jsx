import {
  IconArrowRight,
  IconAdjustments,
  IconBuildingStore,
  IconCash,
  IconChartBar,
  IconCheck,
  IconCreditCardRefund,
  IconHistory,
  IconLayoutDashboard,
  IconLogout,
  IconMenu2,
  IconPhoto,
  IconClipboardList,
  IconPackage,
  IconRosetteDiscount,
  IconPlugConnected,
  IconPlugConnectedX,
  IconReceipt,
  IconSettings,
  IconShoppingCart,
  IconTruckDelivery,
  IconUsers,
} from "@tabler/icons-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAppContext } from "../context/AppContext";
import { hasPermission, isFullAccess } from "../lib/permissions";
import { api, uploadUserImage, productImageSrc } from "../lib/api";
import { Modal } from "./Modal";
import { LoadingButton } from "./LoadingButton";
import { ProgressiveImage } from "./ProgressiveImage";

const nav = [
  { path: "/", permission: "dashboard", label: "Dashboard", hint: "Overview", icon: IconLayoutDashboard, tone: "primary" },
  { path: "/pos", permission: "pos", label: "Checkout", hint: "Sales", icon: IconShoppingCart, tone: "success", mobileHidden: true },
  { path: "/orders", permission: "orders", label: "Online Orders", hint: "Delivery", icon: IconClipboardList, tone: "info" },
  { path: "/tables", permission: "tables", label: "Tables", hint: "Dining", icon: IconBuildingStore, tone: "secondary" },
  { path: "/waiter", permission: "waiter", label: "Waiter", hint: "Table orders", icon: IconReceipt, tone: "success" },
  { path: "/products", permission: "products", label: "Products", hint: "Catalog", icon: IconPackage, tone: "accent" },
  { path: "/deals", permission: "deals", label: "Deals", hint: "Bundles", icon: IconRosetteDiscount, tone: "warning" },
  { path: "/inventory", permission: "inventory", label: "Inventory", hint: "Stock", icon: IconAdjustments, tone: "primary" },
  { path: "/cash", permission: "cash", label: "Cash Register", hint: "Register", icon: IconCash, tone: "success" },
  { path: "/sales", permission: "sales", label: "Sales History", hint: "Orders", icon: IconHistory, tone: "info" },
  { path: "/returns", permission: "returns", label: "Returns", hint: "Refunds", icon: IconCreditCardRefund, tone: "error" },
  { path: "/purchases", permission: "purchases", label: "Purchases", hint: "Supply", icon: IconTruckDelivery, tone: "secondary" },
  { path: "/accounts", permission: "accounts", label: "Accounts", hint: "Parties", icon: IconUsers, tone: "accent" },
  { path: "/reports", permission: "reports", label: "Reports", hint: "Insights", icon: IconChartBar, tone: "warning" },
  { path: "/settings", permission: "settings", label: "Settings", hint: "System", icon: IconSettings, tone: "neutral" }
];

const branchOnlyPaths = new Set([
  "/pos", "/products", "/deals", "/inventory", "/cash", "/sales",
  "/returns", "/purchases", "/accounts", "/tables", "/waiter", "/orders", "/reports",
]);

const navToneClasses = {
  primary: {
    icon: "bg-primary text-primary-content ring-primary/30",
    dot: "bg-primary",
    active: "bg-primary/10 text-base-content ring-primary/20",
    hover: "hover:bg-primary/5 hover:text-primary"
  },
  secondary: {
    icon: "bg-secondary text-secondary-content ring-secondary/30",
    dot: "bg-secondary",
    active: "bg-secondary/10 text-base-content ring-secondary/20",
    hover: "hover:bg-secondary/5 hover:text-secondary"
  },
  accent: {
    icon: "bg-accent text-accent-content ring-accent/30",
    dot: "bg-accent",
    active: "bg-accent/10 text-base-content ring-accent/20",
    hover: "hover:bg-accent/5 hover:text-accent"
  },
  info: {
    icon: "bg-info text-info-content ring-info/30",
    dot: "bg-info",
    active: "bg-info/10 text-base-content ring-info/20",
    hover: "hover:bg-info/5 hover:text-info"
  },
  success: {
    icon: "bg-success text-success-content ring-success/30",
    dot: "bg-success",
    active: "bg-success/10 text-base-content ring-success/20",
    hover: "hover:bg-success/5 hover:text-success"
  },
  warning: {
    icon: "bg-warning text-warning-content ring-warning/30",
    dot: "bg-warning",
    active: "bg-warning/10 text-base-content ring-warning/20",
    hover: "hover:bg-warning/5 hover:text-warning"
  },
  error: {
    icon: "bg-error text-error-content ring-error/30",
    dot: "bg-error",
    active: "bg-error/10 text-base-content ring-error/20",
    hover: "hover:bg-error/5 hover:text-error"
  },
  neutral: {
    icon: "bg-neutral text-neutral-content ring-neutral/30",
    dot: "bg-neutral",
    active: "bg-base-200 text-base-content ring-base-300",
    hover: "hover:bg-base-200 hover:text-base-content"
  }
};

function time12h(value, fallback = "18:00") {
  const text = String(value || fallback);
  const match = text.match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return text;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return text;
  const suffix = hour >= 12 ? "PM" : "AM";
  const hour12 = hour % 12 || 12;
  return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

function NavItem({ item, onClick, variant = "sidebar" }) {
  const Icon = item.icon;
  const isMobile = variant === "mobile";
  const tone = navToneClasses[item.tone] || navToneClasses.neutral;

  return (
    <li className={isMobile ? "w-full" : "lg:w-full"}>
      <NavLink
        to={item.path}
        end={item.path === "/"}
        onClick={onClick}
        className={({ isActive }) => isMobile
          ? `group flex w-full justify-start rounded-md px-1 py-3 text-sm transition-colors ${isActive ? tone.active : `text-base-content ${tone.hover}`}`
          : `group justify-start rounded-md px-2.5 py-1 text-sm ring-1 ring-transparent transition-colors lg:w-full ${isActive ? tone.active : `text-base-content hover:bg-base-200 ${tone.hover}`}`}
      >
        {({ isActive }) => (
          <span className="flex w-full items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-md ring-1 ${tone.icon}`}>
                <Icon size={17} stroke={1.9} />
              </span>
              <span className="min-w-0">
                <span className="block truncate font-medium">{item.label}</span>
                <span className={`block text-[11px] leading-tight ${isActive ? "text-base-content/60" : "text-base-content/45"}`}>{item.hint}</span>
              </span>
            </span>
            {isMobile && isActive ? <span className={`h-2 w-2 rounded-full ${tone.dot}`} /> : null}
          </span>
        )}
      </NavLink>
    </li>
  );
}

export function Layout() {
  const { user, setUser, data, logout, formatRs, socketOnline, flash, isActionPending, withAction } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [branchToOpen, setBranchToOpen] = useState("");
  const selectedBranchId = localStorage.getItem("pos_branch_id") || "";
  const hasConcreteBranch = Boolean(selectedBranchId && selectedBranchId !== "all");
  const allBranchesSelected = isFullAccess(user) && !hasConcreteBranch;
  const dealsSectionAvailable = hasConcreteBranch && data.settings?.website_deals_enabled !== "false";
  const allowedNav = nav.filter((item) =>
    hasPermission(user, item.permission) &&
    !(allBranchesSelected && branchOnlyPaths.has(item.path)) &&
    (item.path !== "/deals" || dealsSectionAvailable),
  );
  const mobileNav = allowedNav.filter((item) => !item.mobileHidden);
  const activePage = nav.find((item) => hasPermission(user, item.permission) && (
    item.path === location.pathname || (item.path === "/settings" && location.pathname.startsWith("/settings/"))
  )) || allowedNav[0] || nav[0];
  const openRegister = Boolean(data.session);
  const onlineOrdersEnabled = data.settings?.online_orders_enabled !== "false";
  const onlineOrderWindow = `${time12h(data.settings?.restaurant_open_time, "12:00")} - ${time12h(data.settings?.restaurant_close_time, "05:00")} Pakistan time`;
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ name: user.name || "", profile_image_url: user.profile_image_url || "" });
  const [passwordForm, setPasswordForm] = useState({ current_password: "", new_password: "" });
  const [branches, setBranches] = useState([]);
  const [branchLoading, setBranchLoading] = useState(false);

  const branchSelectionRequired = allBranchesSelected && branchOnlyPaths.has(location.pathname);

  useEffect(() => {
    if (location.pathname === "/deals" && hasConcreteBranch && !dealsSectionAvailable) {
      navigate("/", { replace: true });
    }
  }, [dealsSectionAvailable, hasConcreteBranch, location.pathname, navigate]);

  useEffect(() => {
    const activeBranches = branches.filter((branch) => branch.is_active);
    setBranchToOpen(activeBranches.length === 1 ? String(activeBranches[0].id) : "");
  }, [allBranchesSelected, branches, location.pathname]);

  useEffect(() => {
    setBranchLoading(true);
    api("/api/branch-context", { method: "GET" }).then((result) => { const next = result.branches || []; setBranches(next); if (user.role !== "Admin" && next.length) { const current = Number(localStorage.getItem("pos_branch_id")); const allowed = next.some((branch) => Number(branch.id) === current); if (!allowed) localStorage.setItem("pos_branch_id", String(next[0].id)); } else if (user.role !== "Admin") localStorage.removeItem("pos_branch_id"); }).catch(() => {}).finally(() => setBranchLoading(false));
  }, [user.role]);


  function switchBranch(event) {
    const value = event.target.value;
    if (value === "all") localStorage.removeItem("pos_branch_id");
    else localStorage.setItem("pos_branch_id", value);
    window.location.reload();
  }

  function continueWithBranch() {
    if (!branchToOpen || !branches.some((branch) => branch.is_active && String(branch.id) === String(branchToOpen))) return;
    localStorage.setItem("pos_branch_id", String(branchToOpen));
    window.location.reload();
  }

  function openProfile() {
    setProfileForm({ name: user.name || "", profile_image_url: user.profile_image_url || "" });
    setPasswordForm({ current_password: "", new_password: "" });
    setProfileOpen(true);
  }

  async function chooseProfileImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const result = await withAction("profile:image", () => uploadUserImage(file));
      setProfileForm((current) => ({ ...current, profile_image_url: result.image_url }));
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    try {
      const result = await withAction("profile:save", () => api("/api/me/profile", { body: profileForm }));
      setUser(result.user);
      localStorage.setItem("pos_user", JSON.stringify(result.user));
      setProfileOpen(false);
      flash("Profile updated.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function savePassword(event) {
    event.preventDefault();
    try {
      await withAction("profile:password", () => api("/api/me/password", { body: passwordForm }));
      setPasswordForm({ current_password: "", new_password: "" });
      flash("Password changed.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  return (
    <div className="relative min-h-screen bg-base-200 text-base-content lg:grid lg:grid-cols-[188px_1fr]">
      <aside className="sticky top-0 z-30 hidden border-b border-base-300 bg-base-100/95 p-2 lg:flex lg:h-screen lg:flex-col lg:overflow-hidden lg:border-b-0 lg:border-r">
        <div className="mb-2 min-w-38 shrink-0 flex justify-center">
          {/* <div className="grid h-9 w-9 place-items-center rounded-box bg-primary text-primary-content"><IconBuildingStore size={18} stroke={1.8} /></div>
          <div className="min-w-0">
            <div className="truncate text-base font-semibold">{data.app?.restaurant_name || "Deli Restaurant System"}</div>
            <div className="text-[11px] text-base-content/55">Restaurant operations</div>
          </div> */}
          <img src={"/logo.jpeg"} alt="Heera Chargha logo" className="h-24 w-auto rounded-box object-contain" />
        </div>

        {!allBranchesSelected ? <div className="mb-2 hidden shrink-0 rounded-box border border-base-300 bg-base-200/60 p-2 lg:block">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-base-content/60">Register</span>
            <span className={`badge badge-sm ${openRegister ? "badge-success" : "badge-neutral"}`}>{openRegister ? "Open" : "Closed"}</span>
          </div>
          <div className="mt-1 text-base font-semibold">{openRegister ? formatRs(data.session.expected_cash) : formatRs(0)}</div>
        </div> : null}

        <nav className="sidebar-scroll min-h-0 flex-1 overflow-y-auto pr-1">
          <ul className="menu gap-1 p-0 lg:w-full">
            {allowedNav.map((item) => <NavItem item={item} key={item.path} />)}
          </ul>
        </nav>
      </aside>

      <main className="relative z-10 min-w-0">
        <div className="sticky top-0 z-20 border-b border-base-300 bg-base-100/95 px-3 py-2 lg:px-5">
          <div className="flex w-full items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <button className="btn btn-ghost btn-sm btn-square lg:hidden" type="button" onClick={() => setMobileMenuOpen(true)} aria-label="Open navigation menu">
                <IconMenu2 size={20} stroke={1.8} />
              </button>
              <div className="min-w-0">
                <div className="truncate text-[11px] font-medium uppercase tracking-[0.14em] text-base-content/45">{activePage.hint}</div>
                <div className="truncate text-lg font-semibold tracking-tight sm:text-xl">{activePage.label}</div>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
              {branches.length > 1 ? <label className="hidden items-center gap-2 md:flex"><span className="text-xs text-base-content/55">Branch</span><select className="select select-bordered select-sm max-w-44" value={localStorage.getItem("pos_branch_id") || (isFullAccess(user) ? "all" : String(branches[0]?.id || ""))} onChange={switchBranch} disabled={branchLoading}>{isFullAccess(user) ? <option value="all">All branches</option> : null}{branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label> : null}
              {!allBranchesSelected ? <div
                className={`hidden items-center gap-2 rounded-md border px-3 py-1.5 text-xs shadow-sm md:inline-flex ${
                  onlineOrdersEnabled
                    ? "border-success/25 bg-success/10 text-success"
                    : "border-error/25 bg-error/10 text-error"
                }`}
                title={`Online ordering ${onlineOrdersEnabled ? "enabled" : "disabled"} · ${onlineOrderWindow}`}
              >
                <span className={`h-2 w-2 rounded-full ${onlineOrdersEnabled ? "bg-success" : "bg-error"}`} />
                <span className="font-semibold">{onlineOrdersEnabled ? "Online orders on" : "Online orders off"}</span>
                <span className="hidden text-base-content/50 xl:inline">{onlineOrderWindow}</span>
              </div> : null}
              {!allBranchesSelected ? <span className={`badge hidden sm:inline-flex ${openRegister ? "badge-success" : "badge-outline"}`}>{openRegister ? `Register ${formatRs(data.session.expected_cash)}` : "Register closed"}</span> : null}
              <span
                className={`hidden min-w-[120px] items-center justify-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold shadow-sm sm:inline-flex ${
                  socketOnline ? "bg-success text-success-content" : "bg-error text-error-content"
                }`}
                title={socketOnline ? "Socket connected" : "Socket disconnected"}
              >
                {socketOnline ? <IconPlugConnected size={13} stroke={2} /> : <IconPlugConnectedX size={13} stroke={2} />}
                {socketOnline ? "Online" : "Offline"}
              </span>
              <div className="dropdown dropdown-end">
                <button tabIndex={0} className="btn btn-ghost btn-sm">
                  {user.profile_image_url ? <ProgressiveImage src={productImageSrc(user.profile_image_url)} alt="" className="h-7 w-7 rounded-full" /> : <span className="grid h-7 w-7 place-items-center rounded-full bg-neutral text-xs text-neutral-content">{user.name?.[0] || "A"}</span>}
                  <span className="hidden text-left sm:block">
                    <span className="block text-sm font-medium">{user.name}</span>
                    <span className="block text-[11px] text-base-content/55">{user.role}</span>
                  </span>
                </button>
                <ul tabIndex={0} className="menu dropdown-content z-[1] mt-3 w-52 rounded-box border border-base-300 bg-base-100 p-2 shadow-lg">
                  <li><button onClick={openProfile}><IconPhoto size={16} stroke={1.8} />Profile</button></li>
                  {hasPermission(user, "settings") ? <li><button onClick={() => navigate("/settings")}><IconSettings size={16} stroke={1.8} />Settings</button></li> : null}
                  <li><button onClick={logout}><IconLogout size={16} stroke={1.8} />Logout</button></li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        <div className="w-full p-2.5 sm:p-3 lg:p-5">
          <div className="min-w-0 animate-rise-in">
            {branchSelectionRequired ? (
              <section className="mx-auto max-w-5xl py-2 sm:py-5">
                <header className="mb-6 max-w-2xl sm:mb-8">
                  <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Choose a branch</h1>
                  <p className="mt-2 text-sm leading-6 text-base-content/65 sm:text-base">Select the kitchen you want to work with. We’ll open <span className="font-semibold text-base-content">{activePage.label}</span> for that branch.</p>
                </header>

                {branchLoading ? (
                  <div className="flex min-h-48 items-center justify-center gap-3 rounded-xl border border-base-300 bg-base-100 text-sm text-base-content/60">
                    <span className="loading loading-spinner loading-sm text-primary" aria-hidden="true" />
                    Loading branches
                  </div>
                ) : branches.some((branch) => branch.is_active) ? (
                  <fieldset className="grid gap-4 sm:grid-cols-2 sm:gap-5">
                    <legend className="sr-only">Choose a branch for {activePage.label}</legend>
                    {branches.filter((branch) => branch.is_active).map((branch, index) => {
                      const isSelected = String(branch.id) === String(branchToOpen);
                      const branchIdentity = `${branch.name || ""} ${branch.slug || ""}`;
                      const branchImage = /temple[ -]?road|main[ -]?branch/i.test(branchIdentity)
                        ? "/branch-main.png"
                        : "/branch-second.png";
                      return (
                        <label
                          className={`group block cursor-pointer overflow-hidden rounded-xl border bg-base-100 transition duration-150 hover:-translate-y-0.5 hover:shadow-md focus-within:ring-2 focus-within:ring-primary/35 ${isSelected ? "border-primary ring-1 ring-primary/25" : "border-base-300 hover:border-base-content/25"}`}
                          key={branch.id}
                        >
                          <input
                            aria-label={branch.name}
                            className="sr-only"
                            type="radio"
                            name="branch-choice"
                            value={String(branch.id)}
                            checked={isSelected}
                            onChange={() => setBranchToOpen(String(branch.id))}
                          />
                          <div className="h-36 overflow-hidden bg-base-200 sm:h-40">
                            <img
                              alt=""
                              className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.025]"
                              src={branchImage}
                            />
                          </div>
                          <div className="flex items-start justify-between gap-4 p-4 sm:p-5">
                            <div className="min-w-0">
                              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-base-content/50">Branch {String(index + 1).padStart(2, "0")}</span>
                              <h2 className="mt-1 text-lg font-semibold leading-tight">{branch.name}</h2>
                              <p className="mt-2 text-sm leading-5 text-base-content/60">{branch.address || "Address not configured"}</p>
                            </div>
                            <span className={`mt-1 grid h-6 w-6 shrink-0 place-items-center rounded-full border ${isSelected ? "border-primary bg-primary text-primary-content" : "border-base-300 bg-base-100 text-transparent"}`} aria-hidden="true">
                              {isSelected ? <IconCheck size={14} stroke={2.5} /> : null}
                            </span>
                          </div>
                        </label>
                      );
                    })}
                  </fieldset>
                ) : (
                  <div className="rounded-xl border border-error/25 bg-error/5 p-5 text-sm text-error">No active branches are available. Check the branch setup and try again.</div>
                )}

                <footer className="mt-5 flex flex-col-reverse gap-3 border-t border-base-300 pt-5 sm:mt-7 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-sm text-base-content/55">You can change your branch later.</p>
                  <button className="btn btn-primary w-full gap-2 sm:w-auto" type="button" onClick={continueWithBranch} disabled={!branchToOpen || branchLoading}>
                    Continue to {activePage.label}
                    <IconArrowRight size={17} stroke={1.8} />
                  </button>
                </footer>
              </section>
            ) : <Outlet />}
          </div>
        </div>
      </main>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-[900] lg:hidden">
          <button className="absolute inset-0 bg-neutral/45" type="button" aria-label="Close navigation menu" onClick={() => setMobileMenuOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[82vh] overflow-y-auto rounded-t-box border border-base-300 bg-base-100 p-4 shadow-2xl">
            <div className="mb-2">
              <div className="min-w-0">
                <div className="truncate text-base font-semibold">{data.app?.restaurant_name || "Deli Restaurant System"}</div>
                <div className="text-xs text-base-content/55">Mobile navigation</div>
              </div>
            </div>
            {!allBranchesSelected ? <div className="mb-3 flex items-center gap-2 text-xs text-base-content/60">
              <span className={`h-2 w-2 rounded-full ${openRegister ? "bg-success" : "bg-base-content/30"}`} />
              <span>Register {openRegister ? `open · ${formatRs(data.session.expected_cash)}` : "closed"}</span>
            </div> : null}
            {!allBranchesSelected ? <div className="mb-3 flex items-center gap-2 rounded-box border border-base-300 bg-base-200/60 p-2 text-xs">
              <span className={`h-2 w-2 rounded-full ${onlineOrdersEnabled ? "bg-success" : "bg-error"}`} />
              <span className="font-semibold">{onlineOrdersEnabled ? "Online orders on" : "Online orders off"}</span>
              <span className="text-base-content/55">{onlineOrderWindow}</span>
            </div> : null}
            <ul className="divide-y divide-base-300 border-y border-base-300">
              {mobileNav.map((item) => <NavItem item={item} key={item.path} onClick={() => setMobileMenuOpen(false)} variant="mobile" />)}
            </ul>
            <div className="mt-3 text-xs leading-5 text-base-content/55">
              Choose a branch to open branch-specific operations.
            </div>
          </div>
        </div>
      ) : null}

      <Modal open={profileOpen} title="Profile" onClose={() => setProfileOpen(false)} size="max-w-xl">
        <div className="grid gap-5">
          <form className="grid gap-3" onSubmit={saveProfile}>
            <div className="flex items-center gap-3">
              {profileForm.profile_image_url ? <ProgressiveImage src={productImageSrc(profileForm.profile_image_url)} alt="" className="h-16 w-16 rounded-full" /> : <span className="grid h-16 w-16 place-items-center rounded-full bg-neutral text-xl text-neutral-content">{profileForm.name?.[0] || "U"}</span>}
              <label className="btn btn-outline btn-sm">
                <IconPhoto size={15} stroke={1.8} />
                Change photo
                <input className="hidden" type="file" accept="image/png,image/webp" onChange={chooseProfileImage} />
              </label>
            </div>
            <label className="form-control w-full">
              <span className="label-text">Name</span>
              <input className="input input-bordered w-full" value={profileForm.name} onChange={(event) => setProfileForm({ ...profileForm, name: event.target.value })} />
            </label>
            <div className="modal-action">
              <LoadingButton className="btn btn-primary" loading={isActionPending?.("profile:save") || isActionPending?.("profile:image")} loadingText="Saving" type="submit">Save profile</LoadingButton>
            </div>
          </form>
          <form className="grid gap-3 border-t border-base-300 pt-4" onSubmit={savePassword}>
            <label className="form-control w-full">
              <span className="label-text">Current password</span>
              <input className="input input-bordered w-full" type="password" value={passwordForm.current_password} onChange={(event) => setPasswordForm({ ...passwordForm, current_password: event.target.value })} />
            </label>
            <label className="form-control w-full">
              <span className="label-text">New password</span>
              <input className="input input-bordered w-full" type="password" value={passwordForm.new_password} onChange={(event) => setPasswordForm({ ...passwordForm, new_password: event.target.value })} />
            </label>
            <div className="modal-action">
              <LoadingButton className="btn btn-outline" loading={isActionPending?.("profile:password")} loadingText="Saving" type="submit">Change password</LoadingButton>
            </div>
          </form>
        </div>
      </Modal>
    </div>
  );
}
