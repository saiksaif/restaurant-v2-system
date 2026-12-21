export const PAGE_PERMISSIONS = [
  { key: "dashboard", label: "Dashboard", path: "/" },
  { key: "pos", label: "Checkout", path: "/pos" },
  { key: "orders", label: "Online Orders", path: "/orders" },
  { key: "tables", label: "Tables", path: "/tables" },
  { key: "waiter", label: "Waiter", path: "/waiter" },
  { key: "products", label: "Products", path: "/products" },
  { key: "deals", label: "Deals", path: "/deals" },
  { key: "inventory", label: "Inventory", path: "/inventory" },
  { key: "cash", label: "Cash Register", path: "/cash" },
  { key: "sales", label: "Sales History", path: "/sales" },
  { key: "returns", label: "Returns", path: "/returns" },
  { key: "purchases", label: "Purchases", path: "/purchases" },
  { key: "accounts", label: "Accounts", path: "/accounts" },
  { key: "reports", label: "Reports", path: "/reports" },
  { key: "settings", label: "Settings", path: "/settings" }
];

export const ROUTE_PERMISSIONS = Object.fromEntries(PAGE_PERMISSIONS.map((permission) => [permission.path, permission.key]));
export const PERMISSION_ACTIONS = ["read", "edit", "delete"];

export function permissionKeys(value) {
  if (value === "*") return ["*"];
  if (Array.isArray(value)) return value.filter(Boolean);
  return String(value || "").split(",").map((permission) => permission.trim()).filter(Boolean);
}

export function hasPermission(user, permission) {
  if (!permission) return true;
  if (permission === "*") return user?.effective_permissions === "*";
  if (typeof permission === "object") {
    if (user?.effective_permissions === "*") return true;
    const page = permission.page;
    const action = permission.action || "read";
    return Boolean(user?.permission_map?.[page]?.[action]);
  }
  const effective = user?.effective_permissions || "";
  return effective === "*" || permissionKeys(effective).includes(permission) || Boolean(user?.permission_map?.[permission]?.read);
}

export function canRead(user, page) {
  return hasPermission(user, { page, action: "read" });
}

export function canEdit(user, page) {
  return hasPermission(user, { page, action: "edit" });
}

export function canDelete(user, page) {
  return hasPermission(user, { page, action: "delete" });
}

export function isFullAccess(user) {
  return user?.effective_permissions === "*";
}

export function firstAllowedPath(user) {
  if (isFullAccess(user)) return "/";
  return PAGE_PERMISSIONS.find((permission) => hasPermission(user, permission.key))?.path || null;
}

export function permissionsLabel(value) {
  if (value && typeof value === "object") {
    const labels = Object.entries(value)
      .filter(([, actions]) => actions?.read || actions?.edit || actions?.delete)
      .map(([key, actions]) => {
        const label = PAGE_PERMISSIONS.find((permission) => permission.key === key)?.label || key;
        const actionLabel = PERMISSION_ACTIONS.filter((action) => actions?.[action]).join("/");
        return `${label} (${actionLabel})`;
      });
    return labels.length ? labels.join(", ") : "No access";
  }
  if (value === "*") return "Full access";
  const keys = permissionKeys(value);
  if (!keys.length) return "No access";
  return keys.map((key) => PAGE_PERMISSIONS.find((permission) => permission.key === key)?.label || key).join(", ");
}
