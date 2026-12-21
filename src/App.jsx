import { useEffect, useMemo, useRef, useState } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { io } from "socket.io-client";
import {
  IconBuildingStore,
  IconLock,
  IconLogin,
  IconUser,
} from "@tabler/icons-react";
import { api, backendOrigin, productImageSrc } from "./lib/api";
import { formatMoney } from "./lib/money";
import { Layout } from "./components/Layout";
import { Dashboard } from "./pages/Dashboard";
import { Pos } from "./pages/Pos";
import { Products, Inventory } from "./pages/Catalog";
import { Deals } from "./pages/Deals";
import { Cash } from "./pages/Cash";
import { Sales, Returns, Purchases } from "./pages/Transactions";
import { Accounts, Reports, Settings } from "./pages/Admin";
import { TablesPage } from "./pages/Tables";
import { WaiterPage } from "./pages/Waiter";
import { Orders } from "./pages/Orders";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import { AppContext, useAppContext } from "./context/AppContext";
import { DEFAULT_FONT, DEFAULT_THEME, fontStack, normalizeFont, normalizeTheme } from "./lib/themes";
import { ToastViewport } from "./components/ToastViewport";
import { LoadingButton } from "./components/LoadingButton";
import { firstAllowedPath, hasPermission } from "./lib/permissions";

function LoginPage({ error, login, isLoginLoading, branding, onBranchSelected }) {
  const restaurantName = branding?.restaurantName || "Heera Chargha";
  const logoUrl = productImageSrc(branding?.logoUrl || "/logo.jpeg");
  const [branches, setBranches] = useState([]);
  const [selectedBranchId, setSelectedBranchId] = useState(() => localStorage.getItem("pos_branch_id") || "");
  const [branchDialogOpen, setBranchDialogOpen] = useState(() => !localStorage.getItem("pos_branch_id"));
  const backgroundUrl = productImageSrc(branding?.loginBackgroundImageUrl || "/bgImg.jpg");

  useEffect(() => {
    api("/api/public/branches", { method: "GET" })
      .then((result) => setBranches(result.branches || []))
      .catch(() => setBranches([]));
  }, []);
  async function chooseBranch(branch) {
    const branchId = String(branch.id);
    setSelectedBranchId(branchId);
    localStorage.setItem("pos_branch_id", branchId);
    try {
      await onBranchSelected?.(branchId);
    } finally {
      setBranchDialogOpen(false);
    }
  }

  return (
    <section
      className="relative grid min-h-screen overflow-hidden bg-neutral p-4 text-base-content"
    >
      <img
        src={backgroundUrl}
        alt=""
        
        className="absolute inset-0 h-full w-full object-cover object-center"
      />
      
      <div className="absolute inset-0 bg-gradient-to-br from-neutral/70 via-neutral/35 to-base-100/70" />
      <div className="absolute inset-0 bg-base-100/15 backdrop-blur-[1px]" />

      <div className="relative mx-auto grid w-full max-w-5xl items-center gap-5 lg:grid-cols-[1fr_420px]">
        <section className="hidden text-primary-content drop-shadow lg:block">
          <div className="badge badge-outline mb-4 border-primary-content/35 bg-primary-content/10 text-primary-content"><IconBuildingStore size={13} stroke={1.8} />Online restaurant system</div>
          <h1 className="max-w-lg text-3xl font-semibold leading-tight tracking-tight">A quieter workspace for fast restaurant operations.</h1>
          <p className="mt-4 max-w-md text-base leading-7 text-primary-content/80">Sales, inventory, cash, purchases, returns, and reports in one local system designed for daily use.</p>
        </section>

        <form className="card w-full justify-self-center border border-base-300/70 bg-base-100/90 shadow-lg shadow-neutral/10 backdrop-blur-xl" onSubmit={login}>
        <div className="card-body gap-4 p-7">
          <div>
          <img src={logoUrl} alt="" className="mb-3 h-14 w-auto rounded-box object-contain" />
          <h1 className="card-title text-2xl font-semibold leading-tight text-base-content">
            {restaurantName}
          </h1>
          <p className="mt-1 text-sm leading-6 text-base-content/60">Choose your branch before signing in.</p>
          </div>
          <button className="btn btn-outline btn-sm w-full" type="button" onClick={() => setBranchDialogOpen(true)}>{branches.find((branch) => String(branch.id) === String(selectedBranchId))?.name || "Choose branch"}</button>
          {error ? (
            <div className="alert alert-error py-2 text-sm">{error}</div>
          ) : null}
          <label className="form-control w-full gap-1">
            <span className="label-text flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-base-content/60"><IconUser size={13} stroke={1.8} />Username</span>
            <input
              className="input input-bordered input-sm w-full bg-base-100"
              name="username"
              autoComplete="username"
            />
          </label>
          <label className="form-control w-full gap-1">
            <span className="label-text flex items-center gap-1 text-xs font-medium uppercase tracking-wide text-base-content/60"><IconLock size={13} stroke={1.8} />Password</span>
            <input
              className="input input-bordered input-sm w-full bg-base-100"
              name="password"
              type="password"
              autoComplete="current-password"
            />
          </label>
          <div className="card-actions mt-1 justify-end gap-3">
            <LoadingButton className="btn btn-primary btn-sm min-w-28" loading={isLoginLoading} loadingText="Signing in" type="submit">
              <IconLogin size={15} stroke={1.8} />
              Login
            </LoadingButton>
          </div>
        </div>
      </form>
      </div>
      {branchDialogOpen ? <div className="fixed inset-0 z-50 grid place-items-center bg-neutral/65 p-4 backdrop-blur-sm"><div className="card w-full max-w-md border border-base-300 bg-base-100 shadow-2xl"><div className="card-body gap-4 p-6"><div className="flex items-center gap-3"><img src="/logo.jpeg" alt="Heera Chargha logo" className="h-14 w-14 rounded-box object-contain" /><div><p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Heera Chargha</p><h2 className="mt-1 text-2xl font-semibold">Choose your branch</h2></div></div><p className="text-sm text-base-content/60">Select your branch to continue to the POS login.</p><div className="grid gap-3">{branches.map((branch, index) => <button key={branch.id} className={`rounded-box border p-4 text-left transition hover:border-primary hover:bg-primary/5 ${String(branch.id) === String(selectedBranchId) ? "border-primary bg-primary/10" : "border-base-300"}`} type="button" onClick={() => chooseBranch(branch)}><div className="font-semibold">{branch.name}</div><div className="mt-1 text-xs text-base-content/60">{branch.address || (index === 0 ? "Main branch" : "Second branch")}</div></button>)}</div>{!branches.length ? <p className="text-sm text-error">Unable to load branches. Please refresh and try again.</p> : null}</div></div></div> : null}
    </section>
  );
}

function ProtectedRoute() {
  const { user, data } = useAppContext();
  if (!user) return <Navigate to="/login" replace />;
  if (!data) return <LoadingSkeleton />;
  return <Layout />;
}

function PermissionRoute({ permission, children }) {
  const { user } = useAppContext();
  const fallback = firstAllowedPath(user);
  if (!hasPermission(user, permission)) {
    return fallback ? <Navigate to={fallback} replace /> : (
      <div className="grid min-h-screen place-items-center bg-base-200 p-6">
        <div className="card max-w-md border border-base-300 bg-base-100">
          <div className="card-body text-center">
            <h1 className="text-lg font-semibold">Access denied</h1>
            <p className="text-sm text-base-content/60">This user has no assigned page access.</p>
          </div>
        </div>
      </div>
    );
  }
  return children;
}

function PublicOnlyLogin({ login, error, isLoginLoading, branding, onBranchSelected }) {
  const { user } = useAppContext();
  const location = useLocation();
  if (user) return <Navigate to={location.state?.from?.pathname || "/"} replace />;
  return <LoginPage login={login} error={error} isLoginLoading={isLoginLoading} branding={branding} onBranchSelected={onBranchSelected} />;
}

function DashboardRoute() {
  const { data, formatRs, refreshDashboard } = useAppContext();
  const navigate = useNavigate();
  useEffect(() => { refreshDashboard(); }, []);
  return <Dashboard data={data} formatRs={formatRs} navigate={navigate} />;
}

function PosRoute() {
  const { common, cart, setCart, receipt, setReceipt, refreshPos } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => { if (localStorage.getItem("pos_branch_id")) refreshPos(); }, []);
  if (!localStorage.getItem("pos_branch_id")) {
    return (
      <div className="grid min-h-[60vh] place-items-center p-6">
        <section className="card max-w-lg border border-base-300 bg-base-100 shadow-sm">
          <div className="card-body text-center">
            <h1 className="card-title justify-center text-xl">Select a branch for checkout</h1>
            <p className="text-sm leading-6 text-base-content/60">
              Checkout bills must belong to one branch. Choose a specific branch from the branch selector above, then open Checkout again.
            </p>
          </div>
        </section>
      </div>
    );
  }
  return <Pos {...common} cart={cart} setCart={setCart} receipt={receipt} setReceipt={setReceipt} location={location} navigate={navigate} />;
}

function ProductsRoute() {
  const { common, refreshProductsPage } = useAppContext();
  useEffect(() => { refreshProductsPage(); }, []);
  return <Products {...common} />;
}

function DealsRoute() {
  const { common, refreshDealsPage } = useAppContext();
  useEffect(() => { refreshDealsPage(); }, []);
  return <Deals {...common} />;
}

function InventoryRoute() {
  const { common, refreshInventoryPage } = useAppContext();
  useEffect(() => { refreshInventoryPage(); }, []);
  return <Inventory {...common} />;
}

function CashRoute() {
  const { common, refreshCash } = useAppContext();
  useEffect(() => { refreshCash(); }, []);
  return <Cash {...common} />;
}

function SalesRoute() {
  const { common, receipt, setReceipt, setSaleForReturn } = useAppContext();
  const navigate = useNavigate();
  return <Sales {...common} receipt={receipt} setReceipt={setReceipt} navigate={navigate} setSaleForReturn={setSaleForReturn} />;
}

function ReturnsRoute() {
  const { common, saleForReturn, setSaleForReturn, purchaseForReturn, setPurchaseForReturn } = useAppContext();
  return <Returns {...common} saleForReturn={saleForReturn} setSaleForReturn={setSaleForReturn} purchaseForReturn={purchaseForReturn} setPurchaseForReturn={setPurchaseForReturn} />;
}

function PurchasesRoute() {
  const { common, setPurchaseForReturn, refreshPurchasesPage } = useAppContext();
  const navigate = useNavigate();
  useEffect(() => { refreshPurchasesPage(); }, []);
  return <Purchases {...common} navigate={navigate} setPurchaseForReturn={setPurchaseForReturn} />;
}

function AccountsRoute() {
  const { common, refreshAccounts } = useAppContext();
  useEffect(() => { refreshAccounts(); }, []);
  return <Accounts {...common} />;
}

function ReportsRoute() {
  const { common, data } = useAppContext();
  return <Reports {...common} currencySymbol={data.settings.currency_symbol} />;
}

function SettingsRoute() {
  const { common } = useAppContext();
  return <Settings {...common} />;
}

function TablesRoute() {
  const { common, refreshTables } = useAppContext();
  const navigate = useNavigate();
  useEffect(() => {
    refreshTables();
    const timer = window.setInterval(refreshTables, 15000);
    return () => window.clearInterval(timer);
  }, []);
  return <TablesPage {...common} navigate={navigate} />;
}

function WaiterRoute() {
  const { common } = useAppContext();
  return <WaiterPage {...common} />;
}

function OrdersRoute() {
  const { common, refreshOrders } = useAppContext();
  useEffect(() => { refreshOrders(); }, []);
  return <Orders {...common} />;
}

export function App() {
  const [user, setUser] = useState(() =>
    JSON.parse(localStorage.getItem("pos_user") || "null"),
  );
  const [data, setData] = useState(null);
  const [cart, setCart] = useState([]);
  const [authError, setAuthError] = useState("");
  const [toasts, setToasts] = useState([]);
  const [receipt, setReceipt] = useState(null);
  const [saleForReturn, setSaleForReturn] = useState(null);
  const [purchaseForReturn, setPurchaseForReturn] = useState(null);
  const [socketOnline, setSocketOnline] = useState(false);
  const [pendingActions, setPendingActions] = useState({});
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  const [publicBranding, setPublicBranding] = useState(null);
  const pendingActionsRef = useRef({});
  const navigate = useNavigate();
  const activeTheme = normalizeTheme(data?.settings?.theme || localStorage.getItem("pos_theme") || DEFAULT_THEME);
  const activeFont = normalizeFont(data?.settings?.font_family || localStorage.getItem("pos_font_family") || DEFAULT_FONT);

  const formatRs = useMemo(
    () => (value) =>
      formatMoney(value, data?.settings?.currency_symbol || "Rs"),
    [data?.settings?.currency_symbol],
  );

  async function refreshPublicBranding(branchId = localStorage.getItem("pos_branch_id") || "") {
    const query = branchId ? `?branch_id=${encodeURIComponent(branchId)}` : "";
    try {
      const result = await api(`/api/public/site-config${query}`, { method: "GET" });
      setPublicBranding(result);
      return result;
    } catch (err) {
      return null;
    }
  }

  useEffect(() => {
    refreshPublicBranding();
  }, []);

  useEffect(() => {
    const faviconUrl = productImageSrc(publicBranding?.faviconUrl || "/heera-chargha-favicon.png");
    let link = document.querySelector('link[data-app-favicon]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "icon");
      link.setAttribute("data-app-favicon", "true");
      document.head.appendChild(link);
    }
    link.setAttribute("type", "image/png");
    link.setAttribute("href", faviconUrl);
  }, [publicBranding]);

  function flash(text, isError = false, options = {}) {
    if (!text) {
      setToasts([]);
      return;
    }
    const id = options.id || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const { id: _ignoredId, ...toastOptions } = options;
    setToasts((current) => [
      ...current.filter((toast) => toast.id !== id).slice(-2),
      { id, text, type: isError ? "error" : "success", duration: isError ? 4200 : 3000, ...toastOptions }
    ]);
  }

  function dismissToast(id) {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }

  function dismissOrderNotifications(orderId) {
    if (!orderId) return;
    setToasts((current) => current.filter((toast) => toast.orderId !== Number(orderId)));
  }

  function openOnlineOrder(orderId) {
    if (!orderId) return;
    dismissOrderNotifications(orderId);
    navigate(`/orders?order=${encodeURIComponent(orderId)}`);
  }

  async function withAction(actionKey, callback) {
    const key = actionKey || "api:unknown";
    if (pendingActionsRef.current[key]) {
      throw new Error("Please wait for the current request to finish.");
    }

    pendingActionsRef.current = { ...pendingActionsRef.current, [key]: true };
    setPendingActions(pendingActionsRef.current);
    try {
      return await callback();
    } finally {
      const next = { ...pendingActionsRef.current };
      delete next[key];
      pendingActionsRef.current = next;
      setPendingActions(next);
    }
  }

  function isActionPending(actionKey) {
    return Boolean(pendingActions[actionKey]);
  }

  async function request(path, body, method = "POST", actionKey) {
    const key = actionKey || `${method}:${path}`;
    return withAction(key, () => api(path, { body, method }));
  }

  function mergeData(patch) {
    if (!patch) return;
    setData((current) => ({ ...(current || {}), ...patch }));
  }

  async function refreshBootstrap() {
    const bootstrap = await api("/api/bootstrap", { method: "GET" });
    mergeData(bootstrap);
    return bootstrap;
  }

  async function refreshDashboard() {
    const summary = await api("/api/dashboard/summary", { method: "GET" });
    mergeData(summary);
    return summary;
  }

  async function refreshCatalogOptions() {
    const options = await api("/api/catalog/options", { method: "GET" });
    mergeData(options);
    return options;
  }

  async function refreshProductOptions(params = "") {
    const separator = params ? (params.startsWith("?") ? "" : "?") : "";
    const result = await api(`/api/products/options${separator}${params}`, { method: "GET" });
    mergeData({ products: result.products || result.rows || [] });
    return result;
  }

  async function refreshPos() {
    const [bootstrap, catalog, customers] = await Promise.all([
      api("/api/pos/bootstrap", { method: "GET" }),
      api("/api/pos/catalog?tab=all&page_size=all", { method: "GET" }),
      api("/api/accounts/options?account_type=customer&page_size=all", { method: "GET" })
    ]);
    mergeData({ ...bootstrap, products: catalog.products || [], deals: catalog.deals || [], customers: customers.customers || [] });
    return { bootstrap, catalog, customers };
  }

  async function refreshTables() {
    const overview = await api("/api/tables/overview", { method: "GET" });
    mergeData(overview);
    return overview;
  }

  async function refreshOrders() {
    const orders = await api("/api/orders/active?history_limit=50", { method: "GET" });
    mergeData(orders);
    return orders;
  }

  async function refreshCash() {
    const cash = await api("/api/cash/session", { method: "GET" });
    mergeData(cash);
    return cash;
  }

  async function refreshAccounts() {
    const [customers, suppliers] = await Promise.all([
      api("/api/accounts/options?account_type=customer&page_size=all", { method: "GET" }),
      api("/api/accounts/options?account_type=supplier&page_size=all", { method: "GET" })
    ]);
    mergeData({ customers: customers.customers || [], suppliers: suppliers.suppliers || [] });
    return { customers, suppliers };
  }

  async function refreshProductsPage() {
    const [options, products] = await Promise.all([
      refreshCatalogOptions(),
      api("/api/products/options?page_size=all", { method: "GET" })
    ]);
    mergeData({ products: products.products || products.rows || [] });
    return { options, products };
  }

  async function refreshDealsPage() {
    return await refreshProductOptions("active_only=true&page_size=all");
  }

  async function refreshInventoryPage() {
    const [options, products] = await Promise.all([
      refreshCatalogOptions(),
      api("/api/products/options?stock_only=true&active_only=true&page_size=all", { method: "GET" })
    ]);
    mergeData({ products: products.products || products.rows || [] });
    return { options, products };
  }

  async function refreshPurchasesPage() {
    const [options, products, suppliers] = await Promise.all([
      refreshCatalogOptions(),
      api("/api/products/options?stock_only=true&active_only=true&page_size=all", { method: "GET" }),
      api("/api/accounts/options?account_type=supplier&page_size=all", { method: "GET" })
    ]);
    mergeData({ products: products.products || products.rows || [], suppliers: suppliers.suppliers || [] });
    return { options, products, suppliers };
  }

  async function refreshSlices(refresh = []) {
    const tasks = new Set(refresh);
    const path = window.location.pathname || "/";
    const on = (...paths) => paths.includes(path);
    const calls = [];
    if (tasks.has("bootstrap") || tasks.has("settings")) calls.push(refreshBootstrap());
    if (tasks.has("dashboard") && on("/")) calls.push(refreshDashboard());
    if ((tasks.has("pos") || tasks.has("posCatalog")) && on("/pos")) calls.push(refreshPos());
    if (tasks.has("tables") && on("/tables")) calls.push(refreshTables());
    if (tasks.has("orders") && on("/orders")) calls.push(refreshOrders());
    if (tasks.has("cash") && on("/cash")) calls.push(refreshCash());
    if (tasks.has("accounts") && on("/accounts")) calls.push(refreshAccounts());
    if (tasks.has("posCustomers") && on("/pos")) calls.push(refreshAccounts());
    if ((tasks.has("products") || tasks.has("catalogOptions")) && on("/products")) calls.push(refreshProductsPage());
    if (tasks.has("inventory") && on("/inventory")) calls.push(refreshInventoryPage());
    if (tasks.has("purchases") && on("/purchases")) calls.push(refreshPurchasesPage());
    if (tasks.has("deals") && on("/deals")) calls.push(refreshDealsPage());
    await Promise.allSettled(calls);
  }

  async function applyDataResult(result) {
    if (typeof result === "function") {
      setData(result);
      return;
    }
    if (!result) return;
    if (result.bootstrap) mergeData(result.bootstrap);
    const fullPayloadKeys = ["app", "settings", "session", "dashboard", "categories", "products", "deals", "tables", "onlineOrders"];
    if (fullPayloadKeys.some((key) => Object.prototype.hasOwnProperty.call(result, key))) {
      mergeData(result);
    }
    if (Array.isArray(result.refresh)) {
      await refreshSlices(result.refresh);
    }
  }

  request.replaceData = applyDataResult;

  async function logout() {
    try {
      await api("/api/logout", {});
    } catch {
      // Local session cleanup should still happen if the server session is gone.
    }
    localStorage.removeItem("pos_user");
    localStorage.removeItem("pos_branch_id");
    setUser(null);
    setData(null);
    flash("");
    setAuthError("");
    navigate("/login", { replace: true });
  }

  useEffect(() => {
    if (!user) return;
    api("/api/bootstrap", { method: "GET" })
      .then((bootstrap) => setData(bootstrap))
      .catch(logout);
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setSocketOnline(false);
      return undefined;
    }
    const socket = io(backendOrigin(), {
      path: "/socket.io",
      transports: ["polling", "websocket"],
      reconnection: true,
      timeout: 5000,
      withCredentials: true,
      auth: { branchId: localStorage.getItem("pos_branch_id") || "" }
    });
    const markOnline = () => setSocketOnline(true);
    const markOffline = () => setSocketOnline(false);
    const refreshOrders = async (eventName, order) => {
      try {
        const next = await api("/api/orders/active?history_limit=50", { method: "GET" });
        mergeData(next);
        if (eventName === "online_order_created") {
          const receivedOrder = order || next.onlineOrders?.find((row) => row.status === "pending");
          const fulfillmentLabel = receivedOrder?.fulfillment_type === "pickup" ? "pickup" : "delivery";
          flash(`New ${fulfillmentLabel} order ${receivedOrder?.order_code ? `#${receivedOrder.order_code}` : "received"}.`, false, {
            id: receivedOrder?.id ? `online-order:${receivedOrder.id}` : undefined,
            orderId: receivedOrder?.id,
            persist: true,
            duration: 0,
            onClick: receivedOrder?.id ? () => openOnlineOrder(receivedOrder.id) : undefined
          });
          try {
            const context = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.frequency.value = 880;
            gain.gain.value = 0.05;
            oscillator.connect(gain);
            gain.connect(context.destination);
            oscillator.start();
            oscillator.stop(context.currentTime + 0.16);
          } catch {
            // Browser may block audio until staff interacts with the page.
          }
        }
      } catch (err) {
        flash(err.message, true);
      }
    };
    socket.on("connect", markOnline);
    socket.on("disconnect", markOffline);
    socket.on("connect_error", markOffline);
    socket.on("online_order_created", (order) => refreshOrders("online_order_created", order));
    socket.on("online_order_updated", (order) => refreshOrders("online_order_updated", order));
    socket.on("online_order_assigned", (order) => refreshOrders("online_order_assigned", order));
    const playStaffAlert = () => {
      try {
        const context = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        oscillator.frequency.value = 880;
        gain.gain.value = 0.05;
        oscillator.connect(gain);
        gain.connect(context.destination);
        oscillator.start();
        oscillator.stop(context.currentTime + 0.2);
      } catch {
        // The browser may block audio until staff interacts with the page.
      }
    };
    const refreshTableView = async () => {
      try {
        if (hasPermission(user, "tables")) mergeData(await api("/api/tables/overview", { method: "GET" }));
        else if (hasPermission(user, "waiter")) mergeData(await api("/api/waiter/overview", { method: "GET" }));
      } catch {
        // The notification is still useful when a role cannot refresh table data.
      }
    };
    const staffTableAlert = (eventName, detail = {}) => {
      if (Number(detail.waiter_id) === Number(user.id)) return;
      refreshTableView();
      const tableName = detail.table_name || `Table ${detail.table_id || ""}`.trim();
      const isBill = eventName === "table_bill_requested";
      const isCreated = eventName === "table_order_created";
      const isAvailable = eventName === "table_marked_available";
      const text = isBill
        ? `${tableName} requested the bill. Cashier attention needed.`
        : isAvailable
          ? `${tableName} is available for guests; its existing bill remains open.`
        : isCreated
          ? `New waiter order for ${tableName} sent to the kitchen.`
          : `Waiter updated the order for ${tableName}.`;
      const notificationId = `${eventName}:${detail.table_id}:${detail.sale_id || ""}`;
      flash(text, false, {
        id: notificationId,
        persist: true,
        duration: 0,
        onClick: () => {
          dismissToast(notificationId);
          navigate(hasPermission(user, "tables") ? "/tables" : hasPermission(user, "pos") ? "/pos" : "/waiter");
        }
      });
      playStaffAlert();
    };
    const onTableOrderCreated = (detail) => staffTableAlert("table_order_created", detail);
    const onTableOrderUpdated = (detail) => staffTableAlert("table_order_updated", detail);
    const onTableBillRequested = (detail) => staffTableAlert("table_bill_requested", detail);
    const onTableMarkedAvailable = (detail) => staffTableAlert("table_marked_available", detail);
    socket.on("table_order_created", onTableOrderCreated);
    socket.on("table_order_updated", onTableOrderUpdated);
    socket.on("table_bill_requested", onTableBillRequested);
    socket.on("table_marked_available", onTableMarkedAvailable);
    return () => {
      socket.off("connect", markOnline);
      socket.off("disconnect", markOffline);
      socket.off("connect_error", markOffline);
      socket.off("table_order_created", onTableOrderCreated);
      socket.off("table_order_updated", onTableOrderUpdated);
      socket.off("table_bill_requested", onTableBillRequested);
      socket.off("table_marked_available", onTableMarkedAvailable);
      socket.disconnect();
      setSocketOnline(false);
    };
  }, [user?.id]);

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
    localStorage.setItem("pos_theme", activeTheme);
  }, [activeTheme]);

  useEffect(() => {
    document.documentElement.style.setProperty("--app-font-family", fontStack(activeFont));
    localStorage.setItem("pos_font_family", activeFont);
  }, [activeFont]);

  async function login(event) {
    event.preventDefault();
    if (isLoginLoading) return;
    const form = new FormData(event.currentTarget);
    if (!localStorage.getItem("pos_branch_id")) {
      setAuthError("Select a branch before signing in.");
      return;
    }
    setIsLoginLoading(true);
    try {
      const result = await api("/api/login", {
        body: {
          username: form.get("username"),
          password: form.get("password"),
        },
      });
      setUser(result.user);
      setData(result.bootstrap || result.data);
      localStorage.setItem("pos_user", JSON.stringify(result.user));
      const assignedBranches = (result.user.branch_ids || []).map(Number).filter(Number.isFinite);
      if (result.user.role !== "Admin" && assignedBranches.length) {
        localStorage.setItem("pos_branch_id", String(assignedBranches[0]));
      } else if (result.user.role !== "Admin") {
        localStorage.removeItem("pos_branch_id");
      }
      navigate(firstAllowedPath(result.user) || "/login", { replace: true });
      setAuthError("");
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setIsLoginLoading(false);
    }
  }

  const common = data ? { data, request, flash, setData: applyDataResult, formatRs, isActionPending, withAction, dismissOrderNotifications, user } : null;
  const contextValue = {
    user,
    data,
    toasts,
    cart,
    setCart,
    receipt,
    setReceipt,
    saleForReturn,
    setSaleForReturn,
    purchaseForReturn,
    setPurchaseForReturn,
    socketOnline,
    setUser,
    formatRs,
    request,
    isActionPending,
    withAction,
    flash,
    logout,
    refreshBootstrap,
    refreshDashboard,
    refreshPos,
    refreshProductsPage,
    refreshDealsPage,
    refreshInventoryPage,
    refreshPurchasesPage,
    refreshAccounts,
    refreshTables,
    refreshOrders,
    refreshCash,
    common,
  };

  return (
    <AppContext.Provider value={contextValue}>
      <div data-theme={activeTheme}>
        <ToastViewport toasts={toasts} dismiss={dismissToast} />
        <Routes>
          <Route path="/login" element={<PublicOnlyLogin login={login} error={authError} isLoginLoading={isLoginLoading} branding={publicBranding} onBranchSelected={refreshPublicBranding} />} />
          <Route element={<ProtectedRoute />}>
            <Route index element={<PermissionRoute permission="dashboard"><DashboardRoute /></PermissionRoute>} />
            <Route path="pos" element={<PermissionRoute permission="pos"><PosRoute /></PermissionRoute>} />
            <Route path="products" element={<PermissionRoute permission="products"><ProductsRoute /></PermissionRoute>} />
            <Route path="deals" element={data?.settings?.website_deals_enabled === "false" ? <Navigate to="/" replace /> : <PermissionRoute permission="deals"><DealsRoute /></PermissionRoute>} />
            <Route path="inventory" element={<PermissionRoute permission="inventory"><InventoryRoute /></PermissionRoute>} />
            <Route path="cash" element={<PermissionRoute permission="cash"><CashRoute /></PermissionRoute>} />
            <Route path="sales" element={<PermissionRoute permission="sales"><SalesRoute /></PermissionRoute>} />
            <Route path="returns" element={<PermissionRoute permission="returns"><ReturnsRoute /></PermissionRoute>} />
            <Route path="purchases" element={<PermissionRoute permission="purchases"><PurchasesRoute /></PermissionRoute>} />
            <Route path="accounts" element={<PermissionRoute permission="accounts"><AccountsRoute /></PermissionRoute>} />
            <Route path="reports" element={<PermissionRoute permission="reports"><ReportsRoute /></PermissionRoute>} />
            <Route path="tables" element={<PermissionRoute permission="tables"><TablesRoute /></PermissionRoute>} />
            <Route path="waiter" element={<PermissionRoute permission="waiter"><WaiterRoute /></PermissionRoute>} />
            <Route path="orders" element={<PermissionRoute permission="orders"><OrdersRoute /></PermissionRoute>} />
            <Route path="settings/*" element={<PermissionRoute permission="settings"><SettingsRoute /></PermissionRoute>} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </AppContext.Provider>
  );
}
