export const parseAmount = (value) => Number(String(value || 0).replaceAll(",", ""));

export const cents = (value) => Math.round(parseAmount(value) * 100);

export function formatAmount(value) {
  if (value === null || value === undefined) return "-";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return new Intl.NumberFormat("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatMinorAmount(value) {
  if (value === null || value === undefined) return "-";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return formatAmount(amount / 100);
}

export function formatMoney(value, symbol = "Rs") {
  if (value === null || value === undefined) return "-";
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "-";
  return `${symbol} ${formatMinorAmount(value)}`;
}

export function taxRateForMethod(settings, method) {
  if (settings?.tax_enabled === "false") return 0;
  if (method === "card") return Number(settings?.card_tax_percent || 0);
  if (method === "cash") return Number(settings?.cash_tax_percent || settings?.default_tax_percent || 0);
  return 0;
}

export function calculateTax(settings, taxable, method) {
  return Math.round(Math.max(0, taxable) * taxRateForMethod(settings, method) / 100);
}
