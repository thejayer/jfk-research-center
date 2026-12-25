import { describe, expect, it } from "vitest";
import { isRenderableImageUrl } from "../safe-url";

describe("isRenderableImageUrl", () => {
  it("accepts safe relative and http(s) URLs with image extensions", () => {
    expect(isRenderableImageUrl("/images/ce-399.jpg")).toBe(true);
    expect(isRenderableImageUrl("/assets/photo.PNG?v=2")).toBe(true);
    expect(isRenderableImageUrl("https://cdn.example.org/scan.webp")).toBe(true);
    expect(isRenderableImageUrl("http://example.org/plate.svg")).toBe(true);
  });

  it("rejects archival HTML catalog pages, protocol-relative URLs, and non-http schemes", () => {
    expect(isRenderableImageUrl("https://catalog.archives.gov/id/304970")).toBe(
      false,
    );
    expect(
      isRenderableImageUrl("https://catalog.archives.gov/id/6186375"),
    ).toBe(false);
    expect(
      isRenderableImageUrl(
        "https://www.archives.gov/research/jfk/assassination-records",
      ),
    ).toBe(false);
    expect(isRenderableImageUrl("//evil.example/img.png")).toBe(false);
    expect(isRenderableImageUrl("/\\evil.example/img.png")).toBe(false);
    expect(isRenderableImageUrl("javascript:alert(1)//.jpg")).toBe(false);
    expect(isRenderableImageUrl("")).toBe(false);
    expect(isRenderableImageUrl(null)).toBe(false);
  });
});
