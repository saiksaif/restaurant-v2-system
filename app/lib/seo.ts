export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://pakfrichicks.com").replace(/\/+$/, "");

export const SITE_NAME = "Heera Chargha";
export const SITE_TITLE = "Heera Chargha | Traditional BBQ, Chargha & Pakistani Food in Lahore";
export const SITE_DESCRIPTION =
  "Order authentic chargha, sajji, BBQ, karahi, rice, and Pakistani food from Heera Chargha in Lahore.";
export const SITE_KEYWORDS = [
  "Heera Chargha",
  "chargha Lahore",
  "sajji Lahore",
  "BBQ Lahore",
  "fried chicken Lahore",
  "Pakistani food Lahore",
  "online food delivery Lahore",
  "chargha delivery Lahore"
];

export const DEFAULT_OG_IMAGE = "/heera-chargha-hero.png";

export function absoluteUrl(path = "/") {
  if (/^https?:\/\//i.test(path)) return path;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}
