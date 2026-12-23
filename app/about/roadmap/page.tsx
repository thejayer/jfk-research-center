import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import {
  ROADMAP,
  resolveRoadmapHref,
  type RoadmapStatus,
} from "@/lib/roadmap";
import { publicPageMetadata } from "@/lib/seo";
import { AboutHero, ArrowRightIcon, BackLink } from "../about-components";
import styles from "../about.module.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = publicPageMetadata({
  path: "/about/roadmap",
  title: "Roadmap",
  description:
    "Shipped, in-progress, and planned surfaces of the JFK Research Center.",
});

const STATUS_LABEL: Record<RoadmapStatus, string> = {
  shipped: "Shipped",
  in_progress: "In progress",
  planned: "Planned",
};

const STATUS_BADGE_CLASS: Record<RoadmapStatus, string> = {
  shipped: styles.badgeShipped,
  in_progress: styles.badgeInProgress,
  planned: styles.badgePlanned,
};

const STATUS_DOT_CLASS: Record<RoadmapStatus, string> = {
  shipped: styles.dotShipped,
  in_progress: styles.dotInProgress,
  planned: styles.dotPlanned,
};

export default function RoadmapPage() {
  const groups: RoadmapStatus[] = ["in_progress", "planned", "shipped"];
  const counts = Object.fromEntries(
    groups.map((status) => [
      status,
      ROADMAP.filter((item) => item.status === status).length,
    ]),
  ) as Record<RoadmapStatus, number>;

  return (
    <div className={`container ${styles.page}`}>
      <Breadcrumb
        items={[
          { label: "Home", href: "/" },
          { label: "About", href: "/about" },
          { label: "Roadmap" },
        ]}
        className={styles.breadcrumb}
      />
      <AboutHero
        title="Roadmap"
        aside={
          <nav
            aria-label="Roadmap status overview"
            className={styles.panel}
          >
            <div className={`eyebrow ${styles.panelEyebrow}`}>
              Status overview
            </div>
            <div className={styles.statusOverviewList}>
              {groups.map((status) => (
                <a
                  key={status}
                  href={`#${status}`}
                  className={styles.statusOverviewLink}
                >
                  <span className={styles.statusOverviewLabelWrap}>
                    <span
                      aria-hidden="true"
                      className={`${styles.statusDot} ${STATUS_DOT_CLASS[status]}`}
                    />
                    <span className={styles.statusOverviewLabel}>
                      {STATUS_LABEL[status]}
                    </span>
                  </span>
                  <span className={`num ${styles.statusOverviewCount}`}>
                    {counts[status]}
                  </span>
                  <ArrowRightIcon />
                </a>
              ))}
            </div>
          </nav>
        }
      >
        <p>
          The site is built in waves. This ledger tracks what is live today,
          what is actively being expanded, and what remains planned - including
          deferred routes like <code>/ask</code> - grouped by status and
          delivery phase.
        </p>
      </AboutHero>

      {groups.map((status) => {
        const items = ROADMAP.filter((i) => i.status === status);
        if (items.length === 0) return null;
        return (
          <section
            key={status}
            id={status}
            aria-label={STATUS_LABEL[status]}
            className={styles.roadmapSection}
          >
            <div className={styles.roadmapGroupHeader}>
              <h2 className={styles.roadmapGroupHeading}>
                {STATUS_LABEL[status]}
              </h2>
              <span className={`muted num ${styles.roadmapGroupCount}`}>
                {items.length}
              </span>
            </div>
            <ul className={styles.roadmapList}>
              {items.map((item) => {
                const isPath = item.surface.startsWith("/");
                const href = resolveRoadmapHref(item);
                return (
                  <li key={item.surface} className={styles.roadmapCard}>
                    <div className={styles.roadmapMeta}>
                      <span
                        className={`${styles.badge} ${STATUS_BADGE_CLASS[status]}`}
                      >
                        {STATUS_LABEL[status]}
                      </span>
                      <span className={`muted ${styles.roadmapPhase}`}>
                        {item.phase}
                      </span>
                    </div>
                    <div className={styles.roadmapItemTitle}>
                      {href ? (
                        href.startsWith("/api/") ? (
                          <a href={href} className={styles.roadmapLink}>
                            {item.label}
                          </a>
                        ) : (
                          <Link
                            prefetch={false}
                            href={href}
                            className={styles.roadmapLink}
                          >
                            {item.label}
                          </Link>
                        )
                      ) : (
                        <span>{item.label}</span>
                      )}
                    </div>
                    {isPath && (
                      <div className={`muted num ${styles.roadmapPath}`}>
                        {item.surface}
                      </div>
                    )}
                    <p className={`muted ${styles.roadmapDesc}`}>
                      {item.description}
                    </p>
                    {item.trackingUrl && (
                      <div className={styles.roadmapTracking}>
                        <a
                          href={item.trackingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.roadmapTrackingLink}
                        >
                          Tracking issue
                          <ArrowRightIcon />
                        </a>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <BackLink href="/about" label="Back to About" />
    </div>
  );
}
