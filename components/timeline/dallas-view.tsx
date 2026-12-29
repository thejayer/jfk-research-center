import Link from "next/link";
import type { CaseTimelineEvent, CaseTimelineIndex } from "@/lib/api-types";
import { JFK_MARQUEE_WINDOWS, JFK_TRACK_BY_ID } from "@/lib/jfk-timeline-tracks";
import { TrackMarker } from "@/components/stories/track-marker";
import { EventCard } from "./event-card";

const DALLAS_START = "1963-11-22";
const DALLAS_END = "1963-11-25";

const DAY_LABELS: Record<string, { weekday: string; full: string }> = {
  "1963-11-22": { weekday: "Friday", full: "November 22, 1963" },
  "1963-11-23": { weekday: "Saturday", full: "November 23, 1963" },
  "1963-11-24": { weekday: "Sunday", full: "November 24, 1963" },
  "1963-11-25": { weekday: "Monday", full: "November 25, 1963" },
};

export function DallasView({ data }: { data: CaseTimelineIndex }) {
  const events = data.events
    .filter((e) => e.date >= DALLAS_START && e.date <= DALLAS_END)
    .sort((a, b) => {
      if (a.date !== b.date) return a.date < b.date ? -1 : 1;
      const at = a.timeLocal ?? "";
      const bt = b.timeLocal ?? "";
      return at < bt ? -1 : at > bt ? 1 : 0;
    });

  const byDay = new Map<string, CaseTimelineEvent[]>();
  for (const e of events) {
    if (!byDay.has(e.date)) byDay.set(e.date, []);
    byDay.get(e.date)!.push(e);
  }
  const days = Array.from(byDay.keys()).sort();
  const marquee = JFK_MARQUEE_WINDOWS.find((w) => w.id === "dallas-1963-11-22-25");
  const discrepancies =
    marquee?.milestones.filter((m) => Boolean(m.discrepancyNote)) ?? [];

  return (
    <section aria-label="72 hours in Dallas, November 22–25 1963">
      <div
        style={{
          padding: "16px 18px",
          marginBottom: 24,
          border: "1px solid var(--border-strong)",
          borderRadius: "var(--radius-md)",
          background: "color-mix(in srgb, var(--text) 4%, var(--surface))",
          display: "grid",
          gap: 14,
        }}
      >
        <div style={{ maxWidth: "72ch" }}>
          <div
            className="eyebrow"
            style={{ fontSize: "0.7rem", marginBottom: 6, letterSpacing: "0.12em" }}
          >
            Marquee window
          </div>
          <p
            className="muted"
            style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.55 }}
          >
            {events.length} hour-by-hour events from the motorcade through the
            transfer of Oswald and his shooting by Ruby. Times are local Central
            Standard Time as recorded in the Warren Commission Report and HSCA
            chronology.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <Link
            prefetch={false}
            href="/stories/dealey-plaza-1229-1235"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--text)",
              background: "var(--text)",
              color: "var(--bg)",
              fontSize: "0.8rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Open Dealey Plaza walkthrough (12:29–12:35 CST) →
          </Link>
          <Link
            prefetch={false}
            href="/dealey-plaza/trajectory"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-strong)",
              background: "var(--surface)",
              color: "var(--text)",
              fontSize: "0.8rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            3D trajectory sandbox →
          </Link>
          <Link
            prefetch={false}
            href="/dealey-plaza"
            style={{
              display: "inline-flex",
              alignItems: "center",
              padding: "7px 12px",
              borderRadius: "var(--radius-sm)",
              border: "1px solid var(--border-strong)",
              background: "var(--surface)",
              color: "var(--text)",
              fontSize: "0.8rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            Witness map →
          </Link>
        </div>

        {marquee && marquee.milestones.length > 0 && (
          <nav aria-label="Dallas quick-jump milestones" style={{ display: "grid", gap: 8 }}>
            <div className="eyebrow" style={{ fontSize: "0.66rem" }}>
              Quick-jump milestones
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {days.map((day) => {
                const label = DAY_LABELS[day]?.weekday ?? day;
                return (
                  <a
                    key={day}
                    href={`#dallas-${day}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "4px 10px",
                      borderRadius: 999,
                      border: "1px solid var(--border-strong)",
                      background: "var(--bg)",
                      color: "var(--text)",
                      fontSize: "0.74rem",
                      textDecoration: "none",
                    }}
                  >
                    {label} ({byDay.get(day)?.length ?? 0})
                  </a>
                );
              })}
              {marquee.milestones
                .filter((ms) => ms.eventId && events.some((ev) => ev.id === ms.eventId))
                .slice(0, 6)
                .map((ms) => {
                  const track = JFK_TRACK_BY_ID[ms.trackId];
                  return (
                    <a
                      key={ms.id}
                      href={`#${encodeURIComponent(ms.eventId!)}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "4px 10px",
                        borderRadius: 999,
                        border: "1px solid var(--border)",
                        background: "var(--surface)",
                        color: "var(--text-muted)",
                        fontSize: "0.74rem",
                        textDecoration: "none",
                      }}
                    >
                      <TrackMarker
                        shape={track.markerShape}
                        color={`var(${track.cssVar})`}
                        size={8}
                      />
                      <span className="num">{ms.timeLabel ?? ms.date}</span>
                      <span>{ms.title}</span>
                    </a>
                  );
                })}
            </div>
          </nav>
        )}

        {discrepancies.length > 0 && (
          <details style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
            <summary style={{ cursor: "pointer", color: "var(--text)", fontWeight: 600 }}>
              Documented clock & record discrepancies ({discrepancies.length})
            </summary>
            <ul style={{ margin: "8px 0 0", paddingInlineStart: 18, display: "grid", gap: 6 }}>
              {discrepancies.map((item) => (
                <li key={item.id}>
                  <strong style={{ color: "var(--text)" }}>
                    {item.timeLabel ? `${item.timeLabel} — ` : ""}
                    {item.title}:
                  </strong>{" "}
                  {item.discrepancyNote}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>

      <ol
        className="dallas-track"
        style={{
          listStyle: "none",
          margin: 0,
          padding: 0,
          position: "relative",
        }}
      >
        {days.map((day) => {
          const dayEvents = byDay.get(day)!;
          const labels = DAY_LABELS[day];
          return (
            <li key={day} style={{ marginBottom: 28 }}>
              <h2
                id={`dallas-${day}`}
                style={{
                  fontFamily: "var(--font-serif)",
                  fontSize: "1.4rem",
                  letterSpacing: "-0.005em",
                  marginBottom: 4,
                }}
              >
                {labels?.weekday ?? day}
              </h2>
              <div
                className="muted num"
                style={{
                  fontSize: "0.82rem",
                  letterSpacing: "0.04em",
                  marginBottom: 14,
                }}
              >
                {labels?.full ?? day} · {dayEvents.length}{" "}
                {dayEvents.length === 1 ? "event" : "events"}
              </div>
              <ol
                style={{
                  listStyle: "none",
                  margin: 0,
                  padding: 0,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                {dayEvents.map((e) => (
                  <li key={e.id} className="dallas-event-row">
                    <div
                      className="num dallas-event-time"
                      aria-hidden="true"
                    >
                      {e.timeLocal ?? "—"}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <EventCard event={e} as="article" />
                    </div>
                  </li>
                ))}
              </ol>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
