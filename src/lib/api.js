export function backendOrigin() {
  if (typeof window === "undefined") return "http://127.0.0.1:7634";
  if (import.meta.env.VITE_API_BASE_URL) return String(import.meta.env.VITE_API_BASE_URL).replace(/\/$/, "");
  if (window.location.port === "4829") return `${window.location.protocol}//${window.location.hostname}:7634`;
  return window.location.origin;
}

export function productImageSrc(imageUrl) {
  if (!imageUrl) return "";
  if (String(imageUrl).startsWith("/uploads/")) return `${backendOrigin()}${imageUrl}`;
  return imageUrl;
}

function currentUserId() {
  try {
    return JSON.parse(localStorage.getItem("pos_user") || "null")?.id || 1;
  } catch {
    return 1;
  }
}

function currentBranchId() {
  try { return localStorage.getItem("pos_branch_id") || ""; } catch { return ""; }
}

export async function api(path, { body, method = "POST", userId = currentUserId() } = {}) {
  const url = path.startsWith("http") ? path : `${backendOrigin()}${path}`;
  const res = await fetch(url, {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(currentBranchId() ? { "X-Branch-Id": currentBranchId() } : {}) },
    body: ["POST", "PUT", "PATCH"].includes(method) ? JSON.stringify(body || {}) : undefined
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.result;
}

export async function uploadProductImage(blob, { userId = currentUserId(), branchId = "" } = {}) {
  const form = new FormData();
  const ext = blob.type === "image/png" ? "png" : "webp";
  form.append("image", blob, `product-image.${ext}`);
  if (branchId) form.append("branch_id", String(branchId));
  const res = await fetch(`${backendOrigin()}/api/uploads/product-image`, {
    method: "POST",
    credentials: "include",
    body: form
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.result;
}

export async function uploadDealImage(blob, { userId = currentUserId() } = {}) {
  const form = new FormData();
  const ext = blob.type === "image/png" ? "png" : "webp";
  form.append("image", blob, `deal-image.${ext}`);
  const res = await fetch(`${backendOrigin()}/api/uploads/deal-image`, {
    method: "POST",
    credentials: "include",
    body: form
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.result;
}

export async function uploadUserImage(blob) {
  const form = new FormData();
  const ext = blob.type === "image/png" ? "png" : "webp";
  form.append("image", blob, `profile-image.${ext}`);
  const res = await fetch(`${backendOrigin()}/api/uploads/user-image`, {
    method: "POST",
    credentials: "include",
    body: form
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.result;
}

async function uploadBrandAsset(path, blob, filename) {
  const form = new FormData();
  const ext = blob.type === "image/png" ? "png" : "webp";
  form.append("image", blob, `${filename}.${ext}`);
  const res = await fetch(`${backendOrigin()}${path}`, {
    method: "POST",
    credentials: "include",
    body: form
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error);
  return json.result;
}

export function uploadBrandLogo(blob) {
  return uploadBrandAsset("/api/uploads/brand-logo", blob, "brand-logo");
}

async function processLoginBackground(file) {
  if (!file || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Choose a JPG, PNG, or WebP image.");
  }
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 720 / bitmap.width, 720 / bitmap.height);
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    bitmap.close?.();
    throw new Error("Unable to process this image.");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  for (const quality of [0.86, 0.78, 0.7, 0.62, 0.54, 0.46, 0.38, 0.3]) {
    const compressed = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", quality));
    if (compressed?.type === "image/webp" && compressed.size <= 400 * 1024) return compressed;
  }
  throw new Error("Image could not be compressed below 400KB. Choose a smaller image.");
}

export async function uploadLoginBackground(file, branchId = "") {
  const blob = await processLoginBackground(file);
  const form = new FormData();
  form.append("image", blob, "login-background.webp");
  if (branchId) form.append("branch_id", String(branchId));
  const response = await fetch(`${backendOrigin()}/api/uploads/login-background`, { method: "POST", credentials: "include", body: form });
  const json = await response.json();
  if (!json.ok) throw new Error(json.error);
  return json.result;
}
