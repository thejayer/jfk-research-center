export function normalizeHttpUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url.toString();
  } catch {
    return null;
  }
}

const IMAGE_EXTENSION_RE = /\.(?:jpe?g|png|webp|gif|avif|svg)$/i;

/**
 * Returns true only for safe relative paths (excluding protocol-relative `//`)
 * or http(s) URLs whose pathname ends with a standard raster/vector image extension.
 */
export function isRenderableImageUrl(value: string | null | undefined): boolean {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//") || trimmed.includes("://")) return false;
    const pathname = trimmed.split(/[?#]/, 1)[0] ?? "";
    return IMAGE_EXTENSION_RE.test(pathname);
  }

  const normalized = normalizeHttpUrl(trimmed);
  if (!normalized) return false;
  try {
    const url = new URL(normalized);
    return IMAGE_EXTENSION_RE.test(url.pathname);
  } catch {
    return false;
  }
}

