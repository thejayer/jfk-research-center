import { LinkButton } from "@/components/ui/button";
import { safeUserNextPath } from "@/lib/user-next-path";

export function DocumentLoginPreviewNotice({
  documentId,
}: {
  documentId: string;
}) {
  const next = safeUserNextPath(`/document/${documentId}`);
  const href = `/login?next=${encodeURIComponent(next)}`;
  return (
    <section
      aria-label="Sign in to read the full record"
      style={{
        padding: "22px 24px",
        border: "1px dashed var(--border-strong)",
        borderRadius: "var(--radius-md)",
        background: "var(--surface)",
        marginBottom: 8,
      }}
    >
      <div className="eyebrow" style={{ marginBottom: 8 }}>
        Public preview
      </div>
      <p
        className="muted"
        style={{ fontSize: "0.95rem", maxWidth: "62ch", marginBottom: 16 }}
      >
        Catalog metadata and a short excerpt stay public. The full
        extracted text and page images need a free account. Appearance in
        a record is not an accusation.
      </p>
      <LinkButton href={href} variant="primary" size="md">
        Sign in to read the full record
      </LinkButton>
    </section>
  );
}
