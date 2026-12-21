// Generate fragment-safe anchors even for record IDs containing spaces or slashes.
export function resultAnchor(id: string) {
  return "record-" + Array.from(id, c => c.codePointAt(0)!.toString(16)).join("-");
}

export function resultHref(href: string, id: string, search?: string) {
  if (!search || !/^\/search(?:[?#]|$)/.test(search)) return href;
  const [path, fragment] = href.split(/#(.*)/s);
  const back = search.split("#")[0] + "#" + resultAnchor(id);
  return path + (path.includes("?") ? "&" : "?") + "from=" + encodeURIComponent(back) +
    (fragment ? "#" + fragment : "");
}
