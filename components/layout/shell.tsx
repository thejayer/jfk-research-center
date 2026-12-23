import type { ReactNode } from "react";
import { fetchCorpusManifest } from "@/lib/api-client";
import {
  MASTHEAD_STATUS_NOTE,
  mastheadReleaseNote,
} from "@/lib/corpus-coverage";
import { isLoginGateEnabled } from "@/lib/login-flag";
import { LoginGateRuntimeProvider } from "./login-gate-runtime";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { KeyboardShortcuts } from "./keyboard-shortcuts";

export function Shell({ children }: { children: ReactNode }) {
  const gateOn = isLoginGateEnabled();
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        background: "var(--bg)",
      }}
    >
      <LoginGateRuntimeProvider serverEnabled={gateOn}>
        <a className="skip-content" href="#main-content">Skip to content</a>
        <div role="region" aria-label="Collection masthead">
          <MastheadStrip />
        </div>
        <header style={{ position: "sticky", top: 0, zIndex: 40 }}>
          {gateOn ? <SiteHeader showSignIn /> : <SiteHeader />}
        </header>
        <main id="main-content" tabIndex={-1} style={{ flex: 1, minWidth: 0 }}>{children}</main>
        <SiteFooter showLegalLinks={gateOn} />
      </LoginGateRuntimeProvider>
      <KeyboardShortcuts />
    </div>
  );
}

async function MastheadStrip() {
  let releaseNote = mastheadReleaseNote(null);
  try {
    releaseNote = mastheadReleaseNote(await fetchCorpusManifest());
  } catch {
    // Keep the conservative fallback so a warehouse miss cannot imply 2026.
  }

  return (
    <div
      style={{
        borderBottom: "1px solid var(--border)",
        background: "var(--surface)",
        color: "var(--text-muted)",
        fontSize: "0.7rem",
        letterSpacing: "0.1em",
        textTransform: "uppercase",
      }}
    >
      <div
        className="container"
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 18,
          minHeight: 32,
          whiteSpace: "nowrap",
          overflow: "hidden",
        }}
      >
        <span
          className="masthead-collection-label"
          style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}
        >
          <span className="masthead-collection-label-long">
            JFK Assassination Records Collection / U.S. National Archives
          </span>
          <span className="masthead-collection-label-short">
            JFK records / NARA
          </span>
        </span>
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 16,
            flexShrink: 0,
          }}
        >
          <span className="masthead-release-note">{releaseNote}</span>
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                background: "var(--cat-investigation)",
                boxShadow:
                  "0 0 0 3px color-mix(in srgb, var(--cat-investigation) 22%, transparent)",
              }}
            />
            {MASTHEAD_STATUS_NOTE}
          </span>
        </span>
      </div>
      <style>{`
        .masthead-collection-label-short {
          display: none;
        }

        @media (max-width: 960px) {
          .masthead-release-note {
            display: none;
          }
        }

        @media (max-width: 720px) {
          .masthead-collection-label-long {
            display: none;
          }

          .masthead-collection-label-short {
            display: inline;
          }
        }
      `}</style>
    </div>
  );
}
