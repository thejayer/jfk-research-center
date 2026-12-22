import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { TrajectorySandbox } from "@/components/dealey-plaza/trajectory-sandbox";
import { fetchHistoricalDealeyPlazaWitnesses } from "@/lib/api-client";
import { publicPageMetadata } from "@/lib/seo";

export const metadata: Metadata = publicPageMetadata({
  path: "/dealey-plaza/trajectory",
  title: "Dealey Plaza, 1963 — reconstruction and trajectory sandbox",
  description:
    "Explore a source-informed 1963 Dealey Plaza reconstruction and compare provisional straight-line trajectory assumptions.",
});

export default async function DealeyPlazaTrajectoryPage() {
  const historicalWitnessPayload = await fetchHistoricalDealeyPlazaWitnesses();

  return (
    <div style={{ paddingBottom: 96 }}>
      <div className="container" style={{ paddingTop: 20, marginBottom: 26 }}>
        <Breadcrumb
          items={[
            { label: "Home", href: "/" },
            { label: "Dealey Plaza", href: "/dealey-plaza" },
            { label: "Trajectory sandbox" },
          ]}
          style={{ marginBottom: 22 }}
        />
        <div style={{ maxWidth: "76ch" }}>
          <div className="eyebrow" style={{ color: "var(--text-muted)" }}>
            Dealey Plaza / trajectory sandbox
          </div>
          <h1
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "clamp(2rem, 1.45rem + 1.8vw, 3rem)",
              letterSpacing: 0,
              marginTop: 8,
              marginBottom: 14,
              lineHeight: 1.08,
            }}
          >
            Explore Dealey Plaza in 1963.
          </h1>
          <p
            className="muted"
            style={{ fontSize: "1.02rem", lineHeight: 1.65 }}
          >
            Explore the streets, architecture and landscape through a
            source-informed reconstruction, then vary assumptions in the
            trajectory sandbox. The sixth-floor window is the reconstructed
            southeast bay. Zapruder frames are placed at the CE 884
            rifle-window line-of-sight distance and depression from that bay.
            Station and elevation are transcribed but are not used to move Elm
            (street fit remains out of scope). Those Commission numbers are
            not proof of a shot path; researchers dispute some CE 884 frame
            labels. Other plaza details remain approximate.
          </p>
          <div
            style={{
              display: "flex",
              gap: 10,
              flexWrap: "wrap",
              marginTop: 18,
            }}
          >
            <Link
              prefetch={false}
              href="/dealey-plaza"
              style={{
                border: "1px solid var(--border)",
                padding: "8px 12px",
                color: "var(--text)",
                fontSize: "0.88rem",
              }}
            >
              Witness map
            </Link>
            <Link
              prefetch={false}
              href="/topic/dealey-plaza"
              style={{
                border: "1px solid var(--border)",
                padding: "8px 12px",
                color: "var(--text)",
                fontSize: "0.88rem",
              }}
            >
              Source records
            </Link>
          </div>
        </div>
      </div>

      <div className="container">
        <TrajectorySandbox
          historicalWitnesses={historicalWitnessPayload.witnesses}
          historicalWitnessStatus={historicalWitnessPayload.status}
        />
      </div>
    </div>
  );
}
