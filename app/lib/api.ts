import type { StoredCartItem } from "./cart";

export const API_BASE_URL = (process.env.NEXT_PUBLIC_API_BASE_URL || "").replace(/\/$/, "");

export type Branch = { id: number; name: string; code: string; slug: string; address: string; phone: string; latitude: number | null; longitude: number | null; is_active: boolean; ordering_enabled: boolean; delivery_radius_km: number; distance_km?: number };

export type MenuItem = {
  id: number;
  name: string;
  category_id: number | null;
  category_name: string | null;
  sub_category_id: number | null;
  sub_category_name: string | null;
  unit: string;
  sale_unit_size: number;
  sale_price: number;
  discount_percent: number;
  product_discount_percent?: number;
  menu_wide_discount_percent?: number;
  discounted_sale_price: number;
  online_description: string | null;
  online_image_url: string | null;
  online_sort_order: number;
};

export type DealProduct = {
  productId: number;
  name: string;
  quantity: number;
};

export type Deal = {
  id: number;
  name: string;
  slug: string;
  serialNumber: string;
  description: string | null;
  image: string | null;
  originalPrice: number | null;
  salePrice: number;
  isActive: boolean;
  isFeatured: boolean;
  displayOrder: number;
  discountPercent: number;
  menu_wide_discount_percent?: number;
  products: DealProduct[];
};

export type PublicMenuSection = {
  category: string;
  count: number;
  sub_categories: { name: string; count: number }[];
};

export type PaginatedResult<T> = {
  rows: T[];
  total: number;
  page: number;
  page_size: number | "all";
  page_count: number;
};

export type PublicHomeData = {
  popularItems: MenuItem[];
  deals: Deal[];
  categories: string[];
};

export type OnlineOrderingAvailability = {
  enabled: boolean;
  withinHours: boolean;
  restaurantWithinHours: boolean;
  onlineWithinHours: boolean;
  acceptingOrders: boolean;
  reason: "open" | "restaurant_closed" | "outside_hours" | "disabled";
  message: string;
  startTime: string;
  endTime: string;
  startLabel: string;
  endLabel: string;
  restaurantStartTime: string;
  restaurantEndTime: string;
  restaurantStartLabel: string;
  restaurantEndLabel: string;
  onlineStartTime: string;
  onlineEndTime: string;
  onlineStartLabel: string;
  onlineEndLabel: string;
  timezone: string;
  phone: string;
};

export type PublicSiteConfig = {
  restaurantName: string;
  address: string;
  phone: string;
  website: string;
  email: string;
  taxNumber: string;
  logoUrl: string;
  loginBackgroundImageUrl: string;
  currencySymbol: string;
  websiteDealsEnabled: boolean;
  delivery: {
    center: { latitude: number; longitude: number } | null;
    radiusKm: number;
    maxDurationMinutes: number;
    feePerKm: number;
    minimumFee: number;
    configured: boolean;
  };
  menuWideDiscount: {
    enabled: boolean;
    percent: number;
  };
  onlineOrdering: OnlineOrderingAvailability;
};

export type OnlineOrderItem = {
  id: number;
  product_name: string;
  quantity: number;
  unit_price: number;
  discount: number;
  line_total: number;
  note: string | null;
};

export type OnlineOrder = {
  id: number;
  order_code: string;
  status: "pending" | "accepted" | "preparing" | "out_for_delivery" | "ready_for_pickup" | "delivered" | "picked_up" | "cancelled";
  fulfillment_type: "delivery" | "pickup";
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  payment_preference: "cash_on_delivery" | "online_transfer_on_delivery";
  subtotal: number;
  item_discount_total: number;
  delivery_fee: number;
  tax_total: number;
  grand_total: number;
  note: string | null;
  rider_name: string | null;
  rider_phone: string | null;
  rider_vehicle: string | null;
  items: OnlineOrderItem[];
  created_at: string;
  updated_at: string;
};

export type DeliveryConfig = {
  center: {
    latitude: number;
    longitude: number;
  } | null;
  radius_km: number;
  max_duration_minutes: number;
  delivery_fee_per_km: number;
  delivery_minimum_fee: number;
  configured: boolean;
};

export type DeliveryRoute = {
  distanceMeters: number;
  distanceKm: number;
  durationSeconds: number;
  durationMinutes: number;
  geometry: string;
  deliveryFee: number;
  maxDistanceKm: number;
  maxDurationMinutes: number;
  deliverable: boolean;
};

type ApiEnvelope<T> = {
  ok: boolean;
  result?: T;
  error?: string;
};

export function money(value: number) {
  return new Intl.NumberFormat("en-PK", {
    style: "currency",
    currency: "PKR",
    maximumFractionDigits: 0,
  }).format((value || 0) / 100);
}

export function productImageUrl(imageUrl?: string | null) {
  if (!imageUrl) return "/heera-chargha-feast.png";
  // This legacy catalog record points to an object that no longer exists in R2.
  // Avoid sending it through Next's image optimizer, which would log a 404 on
  // every page load before the client-side fallback can run.
  if (imageUrl === "https://assets.pakfrichicks.com/products/product-1795977946374-8ab4543e60e2.webp") {
    return "/heera-chargha-feast.png";
  }
  if (imageUrl.startsWith("/uploads/")) return `${apiBaseUrl()}${imageUrl}`;
  return imageUrl;
}

export const dealImageUrl = productImageUrl;

export async function publicApi<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");
  if (typeof window !== "undefined") {
    const branch = window.localStorage.getItem("public_branch_slug");
    const isNearestBranchLookup = path.startsWith("/api/public/branches/nearest");
    if (branch && !isNearestBranchLookup) headers.set("X-Branch-Slug", branch);
  }
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });
  const json = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !json.ok) throw new Error(json.error || "Request failed");
  return json.result as T;
}

async function cachedPublicApi<T>(path: string): Promise<T> {
  const response = await fetch(`${apiBaseUrl()}${path}`, {
    headers: { "Content-Type": "application/json" },
    next: { revalidate: Number(process.env.NEXT_PUBLIC_MENU_REVALIDATE_SECONDS || 60) || 60 },
  });
  const json = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !json.ok) throw new Error(json.error || "Request failed");
  return json.result as T;
}

function branchPath(path: string, branchSlug?: string) {
  if (!branchSlug) return path;
  const separator = path.includes("?") ? "&" : "?";
  return `${path}${separator}branch=${encodeURIComponent(branchSlug)}`;
}

export async function getMenu(branchSlug?: string) {
  try {
    const result = await cachedPublicApi<{ menu: MenuItem[] }>(branchPath("/api/public/menu", branchSlug));
    return result.menu;
  } catch {
    return [];
  }
}

export async function getHomeData(branchSlug?: string) {
  try {
    return await cachedPublicApi<PublicHomeData>(branchPath("/api/public/home", branchSlug));
  } catch {
    return { popularItems: [], deals: [], categories: [] };
  }
}

export async function getMenuSections(branchSlug?: string) {
  try {
    const result = await cachedPublicApi<{ sections: PublicMenuSection[] }>(branchPath("/api/public/menu-sections", branchSlug));
    return result.sections;
  } catch {
    return [];
  }
}

export async function getMenuPage(params: { category?: string; sub_category?: string; page?: number; page_size?: number | "all" } = {}) {
  const query = new URLSearchParams();
  if (params.category) query.set("category", params.category);
  if (params.sub_category) query.set("sub_category", params.sub_category);
  if (params.page) query.set("page", String(params.page));
  query.set("page_size", String(params.page_size || 24));
  try {
    const result = await cachedPublicApi<{ menu: MenuItem[] } & PaginatedResult<MenuItem>>(`/api/public/menu?${query.toString()}`);
    return { ...result, rows: result.rows || result.menu || [] };
  } catch {
    return { rows: [], menu: [], total: 0, page: 1, page_size: params.page_size || 24, page_count: 1 };
  }
}

function apiBaseUrl() {
  if (API_BASE_URL) return API_BASE_URL;
  if (typeof window !== "undefined") {
    if (window.location.port === "3000" || window.location.port === "3001") {
      return `${window.location.protocol}//${window.location.hostname}:7634`;
    }
    return window.location.origin;
  }
  return "http://127.0.0.1:7634";
}

export async function getDeals(branchSlug?: string) {
  try {
    const result = await cachedPublicApi<{ deals: Deal[] }>(branchPath("/api/public/deals", branchSlug));
    return result.deals;
  } catch {
    return [];
  }
}

export async function getDealsPage(params: { page?: number; page_size?: number | "all"; featured?: boolean; branch?: string } = {}) {
  const query = new URLSearchParams();
  if (params.page) query.set("page", String(params.page));
  query.set("page_size", String(params.page_size || 12));
  if (params.featured) query.set("featured", "true");
  if (params.branch) query.set("branch", params.branch);
  try {
    const result = await cachedPublicApi<{ deals: Deal[] } & PaginatedResult<Deal>>(`/api/public/deals?${query.toString()}`);
    return { ...result, rows: result.rows || result.deals || [] };
  } catch {
    return { rows: [], deals: [], total: 0, page: 1, page_size: params.page_size || 12, page_count: 1 };
  }
}

export async function getFeaturedDeals(branchSlug?: string) {
  try {
    const result = await cachedPublicApi<{ deals: Deal[] }>(branchPath("/api/public/deals/featured", branchSlug));
    return result.deals;
  } catch {
    return [];
  }
}

export async function getDeal(slug: string, branchSlug?: string) {
  try {
    const result = await cachedPublicApi<{ deal: Deal }>(branchPath(`/api/public/deal?slug=${encodeURIComponent(slug)}`, branchSlug));
    return result.deal;
  } catch {
    return null;
  }
}

export async function getPublicSiteConfig() {
  return await publicApi<PublicSiteConfig>("/api/public/site-config");
}

export async function getBranches() {
  const result = await publicApi<{ branches: Branch[] }>("/api/public/branches");
  return result.branches || [];
}

export type CartValidationResult = {
  items: StoredCartItem[];
  removed: { type: string; id: number; name: string; reason: string }[];
  onlineOrdering: OnlineOrderingAvailability;
};

export async function validatePublicCart(items: StoredCartItem[]) {
  return await publicApi<CartValidationResult>("/api/public/cart/validate", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}
