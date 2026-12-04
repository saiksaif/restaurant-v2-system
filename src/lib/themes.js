export const AVAILABLE_THEMES = [
  "light",
  "dark",
  "cupcake",
  "bumblebee",
  "corporate",
  "retro",
  "valentine",
  "pastel",
  "halloween",
  "coffee",
  "caramellatte",
];

export const DEFAULT_THEME = "light";
export const DEFAULT_FONT = "system";

export const AVAILABLE_FONTS = [
  { key: "serif", label: "Georgia Serif", stack: 'Georgia, "Times New Roman", Times, serif' },
  { key: "system", label: "System Sans", stack: 'Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif' },
  { key: "arial", label: "Arial", stack: 'Arial, Helvetica, sans-serif' },
  { key: "verdana", label: "Verdana", stack: 'Verdana, Geneva, sans-serif' },
  { key: "tahoma", label: "Tahoma", stack: 'Tahoma, Geneva, sans-serif' },
  { key: "trebuchet", label: "Trebuchet MS", stack: '"Trebuchet MS", Arial, sans-serif' },
  { key: "mono", label: "Monospace", stack: '"SFMono-Regular", Consolas, "Liberation Mono", Menlo, monospace' },
];

export function normalizeTheme(theme) {
  return AVAILABLE_THEMES.includes(theme) ? theme : DEFAULT_THEME;
}

export function themeLabel(theme) {
  return theme
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replaceAll("-", " ")
    .replaceAll("_", " ")
    .replace(/^\w/, (letter) => letter.toUpperCase());
}

export function normalizeFont(font) {
  return AVAILABLE_FONTS.some((option) => option.key === font) ? font : DEFAULT_FONT;
}

export function fontLabel(font) {
  return AVAILABLE_FONTS.find((option) => option.key === normalizeFont(font))?.label || AVAILABLE_FONTS[0].label;
}

export function fontStack(font) {
  return AVAILABLE_FONTS.find((option) => option.key === normalizeFont(font))?.stack || AVAILABLE_FONTS[0].stack;
}
