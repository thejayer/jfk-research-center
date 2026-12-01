/**
 * JSON text safe to embed in `<script type="application/ld+json">`.
 * HTML parsers close a script tag on the first `</script>`, even when the
 * type is JSON-LD, so `<` from a warehouse title/abstract must not appear
 * raw. `>` / `&` / U+2028 / U+2029 are cheap extra line-terminator guards.
 */
export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}
