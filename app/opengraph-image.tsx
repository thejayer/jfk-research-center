import { ImageResponse } from "next/og";

export const alt = "JFK Research Center";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#1f1b17",
          color: "#ece6dd",
          padding: "72px 80px",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 22,
            letterSpacing: "0.18em",
            textTransform: "uppercase",
            color: "#c68b84",
          }}
        >
          Archival study
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              display: "flex",
              fontSize: 72,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              fontWeight: 600,
            }}
          >
            JFK Research Center
          </div>
          <div
            style={{
              display: "flex",
              maxWidth: 820,
              fontSize: 28,
              lineHeight: 1.35,
              color: "#aaa39b",
            }}
          >
            Primary-source records from the U.S. National Archives Catalog.
          </div>
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 22,
            letterSpacing: "0.08em",
            textTransform: "uppercase",
            color: "#8cb1d1",
          }}
        >
          researchjfk.ai
        </div>
      </div>
    ),
    size,
  );
}
