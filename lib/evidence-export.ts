import { PUBLIC_SITE_ORIGIN } from "./constants";
import { normalizeResearchBriefItems, type ResearchBriefInput } from "./research-brief";

export function evidencePacket(input: ResearchBriefInput) {
  const sources = normalizeResearchBriefItems(input.items).flatMap(item => {
    if (/[\\\u0000-\u001f]/.test(item.href)) return [];
    const url = new URL(item.href, PUBLIC_SITE_ORIGIN);
    if (url.origin !== PUBLIC_SITE_ORIGIN) return [];
    return [{
      type: item.type, sourceId: item.sourceId, title: item.title,
      context: item.context, url: url.href, savedDate: item.savedDate,
    }];
  }).map((source, index) => ({ citation: index + 1, ...source }));
  return {
    version: 1,
    title: input.title?.trim() || "JFK research collection",
    question: input.question?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    scope: "Saved references, links and any selected excerpts. Check claims against the linked records before citing them.",
    sources,
  };
}

export function downloadEvidence(input: ResearchBriefInput) {
  const packet = evidencePacket(input);
  if (!packet.sources.length) return false;
  const blob = new Blob([JSON.stringify(packet, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = (packet.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80) || "jfk-research") + ".json";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30000);
  return true;
}
