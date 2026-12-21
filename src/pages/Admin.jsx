import { useEffect, useState } from "react";
import { IconEdit, IconPlus, IconTrash } from "@tabler/icons-react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Table } from "../components/Table";
import { Modal } from "../components/Modal";
import { LoadingButton } from "../components/LoadingButton";
import { RadialTimePicker } from "../components/RadialTimePicker";
import {
  api,
  productImageSrc,
  uploadBrandLogo,
  uploadLoginBackground,
} from "../lib/api";
import { cents, formatMinorAmount } from "../lib/money";
import {
  AVAILABLE_FONTS,
  AVAILABLE_THEMES,
  DEFAULT_FONT,
  DEFAULT_THEME,
  fontLabel,
  normalizeFont,
  normalizeTheme,
  themeLabel,
} from "../lib/themes";
import { useAppContext } from "../context/AppContext";
import {
  canDelete,
  canEdit,
  firstAllowedPath,
  isFullAccess,
  PAGE_PERMISSIONS,
  PERMISSION_ACTIONS,
  permissionKeys,
  permissionsLabel,
} from "../lib/permissions";
import { formatPakistanDateTime } from "../lib/dateTime";

const settingsTabs = [
  { id: "restaurant", label: "Restaurant", group: "Restaurant" },
  { id: "branding", label: "Branding", group: "Branding" },
  { id: "hours", label: "Hours", group: "Restaurant hours" },
  { id: "delivery", label: "Delivery", group: "Delivery" },
  { id: "website", label: "Website", group: "Online Ordering" },
  { id: "discounts", label: "Discounts", group: "Menu Discount" },
  { id: "taxes", label: "Taxes & Receipt", group: "Taxes And Receipt" },
  { id: "users", label: "Users" },
  { id: "roles", label: "Roles" },
  { id: "branches", label: "Branches" },
  { id: "audit", label: "Audit logs" },
];

const settingsValueKeys = {
  restaurant: ["restaurant_name", "restaurant_phone", "restaurant_address", "restaurant_website", "restaurant_email", "restaurant_tax_number", "currency_symbol", "theme", "font_family"],
  branding: ["restaurant_logo_url", "login_background_image_url", "favicon_url"],
  hours: ["restaurant_open_time", "restaurant_close_time"],
  delivery: ["restaurant_latitude", "restaurant_longitude", "delivery_radius_km", "delivery_max_duration_minutes", "delivery_fee_per_km", "delivery_minimum_fee", "route_api_url"],
  website: ["online_orders_enabled", "website_deals_enabled", "stock_required", "online_order_timezone"],
  discounts: ["menu_wide_discount_enabled", "menu_wide_discount_percent", "menu_wide_discount_website_only"],
  taxes: ["tax_enabled", "cash_tax_percent", "card_tax_percent", "receipt_footer", "allow_negative_stock"],
};

const settingsConfigTabs = new Set(Object.keys(settingsValueKeys));

export function Accounts({
  data,
  request,
  flash,
  setData,
  formatRs,
  isActionPending,
  user,
}) {
  const [tab, setTab] = useState("customers");
  const [modal, setModal] = useState(null);
  const [partyDraft, setPartyDraft] = useState({
    name: "",
    phone: "",
    address: "",
    opening_balance: "0",
    is_active: 1,
  });
  const [refreshKey, setRefreshKey] = useState(0);
  const activeTitle = tab === "customers" ? "Customer" : "Supplier";
  const accountType = tab === "customers" ? "customer" : "supplier";
  const allowEdit = canEdit(user, "accounts");
  const allowDelete = canDelete(user, "accounts");
  const accountOptions = {
    customers: Array.isArray(data?.customers) ? data.customers : [],
    suppliers: Array.isArray(data?.suppliers) ? data.suppliers : [],
  };

  function collectionFor(row = null) {
    if (row?.account_type)
      return row.account_type === "supplier" ? "suppliers" : "customers";
    return tab;
  }

  function openNewParty() {
    setPartyDraft({
      name: "",
      phone: "",
      address: "",
      opening_balance: "0",
      is_active: 1,
    });
    setModal("party");
  }

  function openEditParty(row) {
    setPartyDraft({
      id: row.id,
      name: row.name || "",
      phone: row.phone || "",
      address: row.address || "",
      opening_balance: formatMinorAmount(row.opening_balance || 0),
      is_active: row.is_active === undefined ? 1 : row.is_active ? 1 : 0,
    });
    setModal("party");
  }

  async function saveParty(event) {
    event.preventDefault();
    const collection = collectionFor();
    try {
      setData(
        await request(`/api/${collection}`, {
          id: partyDraft.id,
          name: partyDraft.name,
          phone: partyDraft.phone,
          address: partyDraft.address,
          opening_balance: cents(partyDraft.opening_balance),
          is_active: partyDraft.is_active ? 1 : 0,
        }),
      );
      setRefreshKey((value) => value + 1);
      setModal(null);
      flash("Account saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteParty(row) {
    const collection = collectionFor(row);
    const title = row.account_type === "supplier" ? "supplier" : "customer";
    if (
      !confirm(
        `Delete ${row.name}? This will hide the ${title} from new transactions.`,
      )
    )
      return;
    try {
      setData(
        await request(
          `/api/${collection}/delete`,
          { id: row.id },
          "POST",
          `accounts:delete:${row.account_type}:${row.id}`,
        ),
      );
      setRefreshKey((value) => value + 1);
      flash(`${title[0].toUpperCase()}${title.slice(1)} deleted.`);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function payAccount(event, accountType) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const accountId = form.get("account_id");
    if (!accountId) {
      flash("Select an account before recording a payment.", true);
      return;
    }
    try {
      setData(
        await request("/api/pay-account", {
          account_type: accountType,
          account_id: accountId,
          amount: cents(form.get("amount")),
          note: form.get("note"),
        }),
      );
      event.currentTarget.reset();
      setModal(null);
      flash("Payment recorded.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  const partyForm = (title) => (
    <form className="grid gap-3" onSubmit={saveParty}>
      <label className="form-control w-full">
        <span className="label-text">Name</span>
        <input
          className="input input-bordered w-full"
          required
          value={partyDraft.name}
          onChange={(event) =>
            setPartyDraft({ ...partyDraft, name: event.target.value })
          }
        />
      </label>
      <label className="form-control w-full">
        <span className="label-text">Phone</span>
        <input
          className="input input-bordered w-full"
          value={partyDraft.phone}
          onChange={(event) =>
            setPartyDraft({ ...partyDraft, phone: event.target.value })
          }
        />
      </label>
      <label className="form-control w-full">
        <span className="label-text">Address</span>
        <input
          className="input input-bordered w-full"
          value={partyDraft.address}
          onChange={(event) =>
            setPartyDraft({ ...partyDraft, address: event.target.value })
          }
        />
      </label>
      <label className="form-control w-full">
        <span className="label-text">Opening balance</span>
        <input
          className="input input-bordered w-full"
          disabled={Boolean(partyDraft.id)}
          type="number"
          step="0.01"
          value={partyDraft.opening_balance}
          onChange={(event) =>
            setPartyDraft({
              ...partyDraft,
              opening_balance: event.target.value,
            })
          }
        />
      </label>
      {partyDraft.id ? (
        <div className="rounded-box border border-base-300 bg-base-200/60 p-3 text-xs leading-5 text-base-content/60">
          Opening balance is locked after creation. Use payments to adjust this
          account balance.
        </div>
      ) : null}
      <div className="modal-action flex-col-reverse gap-2 sm:flex-row">
        <button
          className="btn btn-ghost w-full sm:w-auto"
          type="button"
          onClick={() => setModal(null)}
        >
          Cancel
        </button>
        <LoadingButton
          className="btn btn-primary w-full sm:w-auto"
          loading={isActionPending?.(`POST:/api/${collectionFor()}`)}
          loadingText="Saving"
          type="submit"
        >
          {partyDraft.id
            ? `Save ${title.toLowerCase()}`
            : `Add ${title.toLowerCase()}`}
        </LoadingButton>
      </div>
    </form>
  );

  const paymentForm = (title, collection, accountType) => {
    const parties = accountOptions[collection] || [];
    return (
      <form
        className="grid gap-3"
        onSubmit={(event) => payAccount(event, accountType)}
      >
        <label className="form-control w-full">
          <span className="label-text">{title}</span>
          <select
            className="select select-bordered w-full"
            disabled={!parties.length}
            name="account_id"
          >
            {parties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({formatRs(p.balance)})
              </option>
            ))}
          </select>
        </label>
        {!parties.length ? (
          <div className="rounded-box border border-base-300 bg-base-200/60 p-3 text-xs leading-5 text-base-content/60">
            No {title.toLowerCase()} accounts are loaded yet. Add an account or
            wait for the list to refresh.
          </div>
        ) : null}
        <label className="form-control w-full">
          <span className="label-text">Amount</span>
          <input
            className="input input-bordered w-full"
            name="amount"
            type="number"
            step="0.01"
            required
          />
        </label>
        <label className="form-control w-full">
          <span className="label-text">Note</span>
          <input className="input input-bordered w-full" name="note" />
        </label>
        <div className="modal-action">
          <button
            className="btn btn-ghost"
            type="button"
            onClick={() => setModal(null)}
          >
            Cancel
          </button>
          <LoadingButton
            className="btn btn-primary"
            disabled={!parties.length}
            loading={isActionPending?.("POST:/api/pay-account")}
            loadingText="Saving"
            type="submit"
          >
            {accountType === "customer" ? "Receive" : "Pay"}
          </LoadingButton>
        </div>
      </form>
    );
  };

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div role="tablist" className="tabs tabs-border">
            <button
              role="tab"
              className={`tab ${tab === "customers" ? "tab-active" : ""}`}
              onClick={() => setTab("customers")}
            >
              Customers
            </button>
            <button
              role="tab"
              className={`tab ${tab === "suppliers" ? "tab-active" : ""}`}
              onClick={() => setTab("suppliers")}
            >
              Suppliers
            </button>
          </div>
          {allowEdit ? (
            <div className="join w-full sm:w-auto">
              <button
                className="btn btn-primary btn-sm join-item flex-1 sm:flex-none"
                onClick={openNewParty}
              >
                <IconPlus size={15} stroke={1.8} />
                New {activeTitle.toLowerCase()}
              </button>
              <button
                className="btn btn-outline btn-sm join-item"
                onClick={() => setModal("payment")}
              >
                {accountType === "customer"
                  ? "Receive payment"
                  : "Pay supplier"}
              </button>
            </div>
          ) : null}
        </div>
      </div>

      <section className="card border border-base-300 bg-base-100">
        <div className="card-body">
          <h2 className="card-title text-base">{activeTitle}s</h2>
          <Table
            resource="accounts"
            queryParams={{ account_type: accountType }}
            refreshKey={refreshKey}
            columns={["name", "phone", "address", "balance"]}
            currencySymbol={data.settings.currency_symbol}
            renderActions={(row) => (
              <div className="flex w-full flex-wrap gap-2 sm:w-auto sm:flex-nowrap">
                {allowEdit ? (
                  <button
                    className="btn btn-outline btn-xs flex-1 sm:flex-none"
                    type="button"
                    onClick={() => openEditParty(row)}
                  >
                    <IconEdit size={13} stroke={1.9} />
                    Edit
                  </button>
                ) : null}
                {allowDelete ? (
                  <LoadingButton
                    className="btn btn-error btn-xs flex-1 sm:flex-none"
                    loading={isActionPending?.(
                      `accounts:delete:${row.account_type}:${row.id}`,
                    )}
                    loadingText="Deleting"
                    type="button"
                    onClick={() => deleteParty(row)}
                  >
                    <IconTrash size={13} stroke={1.9} />
                    Delete
                  </LoadingButton>
                ) : null}
              </div>
            )}
          />
        </div>
      </section>

      <Modal
        open={modal === "party"}
        title={
          partyDraft.id
            ? `Edit ${activeTitle.toLowerCase()}`
            : `New ${activeTitle.toLowerCase()}`
        }
        onClose={() => setModal(null)}
        size="max-w-lg"
      >
        {partyForm(activeTitle)}
      </Modal>
      <Modal
        open={modal === "payment"}
        title={
          accountType === "customer"
            ? "Receive customer payment"
            : "Pay supplier"
        }
        onClose={() => setModal(null)}
        size="max-w-lg"
      >
        {paymentForm(activeTitle, tab, accountType)}
      </Modal>
    </div>
  );
}

export function Reports({ request, flash, currencySymbol, isActionPending }) {
  const [reports, setReports] = useState(null);
  async function loadReports() {
    try {
      setReports(await request("/api/reports", null, "GET"));
    } catch (err) {
      flash(err.message, true);
    }
  }
  useEffect(() => {
    loadReports();
  }, []);
  return (
    <div className="space-y-4">
      <section className="card border border-base-300 bg-base-100 shadow">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="card-title">Operational reports</h2>
            <p className="text-sm text-base-content/60">
              Refresh to load the latest sales, inventory, and account
              summaries.
            </p>
          </div>
          <LoadingButton
            className="btn btn-primary"
            loading={isActionPending?.("GET:/api/reports")}
            loadingText="Loading"
            onClick={loadReports}
          >
            Refresh reports
          </LoadingButton>
        </div>
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        {reports
          ? Object.entries(reports).map(([name, rows]) => (
              <section
                className="card border border-base-300 bg-base-100 shadow"
                key={name}
              >
                <div className="card-body">
                  <h2 className="card-title">{name}</h2>
                  <Table rows={rows} currencySymbol={currencySymbol} />
                </div>
              </section>
            ))
          : null}
      </div>
    </div>
  );
}

export function Settings({ data, request, flash, setData, isActionPending }) {
  const { user, setUser } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(data.settings);
  const routeTab = location.pathname.split("/")[2] || "restaurant";
  const tab = settingsTabs.some((item) => item.id === routeTab) ? routeTab : "restaurant";
  const [modal, setModal] = useState(false);
  const [usersState, setUsersState] = useState({
    users: [],
    permissions: PAGE_PERMISSIONS.map((permission) => permission.key),
    loaded: false,
    total: 0,
    page_count: 1,
  });
  const [auditState, setAuditState] = useState({
    logs: [],
    loaded: false,
    total: 0,
    page_count: 1,
  });
  const [usersPage, setUsersPage] = useState(1);
  const [usersPageSize, setUsersPageSize] = useState("20");
  const [auditPage, setAuditPage] = useState(1);
  const [auditPageSize, setAuditPageSize] = useState("20");
  const [rolesState, setRolesState] = useState([]);
  const [roleModal, setRoleModal] = useState(false);
  const [roleForm, setRoleForm] = useState({ id: null, name: "", permissions: Object.fromEntries(PAGE_PERMISSIONS.map((permission) => [permission.key, { read: false, edit: false, delete: false }])) });
  const [branches, setBranches] = useState([]);
  const [branchSettings, setBranchSettings] = useState({});
  const [branchSettingsLoading, setBranchSettingsLoading] = useState(false);
  const [branchSettingsError, setBranchSettingsError] = useState("");
  const activeBranchScope = localStorage.getItem("pos_branch_id") || "all";
  const [brandingBranchId, setBrandingBranchId] = useState(() => {
    const branchId = localStorage.getItem("pos_branch_id") || "";
    return branchId === "all" ? "" : branchId;
  });
  const [branchBackgroundUrl, setBranchBackgroundUrl] = useState("");
  const [branchBackgroundDirty, setBranchBackgroundDirty] = useState(false);
  const [branchModal, setBranchModal] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: "",
    code: "",
    slug: "",
    address: "",
    phone: "",
    latitude: "",
    longitude: "",
    delivery_radius_km: "2.5",
    is_active: true,
    ordering_enabled: true,
  });
  const [auditFilters, setAuditFilters] = useState({
    user_id: "",
    action: "",
    entity_type: "",
    from: "",
    to: "",
  });
  const [userModal, setUserModal] = useState(null);
  const [assetUploading, setAssetUploading] = useState("");
  const canManageUsers = isFullAccess(user);
  const canEditSettings = canEdit(user, "settings");
  const isAllBranches = canManageUsers && activeBranchScope === "all";
  const isConfigTab = settingsConfigTabs.has(tab);
  const emptyPermissionMap = () =>
    Object.fromEntries(
      PAGE_PERMISSIONS.map((permission) => [
        permission.key,
        {
          read: permission.key === "pos",
          edit: permission.key === "pos",
          delete: false,
        },
      ]),
    );
  const emptyUserForm = {
    name: "",
    username: "",
    password: "",
    is_active: true,
    role: "Cashier",
    customPermissions: false,
    branch_ids: [],
    default_branch_id: "",
  };
  const [userForm, setUserForm] = useState(emptyUserForm);

  useEffect(() => {
    if (!location.pathname.startsWith("/settings/") || !settingsTabs.some((item) => item.id === routeTab)) {
      navigate("/settings/restaurant", { replace: true });
      return;
    }
    if (["users", "roles", "branches", "audit"].includes(routeTab) && !canManageUsers) {
      navigate("/settings/restaurant", { replace: true });
    }
  }, [canManageUsers, location.pathname, navigate, routeTab]);

  useEffect(() => {
    setSettings(data.settings);
  }, [data.settings]);

  useEffect(() => {
    setModal(false);
  }, [tab]);

  useEffect(() => {
    if (!canManageUsers) return;
    if (tab === "users") loadUsers();
    else if (tab === "roles") loadRoles();
  }, [tab, canManageUsers, usersPage, usersPageSize]);

  useEffect(() => {
    if (tab !== "audit" || !canManageUsers) return;
    loadAuditLogs();
  }, [tab, canManageUsers, auditPage, auditPageSize]);

  useEffect(() => {
    const shouldLoadSettingsBranches = isConfigTab && canEditSettings;
    const shouldLoadManagementBranches =
      (tab === "users" || tab === "branches") && canManageUsers;
    if (!shouldLoadSettingsBranches && !shouldLoadManagementBranches) return;
    const branchEndpoint =
      tab === "users" ? "/api/public/branches" : "/api/branches";
    api(branchEndpoint, { method: "GET" })
      .then((result) => setBranches(result.branches || []))
      .catch((err) => flash(err.message, true));
  }, [tab, canManageUsers, canEditSettings, isConfigTab]);

  useEffect(() => {
    if (!isConfigTab || !isAllBranches || !branches.length) return;
    let cancelled = false;
    setBranchSettingsLoading(true);
    setBranchSettingsError("");
    Promise.all(
      branches.filter((branch) => branch.is_active).map(async (branch) => {
        const result = await api(`/api/bootstrap?branch_id=${encodeURIComponent(branch.id)}`, { method: "GET" });
        return [String(branch.id), result.settings || {}];
      }),
    )
      .then((entries) => {
        if (!cancelled) setBranchSettings(Object.fromEntries(entries));
      })
      .catch((err) => {
        if (!cancelled) setBranchSettingsError(err.message || "Unable to load branch settings.");
      })
      .finally(() => {
        if (!cancelled) setBranchSettingsLoading(false);
      });
    return () => { cancelled = true; };
  }, [tab, isConfigTab, isAllBranches, branches]);

  useEffect(() => {
    if (!brandingBranchId && branches.length) {
      setBrandingBranchId(String(branches[0].id));
    }
  }, [brandingBranchId, branches]);

  useEffect(() => {
    if (!brandingBranchId) {
      setBranchBackgroundUrl("");
      setBranchBackgroundDirty(false);
      return;
    }
    let cancelled = false;
    api(`/api/public/site-config?branch_id=${encodeURIComponent(brandingBranchId)}`, { method: "GET" })
      .then((result) => {
        if (cancelled) return;
        setBranchBackgroundUrl(result.loginBackgroundImageUrl || "");
        setBranchBackgroundDirty(false);
      })
      .catch(() => {
        if (!cancelled) setBranchBackgroundUrl("");
      });
    return () => { cancelled = true; };
  }, [brandingBranchId]);

  async function saveSettings(event) {
    event.preventDefault();
    if (isAllBranches) {
      flash("Select a specific branch before changing settings.", true);
      return;
    }
    try {
      setData(
        await request("/api/settings", {
          ...settings,
          theme: normalizeTheme(settings.theme || DEFAULT_THEME),
          font_family: normalizeFont(settings.font_family || DEFAULT_FONT),
        }),
      );
      setModal(false);
      flash("Settings saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function switchSettingsBranch(event) {
    const branchId = event.target.value;
    if (branchId === "all") localStorage.removeItem("pos_branch_id");
    else localStorage.setItem("pos_branch_id", branchId);
    window.location.reload();
  }

  async function uploadSettingImage(event, key, uploader, label) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setAssetUploading(key);
      const result = await uploader(file);
      setSettings((current) => ({ ...current, [key]: result.image_url }));
      flash(`${label} uploaded. Save settings to publish it.`);
    } catch (err) {
      flash(err.message, true);
    } finally {
      setAssetUploading("");
    }
  }

  async function uploadBranchBackground(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!brandingBranchId) {
      flash("Select a branch before uploading its login background.", true);
      return;
    }
    try {
      setAssetUploading("branch_login_background");
      const result = await uploadLoginBackground(file, brandingBranchId);
      setBranchBackgroundUrl(result.image_url || "");
      setBranchBackgroundDirty(false);
      flash("Branch login background uploaded.");
    } catch (err) {
      flash(err.message, true);
    } finally {
      setAssetUploading("");
    }
  }

  async function saveBranchBackground() {
    if (!brandingBranchId || !branchBackgroundDirty) return;
    try {
      setAssetUploading("branch_login_background");
      await request("/api/settings", { login_background_image_url: branchBackgroundUrl });
      setBranchBackgroundDirty(false);
      flash("Branch login background saved.");
    } catch (err) {
      flash(err.message, true);
    } finally {
      setAssetUploading("");
    }
  }

  async function loadRoles() {
    try {
      const result = await request("/api/roles", null, "GET", "roles:load");
      setRolesState(result.roles || []);
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function loadUsers() {
    try {
      const [result, rolesResult] = await Promise.all([
        request(`/api/list?resource=users&page=${usersPage}&page_size=${usersPageSize}`, null, "GET", "users:load"),
        request("/api/roles", null, "GET", "roles:load"),
      ]);
      setRolesState(rolesResult.roles || []);
      setUsersState({
        users: result.rows || [],
        permissions: PAGE_PERMISSIONS.map((permission) => permission.key),
        loaded: true,
        total: result.total || 0,
        page_count: result.page_count || 1,
      });
    } catch (err) {
      flash(err.message, true);
    }
  }

  function openNewUser() {
    setUserForm({
      ...emptyUserForm,
      role: rolesState.find((role) => role.name === "Cashier")?.name || rolesState[0]?.name || "",
      branch_ids: [],
      default_branch_id: "",
    });
    setUserModal("new");
  }

  function openNewRole() {
    setRoleForm({ id: null, name: "", permissions: emptyPermissionMap() });
    setRoleModal(true);
  }

  function openEditRole(role) {
    setRoleForm({ id: role.id, name: role.name, permissions: role.permission_map || emptyPermissionMap() });
    setRoleModal(true);
  }

  function toggleRolePermission(permission, action) {
    setRoleForm((current) => {
      const page = current.permissions[permission] || { read: false, edit: false, delete: false };
      const nextPage = { ...page, [action]: !page[action] };
      if (action !== "read" && nextPage[action]) nextPage.read = true;
      if (action === "read" && !nextPage.read) {
        nextPage.edit = false;
        nextPage.delete = false;
      }
      return { ...current, permissions: { ...current.permissions, [permission]: nextPage } };
    });
  }

  async function saveRole(event) {
    event.preventDefault();
    try {
      const result = roleForm.id
        ? await request("/api/roles/update", roleForm, "POST", `roles:update:${roleForm.id}`)
        : await request("/api/roles", roleForm, "POST", "roles:create");
      setRolesState(result.roles || []);
      setRoleModal(false);
      flash(roleForm.id ? "Role updated." : "Role created.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function deleteRole(role) {
    if (!window.confirm(`Delete role ${role.name}?`)) return;
    try {
      const result = await request(`/api/roles/${role.id}`, null, "DELETE", `roles:delete:${role.id}`);
      setRolesState(result.roles || []);
      flash("Role deleted.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function openNewBranch() {
    setBranchForm({
      name: "",
      code: "",
      slug: "",
      address: "",
      phone: "",
      latitude: "",
      longitude: "",
      delivery_radius_km: "2.5",
      is_active: true,
      ordering_enabled: true,
    });
    setBranchModal(true);
  }

  function openEditBranch(branch) {
    setBranchForm({
      ...branch,
      latitude: branch.latitude ?? "",
      longitude: branch.longitude ?? "",
      delivery_radius_km: branch.delivery_radius_km || "2.5",
    });
    setBranchModal(true);
  }

  async function saveBranch(event) {
    event.preventDefault();
    try {
      const result = await request(
        branchForm.id ? `/api/branches/${branchForm.id}` : "/api/branches",
        branchForm,
        branchForm.id ? "PATCH" : "POST",
        "branch:save",
      );
      setBranches(result.branches || []);
      setBranchModal(false);
      flash("Branch saved.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  function openEditUser(row) {
    setUserForm({
      id: row.id,
      name: row.name,
      username: row.username,
      password: "",
      is_active: Boolean(row.is_active),
      role: row.role || "Cashier",
      customPermissions: Boolean(row.permissions),
      customPermissionMap: row.permission_map,
      branch_ids: (row.branch_ids || []).map(Number),
      default_branch_id: Number(row.branch_ids?.[0]) || "",
    });
    setUserModal("edit");
  }

  async function deleteUser(row) {
    if (!window.confirm(`Deactivate user ${row.username}?`)) return;
    try {
      await request(
        `/api/users/${row.id}`,
        null,
        "DELETE",
        `users:delete:${row.id}`,
      );
      await loadUsers();
      flash("User deactivated.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function loadAuditLogs() {
    try {
      const params = new URLSearchParams(
        Object.entries(auditFilters).filter(([, value]) => value),
      );
      params.set("resource", "audit-logs");
      params.set("page", String(auditPage));
      params.set("page_size", auditPageSize);
      const result = await request(
        `/api/list?${params}`,
        null,
        "GET",
        "audit:load",
      );
      setAuditState({
        logs: result.rows || [],
        loaded: true,
        total: result.total || 0,
        page_count: result.page_count || 1,
      });
    } catch (err) {
      flash(err.message, true);
    }
  }

  async function saveUser(event) {
    event.preventDefault();
    if (userForm.role !== "Admin" && !userForm.branch_ids?.length) {
      flash("Assign at least one branch.", true);
      return;
    }
    try {
      const payload = {
        id: userForm.id,
        name: userForm.name,
        username: userForm.username,
        password: userForm.password,
        is_active: userForm.is_active,
        role: userForm.role,
        branch_ids: userForm.role === "Admin" ? [] : (userForm.branch_ids || []).map(Number),
        default_branch_id:
          (userForm.role === "Admin" ? null : Number(userForm.default_branch_id || userForm.branch_ids?.[0])) ||
          null,
      };
      const result =
        userModal === "edit"
          ? await request(
              "/api/users/update",
              payload,
              "POST",
              `users:update:${userForm.id}`,
            )
          : await request("/api/users", payload, "POST", "users:create");
      await loadUsers();
      if (
        result.currentUser &&
        Number(result.currentUser.id) === Number(user.id)
      ) {
        setUser(result.currentUser);
        localStorage.setItem("pos_user", JSON.stringify(result.currentUser));
        if (
          !permissionKeys(result.currentUser.effective_permissions).includes(
            "*",
          ) &&
          !result.currentUser.permission_map?.settings?.read
        ) {
          window.location.assign(
            firstAllowedPath(result.currentUser) || "/login",
          );
        }
      }
      setUserModal(null);
      flash(userModal === "edit" ? "User updated." : "User created.");
    } catch (err) {
      flash(err.message, true);
    }
  }

  const field = (key, label, type = "text") => (
    <label className="form-control w-full">
      <span className="label-text">{label}</span>
      <input
        className="input input-bordered w-full"
        type={type}
        value={settings[key] || ""}
        onChange={(event) =>
          setSettings({ ...settings, [key]: event.target.value })
        }
      />
    </label>
  );

  const selectField = (key, label, options) => (
    <label className="form-control w-full">
      <span className="label-text">{label}</span>
      <select
        className="select select-bordered w-full"
        value={settings[key] || options[0]?.value || ""}
        onChange={(event) =>
          setSettings({ ...settings, [key]: event.target.value })
        }
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );

  const imageField = (key, label, uploader) => (
    <div className="grid gap-2 rounded-box border border-base-300 p-3">
      {key === "login_background_image_url" ? (
        <div className="grid gap-1">
          <span className="text-xs font-medium text-base-content/60">Branch</span>
          <span className="text-sm font-semibold">{branches.find((branch) => String(branch.id) === String(brandingBranchId))?.name || "Select a branch"}</span>
        </div>
      ) : null}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="grid h-20 w-28 place-items-center overflow-hidden rounded-box border border-base-300 bg-base-200">
          {(key === "login_background_image_url" && brandingBranchId
            ? branchBackgroundUrl || settings[key]
            : settings[key]) ? (
            <img
              className="h-full w-full object-contain"
              src={productImageSrc(
                key === "login_background_image_url" && brandingBranchId
                  ? branchBackgroundUrl || settings[key]
                  : settings[key],
              )}
              alt=""
            />
          ) : (
            <span className="text-xs text-base-content/45">No image</span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{label}</div>
          <input
            className="input input-bordered input-sm mt-2 w-full"
            value={
              key === "login_background_image_url" && brandingBranchId
                ? branchBackgroundUrl || settings[key] || ""
                : settings[key] || ""
            }
            onChange={(event) =>
              key === "login_background_image_url" && brandingBranchId
                ? (setBranchBackgroundUrl(event.target.value), setBranchBackgroundDirty(true))
                : setSettings({ ...settings, [key]: event.target.value })
            }
          />
        </div>
        <label
          className={`btn btn-outline btn-sm ${assetUploading === key ? "btn-disabled" : ""}`}
        >
          {assetUploading === key ? "Uploading" : "Upload"}
          <input
            className="hidden"
            type="file"
            accept="image/png,image/webp"
            onChange={(event) =>
              key === "login_background_image_url" && brandingBranchId
                ? uploadBranchBackground(event)
                : uploadSettingImage(event, key, uploader, label)
            }
          />
        </label>
      </div>
      {key === "login_background_image_url" && brandingBranchId && branchBackgroundDirty ? (
        <button className="btn btn-primary btn-sm justify-self-end" type="button" disabled={Boolean(assetUploading)} onClick={saveBranchBackground}>Save branch background</button>
      ) : null}
      <div className="text-xs leading-5 text-base-content/55">
        {key === "login_background_image_url" && brandingBranchId
          ? "This branch image is saved separately and appears after selecting this branch at login. Images are resized and compressed before upload."
          : "Use PNG or WebP, 720x720 max, 400KB or smaller."}
      </div>
    </div>
  );

  const settingText = (value, fallback = "Not set") => {
    const text = String(value ?? "").trim();
    return text || fallback;
  };

  const coordinateText = () => {
    const latitude = Number(data.settings.restaurant_latitude);
    const longitude = Number(data.settings.restaurant_longitude);
    const displayCoordinate = (value) =>
      (Math.trunc(value * 10000) / 10000).toFixed(4).replace(/\.?(0+)$/, "");
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      ? `${displayCoordinate(latitude)}, ${displayCoordinate(longitude)}`
      : "Not set";
  };

  const yesNo = (value, yes = "Yes", no = "No") =>
    value === "true" || value === true ? yes : no;

  const settingItem = (label, value, className = "") => (
    <div className={className}>
      <div className="text-xs font-medium uppercase tracking-wide text-base-content/45">
        {label}
      </div>
      <div className="mt-1 break-words text-sm font-semibold text-base-content">
        {value}
      </div>
    </div>
  );

  const settingGroup = (title, children) => (
    <section className="rounded-box border border-base-300 bg-base-100">
      <div className="border-b border-base-300 px-4 py-3">
        <h3 className="text-sm font-semibold">{title}</h3>
      </div>
      <div className="grid gap-4 p-4 md:grid-cols-2 xl:grid-cols-3">
        {children}
      </div>
    </section>
  );

  const imagePreview = (label, value, fallback) => (
    <div className="md:col-span-2 xl:col-span-3">
      <div className="text-xs font-medium uppercase tracking-wide text-base-content/45">
        {label}
      </div>
      <div className="mt-2 flex flex-col gap-3 rounded-box border border-base-300 bg-base-200/40 p-3 sm:flex-row sm:items-center">
        <div className="grid h-20 w-28 shrink-0 place-items-center overflow-hidden rounded-box border border-base-300 bg-base-100">
          <img
            className="h-full w-full object-contain"
            src={productImageSrc(value || fallback)}
            alt=""
          />
        </div>
        <div className="min-w-0 break-all text-sm font-medium text-base-content">
          {settingText(value || fallback)}
        </div>
      </div>
    </div>
  );

  const time12h = (value, fallback = "18:00") => {
    const text = String(value || fallback);
    const match = text.match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return text;
    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return text;
    const suffix = hour >= 12 ? "PM" : "AM";
    const hour12 = hour % 12 || 12;
    return `${hour12}:${String(minute).padStart(2, "0")} ${suffix}`;
  };

  return (
    <div className="space-y-4">
      <div className="card border border-base-300 bg-base-100">
        <div className="card-body flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <nav aria-label="Settings sections" className="tabs tabs-border max-w-full overflow-x-auto">
            {settingsTabs.filter((item) => item.group || canManageUsers).map((item) => (
              <NavLink
                end
                key={item.id}
                to={`/settings/${item.id}`}
                aria-current={tab === item.id ? "page" : undefined}
                className={`tab whitespace-nowrap ${tab === item.id ? "tab-active" : ""}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          {isConfigTab && branches.length > 1 ? (
            <label className="form-control w-full sm:w-auto">
              <span className="label-text text-xs">Settings scope</span>
              <select className="select select-bordered select-sm" value={activeBranchScope} onChange={switchSettingsBranch}>
                {canManageUsers ? <option value="all">All branches · view only</option> : null}
                {branches.filter((branch) => branch.is_active).map((branch) => <option key={branch.id} value={String(branch.id)}>{branch.name}</option>)}
              </select>
            </label>
          ) : null}
          {tab === "users" ? (
            <button className="btn btn-primary btn-sm" onClick={openNewUser}>
              New user
            </button>
          ) : tab === "roles" ? (
            <button className="btn btn-primary btn-sm" onClick={openNewRole}>
              <IconPlus size={15} stroke={1.8} /> New role
            </button>
          ) : tab === "branches" ? (
            <button className="btn btn-primary btn-sm" onClick={openNewBranch}>
              <IconPlus size={15} stroke={1.8} />
              New branch
            </button>
          ) : tab === "audit" ? (
            <LoadingButton
              className="btn btn-outline btn-sm"
              loading={isActionPending?.("audit:load")}
              loadingText="Loading"
              onClick={loadAuditLogs}
            >
              Refresh
            </LoadingButton>
          ) : isConfigTab && canEditSettings && !isAllBranches ? (
            <button
              className="btn btn-primary btn-sm"
              onClick={() => setModal(true)}
            >
              Edit {settingsTabs.find((item) => item.id === tab)?.label || "settings"}
            </button>
          ) : null}
        </div>
      </div>

      {isConfigTab ? (isAllBranches ? (
        <section className="space-y-4">
          <div className="rounded-box border border-info/25 bg-info/5 p-4">
            <h2 className="font-semibold">All branches · read only</h2>
            <p className="mt-1 text-sm text-base-content/65">Review each branch’s settings here. To make a change, select that branch from the Branch menu above.</p>
          </div>
          {branchSettingsLoading ? <div className="rounded-box border border-base-300 bg-base-100 p-5 text-sm text-base-content/55">Loading branch settings…</div> : null}
          {branchSettingsError ? <div className="alert alert-error">{branchSettingsError}</div> : null}
          {!branchSettingsLoading && !branchSettingsError ? (
            <div className="grid gap-4 xl:grid-cols-2">
              {branches.filter((branch) => branch.is_active).map((branch) => {
                const branchValues = branchSettings[String(branch.id)];
                return (
                  <section className="rounded-box border border-base-300 bg-base-100" key={branch.id}>
                    <div className="border-b border-base-300 px-4 py-3">
                      <h3 className="font-semibold">{branch.name}</h3>
                      <p className="text-xs text-base-content/55">Read only · select this branch to edit its settings</p>
                    </div>
                    {branchValues ? (
                      <div className="max-h-[32rem] overflow-auto p-4">
                        <dl className="grid gap-x-5 gap-y-3 sm:grid-cols-2">
                          {Object.entries(branchValues).filter(([key]) => (settingsValueKeys[tab] || []).includes(key)).sort(([a], [b]) => a.localeCompare(b)).map(([key, value]) => (
                            <div className="min-w-0" key={key}>
                              <dt className="text-xs font-medium uppercase tracking-wide text-base-content/45">{key.replaceAll("_", " ")}</dt>
                              <dd className="mt-1 break-words text-sm font-semibold">{String(value ?? "") || "Not set"}</dd>
                            </div>
                          ))}
                        </dl>
                      </div>
                    ) : <div className="p-4 text-sm text-base-content/55">Settings are not available for this branch.</div>}
                  </section>
                );
              })}
            </div>
          ) : null}
        </section>
      ) : (
        <div className="grid gap-4">
          {tab === "restaurant" ? settingGroup(
            "Restaurant",
            <>
              {settingItem(
                "Restaurant name",
                settingText(
                  data.settings.restaurant_name || data.app?.restaurant_name,
                  "Deli Restaurant System",
                ),
              )}
              {settingItem(
                "Phone",
                settingText(data.settings.restaurant_phone),
              )}
              {settingItem(
                "Address",
                settingText(data.settings.restaurant_address),
              )}
              {settingItem(
                "Website",
                settingText(data.settings.restaurant_website),
              )}
              {settingItem(
                "Email",
                settingText(data.settings.restaurant_email),
              )}
              {settingItem(
                "Tax number",
                settingText(data.settings.restaurant_tax_number),
              )}
              {settingItem(
                "Currency",
                settingText(data.settings.currency_symbol, "Rs"),
              )}
              {settingItem(
                "Theme",
                themeLabel(
                  normalizeTheme(data.settings.theme || DEFAULT_THEME),
                ),
              )}
              {settingItem(
                "Font",
                fontLabel(
                  normalizeFont(data.settings.font_family || DEFAULT_FONT),
                ),
              )}
            </>,
          ) : null}
          {tab === "branding" ? settingGroup(
            "Branding",
            <>
              {imagePreview(
                "Logo",
                data.settings.restaurant_logo_url ||
                  data.app?.restaurant_logo_url,
                "/logo.png",
              )}
              {imagePreview(
                "Login background",
                data.settings.login_background_image_url ||
                  data.app?.login_background_image_url,
                "/bgImg.jpg",
              )}
              {imagePreview(
                "Favicon",
                data.settings.favicon_url,
                "/heera-chargha-favicon.png",
              )}
            </>,
          ) : null}
          {tab === "hours" ? settingGroup(
            "Restaurant hours",
            <>
              {settingItem(
                "Opening time",
                time12h(data.settings.restaurant_open_time, "12:00"),
              )}
              {settingItem(
                "Closing time",
                time12h(data.settings.restaurant_close_time, "05:00"),
              )}
              {settingItem(
                "Business day",
                `Starts at ${time12h(data.settings.restaurant_open_time, "12:00")}`,
              )}
            </>,
          ) : null}
          {tab === "delivery" ? settingGroup(
            "Delivery",
            <>
              {settingItem("Restaurant coordinates", coordinateText())}
              {settingItem(
                "Delivery radius",
                `${settingText(data.settings.delivery_radius_km, "0")} km`,
              )}
              {settingItem(
                "Max delivery duration",
                Number(data.settings.delivery_max_duration_minutes || 0) > 0
                  ? `${data.settings.delivery_max_duration_minutes} minutes`
                  : "No duration limit",
              )}
              {settingItem(
                "Delivery fee per km",
                `${settingText(data.settings.delivery_fee_per_km, "100")} / km`,
              )}
              {settingItem(
                "Minimum delivery price",
                `Rs ${settingText(data.settings.delivery_minimum_fee, "80")}`,
              )}
              {settingItem(
                "Route API URL",
                settingText(data.settings.route_api_url),
              )}
            </>,
          ) : null}
          {tab === "website" ? settingGroup(
            "Online Ordering",
            <>
              {settingItem(
                "Allow online orders",
                yesNo(
                  data.settings.online_orders_enabled !== "false",
                  "Enabled",
                  "Disabled",
                ),
              )}
              {settingItem(
                "Deals on website",
                yesNo(
                  data.settings.website_deals_enabled !== "false",
                  "Enabled",
                  "Disabled",
                ),
              )}
              {settingItem(
                "Ordering hours",
                `Same as restaurant: ${time12h(data.settings.restaurant_open_time, "12:00")} - ${time12h(data.settings.restaurant_close_time, "05:00")} Pakistan time`,
              )}
              {settingItem(
                "Timezone",
                data.settings.online_order_timezone === "Asia/Karachi"
                  ? "Pakistan Standard Time"
                  : settingText(data.settings.online_order_timezone),
              )}
            </>,
          ) : null}
          {tab === "discounts" ? settingGroup(
            "Menu Discount",
            <>
              {settingItem(
                "Menu wide discount",
                yesNo(
                  data.settings.menu_wide_discount_enabled !== "false",
                  "Enabled",
                  "Disabled",
                ),
              )}
              {settingItem(
                "Discount percent",
                `${settingText(data.settings.menu_wide_discount_percent, "0")}%`,
              )}
              {settingItem(
                "Website only",
                yesNo(
                  data.settings.menu_wide_discount_website_only === "true",
                  "Yes",
                  "No",
                ),
              )}
            </>,
          ) : null}
          {tab === "taxes" ? settingGroup(
            "Taxes And Receipt",
            <>
              {settingItem(
                "Apply and show tax",
                yesNo(data.settings.tax_enabled !== "false", "On", "Off"),
              )}
              {settingItem(
                "Cash tax percent",
                `${settingText(data.settings.cash_tax_percent, "0")}%`,
              )}
              {settingItem(
                "Card tax percent",
                `${settingText(data.settings.card_tax_percent, "0")}%`,
              )}
              {settingItem(
                "Receipt footer",
                settingText(data.settings.receipt_footer, "Thank you!"),
              )}
              {settingItem(
                "Allow negative stock adjustments",
                yesNo(data.settings.allow_negative_stock, "Allowed", "Blocked"),
              )}
            </>,
          ) : null}
        </div>
      )) : tab === "roles" ? (
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="card-title text-base">Roles</h2>
                <p className="mt-1 text-sm text-base-content/60">Create reusable page access profiles and assign them to users.</p>
              </div>
              <LoadingButton className="btn btn-outline btn-sm" loading={isActionPending?.("roles:load")} loadingText="Loading" onClick={loadRoles}>Refresh</LoadingButton>
            </div>
            <div className="overflow-x-auto">
              <table className="table table-zebra table-sm">
                <thead><tr><th>Role</th><th>Page access</th><th></th></tr></thead>
                <tbody>
                  {rolesState.map((role) => (
                    <tr key={role.id}>
                      <td className="font-semibold">{role.name}</td>
                      <td className="max-w-2xl truncate" title={permissionsLabel(role.permission_map)}>{permissionsLabel(role.permission_map)}</td>
                      <td className="text-right">
                        {role.name === "Admin" ? <span className="badge badge-outline">Protected</span> : <div className="join">
                          <button className="btn btn-ghost btn-xs join-item" onClick={() => openEditRole(role)}>Edit</button>
                          <LoadingButton className="btn btn-error btn-xs join-item" loading={isActionPending?.(`roles:delete:${role.id}`)} loadingText="Deleting" onClick={() => deleteRole(role)}>Delete</LoadingButton>
                        </div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!rolesState.length ? <p className="py-5 text-center text-sm text-base-content/55">No roles found.</p> : null}
          </div>
        </section>
      ) : tab === "users" ? (
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="card-title text-base">Users</h2>
              <LoadingButton
                className="btn btn-outline btn-sm"
                loading={isActionPending?.("users:load")}
                loadingText="Loading"
                onClick={loadUsers}
              >
                Refresh
              </LoadingButton>
            </div>
            <div className="overflow-x-auto">
              <table className="table table-zebra table-sm">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Access</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {usersState.users.map((row) => (
                    <tr key={row.id}>
                      <td className="font-medium">{row.name}</td>
                      <td>{row.username}</td>
                      <td>{row.role}</td>
                      <td
                        className="max-w-72 truncate"
                        title={permissionsLabel(
                          row.permission_map || row.effective_permissions,
                        )}
                      >
                        {permissionsLabel(
                          row.permission_map || row.effective_permissions,
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${row.is_active ? "badge-success" : "badge-ghost"}`}
                        >
                          {row.is_active ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="text-right">
                        <div className="join">
                          <button
                            className="btn btn-ghost btn-xs join-item"
                            onClick={() => openEditUser(row)}
                          >
                            Edit
                          </button>
                          {row.role !== "Admin" ? (
                            <LoadingButton
                              className="btn btn-error btn-xs join-item"
                              loading={isActionPending?.(
                                `users:delete:${row.id}`,
                              )}
                              loadingText="Saving"
                              onClick={() => deleteUser(row)}
                            >
                              Delete
                            </LoadingButton>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!usersState.users.length ? (
              <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">
                No users loaded.
              </div>
            ) : null}
            <div className="mt-3 flex flex-col gap-2 border-t border-base-300 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-base-content/55 whitespace-nowrap">
                  Rows per page
                </span>
                <select
                  className="select select-bordered select-sm"
                  value={usersPageSize}
                  onChange={(event) => {
                    setUsersPageSize(event.target.value);
                    setUsersPage(1);
                  }}
                >
                  {["20", "50", "100", "all"].map((option) => (
                    <option key={option} value={option}>
                      {option === "all" ? "All" : option}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
                <span className="text-base-content/55">
                  {usersState.total} records
                </span>
                <div className="join">
                  <button
                    className="btn btn-outline btn-sm join-item"
                    disabled={usersPage <= 1}
                    onClick={() =>
                      setUsersPage((page) => Math.max(1, page - 1))
                    }
                  >
                    Prev
                  </button>
                  <button className="btn btn-ghost btn-sm join-item pointer-events-none">
                    Page {usersPage} / {usersState.page_count || 1}
                  </button>
                  <button
                    className="btn btn-outline btn-sm join-item"
                    disabled={usersPage >= (usersState.page_count || 1)}
                    onClick={() =>
                      setUsersPage((page) =>
                        Math.min(usersState.page_count || 1, page + 1),
                      )
                    }
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : tab === "branches" ? (
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body">
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {branches.map((branch) => (
                <article
                  className="rounded-box border border-base-300 p-4"
                  key={branch.id}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold">{branch.name}</h3>
                      <div className="text-xs text-base-content/55">
                        {branch.code} · {branch.slug}
                      </div>
                    </div>
                    <span
                      className={`badge ${branch.is_active ? "badge-success" : "badge-ghost"}`}
                    >
                      {branch.is_active ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="mt-3 text-sm text-base-content/65">
                    {branch.address || "No address"}
                  </p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                    <span>Managers: {branch.manager_count}</span>
                    <span>Employees: {branch.employee_count}</span>
                    <span>
                      Ordering: {branch.ordering_enabled ? "On" : "Off"}
                    </span>
                    <span>Radius: {branch.delivery_radius_km} km</span>
                  </div>
                  <button
                    className="btn btn-outline btn-sm mt-4"
                    onClick={() => openEditBranch(branch)}
                  >
                    <IconEdit size={14} stroke={1.8} />
                    Edit
                  </button>
                </article>
              ))}
            </div>
            {!branches.length ? (
              <div className="rounded-box border border-dashed border-base-300 p-6 text-center text-sm text-base-content/55">
                No branches configured.
              </div>
            ) : null}
          </div>
        </section>
      ) : (
        <section className="card border border-base-300 bg-base-100">
          <div className="card-body">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <h2 className="card-title text-base">Audit logs</h2>
              <LoadingButton
                className="btn btn-outline btn-sm"
                loading={isActionPending?.("audit:load")}
                loadingText="Loading"
                onClick={loadAuditLogs}
              >
                Refresh
              </LoadingButton>
            </div>
            <div className="grid gap-2 md:grid-cols-5">
              <select
                className="select select-bordered select-sm w-full"
                value={auditFilters.user_id}
                onChange={(event) => {
                  setAuditPage(1);
                  setAuditFilters({
                    ...auditFilters,
                    user_id: event.target.value,
                  });
                }}
              >
                <option value="">All users</option>
                {usersState.users.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.name}
                  </option>
                ))}
              </select>
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Action"
                value={auditFilters.action}
                onChange={(event) => {
                  setAuditPage(1);
                  setAuditFilters({
                    ...auditFilters,
                    action: event.target.value,
                  });
                }}
              />
              <input
                className="input input-bordered input-sm w-full"
                placeholder="Record type"
                value={auditFilters.entity_type}
                onChange={(event) => {
                  setAuditPage(1);
                  setAuditFilters({
                    ...auditFilters,
                    entity_type: event.target.value,
                  });
                }}
              />
              <input
                className="input input-bordered input-sm w-full"
                type="date"
                value={auditFilters.from}
                onChange={(event) => {
                  setAuditPage(1);
                  setAuditFilters({
                    ...auditFilters,
                    from: event.target.value,
                  });
                }}
              />
              <input
                className="input input-bordered input-sm w-full"
                type="date"
                value={auditFilters.to}
                onChange={(event) => {
                  setAuditPage(1);
                  setAuditFilters({ ...auditFilters, to: event.target.value });
                }}
              />
            </div>
            <div className="overflow-x-auto">
              <table className="table table-zebra table-sm">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Record</th>
                    <th>Summary</th>
                    <th>Changes</th>
                  </tr>
                </thead>
                <tbody>
                  {auditState.logs.map((log) => (
                    <tr key={log.id}>
                      <td className="whitespace-nowrap">
                        {formatPakistanDateTime(log.created_at)}
                      </td>
                      <td>
                        {log.actor_name || log.actor_username || "System"}
                      </td>
                      <td>
                        <span className="badge badge-outline">
                          {log.action}
                        </span>
                      </td>
                      <td>
                        {log.entity_type}
                        {log.entity_id ? ` #${log.entity_id}` : ""}
                      </td>
                      <td className="max-w-72 whitespace-normal">
                        {log.summary || ""}
                      </td>
                      <td className="max-w-96 whitespace-normal text-xs">
                        {log.diff && typeof log.diff === "object"
                          ? Object.entries(log.diff).map(([field, change]) => (
                              <div key={field}>
                                <span className="font-semibold">{field}</span>:{" "}
                                <span className="text-error">
                                  {String(change.old ?? "")}
                                </span>{" "}
                                <span aria-hidden="true">-&gt;</span>{" "}
                                <span className="text-success">
                                  {String(change.new ?? "")}
                                </span>
                              </div>
                            ))
                          : null}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!auditState.logs.length ? (
              <div className="rounded-box border border-dashed border-base-300 bg-base-200/60 p-6 text-center text-sm text-base-content/55">
                No audit logs loaded.
              </div>
            ) : null}
            <div className="mt-3 flex flex-col gap-2 border-t border-base-300 pt-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2 text-sm">
                <span className="text-base-content/55 whitespace-nowrap">
                  Rows per page
                </span>
                <select
                  className="select select-bordered select-sm"
                  value={auditPageSize}
                  onChange={(event) => {
                    setAuditPageSize(event.target.value);
                    setAuditPage(1);
                  }}
                >
                  {["20", "50", "100", "all"].map((option) => (
                    <option key={option} value={option}>
                      {option === "all" ? "All" : option}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
                <span className="text-base-content/55">
                  {auditState.total} records
                </span>
                <div className="join">
                  <button
                    className="btn btn-outline btn-sm join-item"
                    disabled={auditPage <= 1}
                    onClick={() =>
                      setAuditPage((page) => Math.max(1, page - 1))
                    }
                  >
                    Prev
                  </button>
                  <button className="btn btn-ghost btn-sm join-item pointer-events-none">
                    Page {auditPage} / {auditState.page_count || 1}
                  </button>
                  <button
                    className="btn btn-outline btn-sm join-item"
                    disabled={auditPage >= (auditState.page_count || 1)}
                    onClick={() =>
                      setAuditPage((page) =>
                        Math.min(auditState.page_count || 1, page + 1),
                      )
                    }
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      <Modal
        open={modal}
        title={`Edit ${settingsTabs.find((item) => item.id === tab)?.label || "settings"} settings`}
        onClose={() => setModal(false)}
        size="max-w-2xl"
      >
        <form className="grid gap-3" onSubmit={saveSettings}>
          <div className="card-body gap-5">
            {tab === "restaurant" ? <section className="grid gap-3">
              <h3 className="text-sm font-semibold text-base-content/70">
                Restaurant
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {field("restaurant_name", "Restaurant name")}
                {field("restaurant_phone", "Phone")}
                {field("restaurant_address", "Address")}
                {field("restaurant_website", "Website")}
                {field("restaurant_email", "Email")}
                {field("restaurant_tax_number", "Tax number")}
                {field("currency_symbol", "Currency")}
                <label className="form-control w-full">
                  <span className="label-text">Theme</span>
                  <select
                    className="select select-bordered w-full"
                    value={normalizeTheme(settings.theme || DEFAULT_THEME)}
                    onChange={(event) =>
                      setSettings({ ...settings, theme: event.target.value })
                    }
                  >
                    {AVAILABLE_THEMES.map((theme) => (
                      <option key={theme} value={theme}>
                        {themeLabel(theme)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-control w-full">
                  <span className="label-text">Font</span>
                  <select
                    className="select select-bordered w-full"
                    value={normalizeFont(settings.font_family || DEFAULT_FONT)}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        font_family: event.target.value,
                      })
                    }
                  >
                    {AVAILABLE_FONTS.map((font) => (
                      <option key={font.key} value={font.key}>
                        {font.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </section> : null}
            {tab === "branding" ? <section className="grid gap-3">
              <h3 className="text-sm font-semibold text-base-content/70">
                Branding
              </h3>
              {imageField("restaurant_logo_url", "Logo", uploadBrandLogo)}
              {imageField(
                "login_background_image_url",
                "Login background",
                uploadLoginBackground,
              )}
              {imageField("favicon_url", "Favicon", uploadBrandLogo)}
            </section> : null}
            {tab === "delivery" ? <section className="grid gap-3">
              <h3 className="text-sm font-semibold text-base-content/70">
                Delivery
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {field("restaurant_latitude", "Restaurant latitude", "number")}
                {field(
                  "restaurant_longitude",
                  "Restaurant longitude",
                  "number",
                )}
                {field("delivery_radius_km", "Delivery radius km", "number")}
                {field(
                  "delivery_max_duration_minutes",
                  "Max delivery duration minutes",
                  "number",
                )}
                {field("delivery_fee_per_km", "Delivery fee per km", "number")}
                {field(
                  "delivery_minimum_fee",
                  "Minimum delivery price",
                  "number",
                )}
                {field("route_api_url", "Route API URL")}
              </div>
            </section> : null}
            {tab === "hours" ? <section className="grid gap-3">
              <div>
                <h3 className="text-sm font-semibold text-base-content/70">
                  Restaurant hours
                </h3>
                <p className="mt-1 text-xs leading-5 text-base-content/55">
                  These hours define the restaurant business day and the outer
                  boundary for website ordering.
                </p>
              </div>
              <div className="grid gap-3 lg:grid-cols-2">
                <RadialTimePicker
                  label="Opening time"
                  value={settings.restaurant_open_time || "12:00"}
                  onChange={(value) =>
                    setSettings({ ...settings, restaurant_open_time: value })
                  }
                  helper="The business day starts at this time."
                />
                <RadialTimePicker
                  label="Closing time"
                  value={settings.restaurant_close_time || "05:00"}
                  onChange={(value) =>
                    setSettings({ ...settings, restaurant_close_time: value })
                  }
                  helper="A cross-midnight close time is supported."
                />
              </div>
            </section> : null}
            {tab === "website" ? <section className="grid gap-3">
              <h3 className="text-sm font-semibold text-base-content/70">
                Online Ordering
              </h3>
              <p className="text-xs leading-5 text-base-content/55">
                Website orders follow the restaurant opening and closing times above.
              </p>
              <div className="grid gap-3 md:grid-cols-2">
                {selectField("online_orders_enabled", "Allow online orders", [
                  { value: "true", label: "Yes" },
                  { value: "false", label: "No" },
                ])}
                <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3">
                  <span className="label-text">Show deals in POS and on website</span>
                  <input
                    className="toggle toggle-primary"
                    type="checkbox"
                    checked={settings.website_deals_enabled !== "false"}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        website_deals_enabled: event.target.checked ? "true" : "false",
                      })
                    }
                  />
                </label>
                <label className="label cursor-pointer justify-start gap-3 rounded-box border border-base-300 px-3">
                  <span className="label-text">Require stock for POS and website</span>
                  <input
                    className="toggle toggle-primary"
                    type="checkbox"
                    checked={settings.stock_required !== "false"}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        stock_required: event.target.checked ? "true" : "false",
                      })
                    }
                  />
                </label>
                {selectField("online_order_timezone", "Timezone", [
                  { value: "Asia/Karachi", label: "Pakistan Standard Time" },
                ])}
              </div>
            </section> : null}
            {tab === "discounts" ? <section className="grid gap-3">
              <h3 className="text-sm font-semibold text-base-content/70">
                Menu Discount
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {selectField(
                  "menu_wide_discount_enabled",
                  "Enable menu wide discount",
                  [
                    { value: "false", label: "No" },
                    { value: "true", label: "Yes" },
                  ],
                )}
                {field(
                  "menu_wide_discount_percent",
                  "Discount percent",
                  "number",
                )}
                {selectField(
                  "menu_wide_discount_website_only",
                  "Apply discount on restaurant website only",
                  [
                    { value: "false", label: "No, apply everywhere" },
                    { value: "true", label: "Yes" },
                  ],
                )}
              </div>
            </section> : null}
            {tab === "taxes" ? <section className="grid gap-3">
              <h3 className="text-sm font-semibold text-base-content/70">
                Taxes And Receipt
              </h3>
              <div className="grid gap-3 md:grid-cols-2">
                {field("cash_tax_percent", "Cash tax percent", "number")}
                {field("card_tax_percent", "Card tax percent", "number")}
                {field("receipt_footer", "Receipt footer")}
                {selectField("tax_enabled", "Apply and show tax", [
                  { value: "true", label: "Yes" },
                  { value: "false", label: "No" },
                ])}
                {selectField("allow_negative_stock", "Allow negative stock adjustments", [
                  { value: "false", label: "No" },
                  { value: "true", label: "Yes" },
                ])}
              </div>
            </section> : null}
            <div className="modal-action">
              <button
                className="btn btn-ghost"
                type="button"
                onClick={() => setModal(false)}
              >
                Cancel
              </button>
              <LoadingButton
                className="btn btn-primary"
                loading={isActionPending?.("POST:/api/settings")}
                loadingText="Saving"
                type="submit"
              >
                Save settings
              </LoadingButton>
            </div>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(userModal)}
        title={userModal === "edit" ? "Edit user" : "Create user"}
        onClose={() => setUserModal(null)}
        size="max-w-2xl"
      >
        <form className="grid gap-3" onSubmit={saveUser}>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="form-control w-full">
              <span className="label-text">Name</span>
              <input
                className="input input-bordered w-full"
                required
                value={userForm.name}
                onChange={(event) =>
                  setUserForm({ ...userForm, name: event.target.value })
                }
              />
            </label>
            <label className="form-control w-full">
              <span className="label-text">Username</span>
              <input
                className="input input-bordered w-full"
                required
                value={userForm.username}
                onChange={(event) =>
                  setUserForm({ ...userForm, username: event.target.value })
                }
              />
            </label>
            <label className="form-control w-full md:col-span-2">
              <span className="label-text">Role</span>
              <select className="select select-bordered w-full" required value={userForm.role || ""} onChange={(event) => setUserForm({ ...userForm, role: event.target.value, customPermissions: false })}>
                <option value="">Choose a role</option>
                {rolesState.map((role) => <option key={role.id} value={role.name}>{role.name}</option>)}
              </select>
            </label>
            <label className="form-control w-full md:col-span-2">
              <span className="label-text">
                {userModal === "edit" ? "New password (optional)" : "Password"}
              </span>
              <input
                className="input input-bordered w-full"
                type="password"
                required={userModal !== "edit"}
                value={userForm.password}
                onChange={(event) =>
                  setUserForm({ ...userForm, password: event.target.value })
                }
              />
            </label>
            {userModal === "edit" ? (
              <label className="label cursor-pointer justify-start gap-2">
                <input
                  className="toggle toggle-primary"
                  type="checkbox"
                  checked={userForm.is_active}
                  onChange={(event) =>
                    setUserForm({
                      ...userForm,
                      is_active: event.target.checked,
                    })
                  }
                />
                Active
              </label>
            ) : null}
          </div>
          <div className="rounded-box border border-base-300 bg-base-200/40 p-3 text-sm">
            <div className="font-semibold">Role access</div>
            <div className="mt-1 text-base-content/60">{userForm.customPermissions ? `This user currently has custom access: ${permissionsLabel(userForm.customPermissionMap)}. Choose a different role to switch to role permissions.` : permissionsLabel(rolesState.find((role) => role.name === userForm.role)?.permission_map || "")}</div>
          </div>
          {userForm.role !== "Admin" ? (
            <div className="rounded-box border border-base-300 p-3">
              <h3 className="mb-2 text-sm font-semibold">Branch access</h3>
              <div className="grid gap-2 sm:grid-cols-2">
                {branches.map((branch) => (
                  <label
                    className="label cursor-pointer justify-start gap-2"
                    key={branch.id}
                  >
                    <input
                      className="checkbox checkbox-primary checkbox-sm"
                      type="checkbox"
                      checked={(userForm.branch_ids || [])
                        .map(Number)
                        .includes(Number(branch.id))}
                      onChange={(event) =>
                        setUserForm((current) => {
                          const branchId = Number(branch.id);
                          const currentIds = (current.branch_ids || []).map(
                            Number,
                          );
                          const nextIds = event.target.checked
                            ? Array.from(new Set([...currentIds, branchId]))
                            : currentIds.filter((id) => id !== branchId);
                          return {
                            ...current,
                            branch_ids: nextIds,
                            default_branch_id:
                              event.target.checked && !current.default_branch_id
                                ? branchId
                                : nextIds.includes(
                                      Number(current.default_branch_id),
                                    )
                                  ? current.default_branch_id
                                  : nextIds[0] || "",
                          };
                        })
                      }
                    />
                    <span>{branch.name}</span>
                  </label>
                ))}
              </div>
              {userForm.branch_ids?.length ? (
                <label className="form-control mt-3">
                  <span className="label-text">Default branch</span>
                  <select
                    className="select select-bordered"
                    value={userForm.default_branch_id || userForm.branch_ids[0]}
                    onChange={(event) =>
                      setUserForm({
                        ...userForm,
                        default_branch_id: Number(event.target.value),
                      })
                    }
                  >
                    {userForm.branch_ids.map((id) => (
                      <option key={id} value={id}>
                        {branches.find(
                          (branch) => Number(branch.id) === Number(id),
                        )?.name || id}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="mt-2 text-xs text-error">
                  Assign at least one branch before saving this user.
                </div>
              )}
            </div>
          ) : null}
          <div className="modal-action">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setUserModal(null)}
            >
              Cancel
            </button>
            <LoadingButton
              className="btn btn-primary"
              loading={isActionPending?.(
                userModal === "edit"
                  ? `users:update:${userForm.id}`
                  : "users:create",
              )}
              loadingText="Saving"
              type="submit"
            >
              Save user
            </LoadingButton>
          </div>
        </form>
      </Modal>
      <Modal
        open={roleModal}
        title={roleForm.id ? "Edit role" : "Create role"}
        onClose={() => setRoleModal(false)}
        size="max-w-3xl"
      >
        <form className="grid gap-4" onSubmit={saveRole}>
          <label className="form-control">
            <span className="label-text">Role name</span>
            <input className="input input-bordered" required maxLength={40} value={roleForm.name} onChange={(event) => setRoleForm({ ...roleForm, name: event.target.value })} />
          </label>
          <div className="overflow-x-auto rounded-box border border-base-300">
            <table className="table table-sm">
              <thead><tr><th>Page</th>{PERMISSION_ACTIONS.map((action) => <th key={action} className="capitalize">{action}</th>)}</tr></thead>
              <tbody>
                {PAGE_PERMISSIONS.map((permission) => (
                  <tr key={permission.key}>
                    <td>{permission.label}</td>
                    {PERMISSION_ACTIONS.map((action) => (
                      <td key={action}>
                        <input className="checkbox checkbox-primary checkbox-sm" type="checkbox" checked={Boolean(roleForm.permissions?.[permission.key]?.[action])} onChange={() => toggleRolePermission(permission.key, action)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="modal-action">
            <button className="btn btn-ghost" type="button" onClick={() => setRoleModal(false)}>Cancel</button>
            <LoadingButton className="btn btn-primary" loading={isActionPending?.(roleForm.id ? `roles:update:${roleForm.id}` : "roles:create")} loadingText="Saving" type="submit">Save role</LoadingButton>
          </div>
        </form>
      </Modal>
      <Modal
        open={branchModal}
        title={branchForm.id ? "Edit branch" : "Create branch"}
        onClose={() => setBranchModal(false)}
        size="max-w-xl"
      >
        <form className="grid gap-3" onSubmit={saveBranch}>
          <div className="grid gap-3 md:grid-cols-2">
            <label className="form-control">
              <span className="label-text">Name</span>
              <input
                className="input input-bordered"
                required
                value={branchForm.name}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, name: e.target.value })
                }
              />
            </label>
            <label className="form-control">
              <span className="label-text">Code</span>
              <input
                className="input input-bordered"
                required
                value={branchForm.code}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, code: e.target.value })
                }
              />
            </label>
            <label className="form-control">
              <span className="label-text">Slug</span>
              <input
                className="input input-bordered"
                value={branchForm.slug}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, slug: e.target.value })
                }
              />
            </label>
            <label className="form-control">
              <span className="label-text">Phone</span>
              <input
                className="input input-bordered"
                value={branchForm.phone}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, phone: e.target.value })
                }
              />
            </label>
            <label className="form-control md:col-span-2">
              <span className="label-text">Address</span>
              <input
                className="input input-bordered"
                value={branchForm.address}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, address: e.target.value })
                }
              />
            </label>
            <label className="form-control">
              <span className="label-text">Latitude</span>
              <input
                className="input input-bordered"
                type="number"
                step="any"
                value={branchForm.latitude}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, latitude: e.target.value })
                }
              />
            </label>
            <label className="form-control">
              <span className="label-text">Longitude</span>
              <input
                className="input input-bordered"
                type="number"
                step="any"
                value={branchForm.longitude}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, longitude: e.target.value })
                }
              />
            </label>
            <p className="text-xs leading-5 text-base-content/55 md:col-span-2">
              These coordinates set this branch’s website map pin and delivery origin. Use the coordinates for this branch only.
            </p>
            <label className="form-control">
              <span className="label-text">Delivery radius (km)</span>
              <input
                className="input input-bordered"
                type="number"
                step="0.1"
                value={branchForm.delivery_radius_km}
                onChange={(e) =>
                  setBranchForm({
                    ...branchForm,
                    delivery_radius_km: e.target.value,
                  })
                }
              />
            </label>
          </div>
          <div className="flex gap-4">
            <label className="label cursor-pointer gap-2">
              <input
                className="toggle toggle-primary"
                type="checkbox"
                checked={branchForm.is_active}
                onChange={(e) =>
                  setBranchForm({ ...branchForm, is_active: e.target.checked })
                }
              />
              Active
            </label>
            <label className="label cursor-pointer gap-2">
              <input
                className="toggle toggle-primary"
                type="checkbox"
                checked={branchForm.ordering_enabled}
                onChange={(e) =>
                  setBranchForm({
                    ...branchForm,
                    ordering_enabled: e.target.checked,
                  })
                }
              />
              Online ordering
            </label>
          </div>
          <div className="modal-action">
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => setBranchModal(false)}
            >
              Cancel
            </button>
            <LoadingButton
              className="btn btn-primary"
              loading={isActionPending?.("branch:save")}
              loadingText="Saving"
              type="submit"
            >
              Save branch
            </LoadingButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
