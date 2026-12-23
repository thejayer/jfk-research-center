import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./about.module.css";

export type AboutNavItem = {
  href: string;
  label: string;
  detail: string;
};

export function AboutHero({
  eyebrow = "About",
  title,
  children,
  aside,
}: {
  eyebrow?: string;
  title: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <header
      className={aside ? `${styles.hero} ${styles.heroWithAside}` : styles.hero}
    >
      <div className={styles.heroCopy}>
        <div className={`eyebrow ${styles.heroEyebrow}`}>{eyebrow}</div>
        <h1 className={styles.heroTitle}>{title}</h1>
        <div className={`muted ${styles.heroLead}`}>{children}</div>
      </div>
      {aside}
    </header>
  );
}

export function AboutNav({
  items,
  title = "Trust pages",
  ariaLabel,
}: {
  items: AboutNavItem[];
  title?: string;
  ariaLabel?: string;
}) {
  return (
    <nav aria-label={ariaLabel ?? title} className={styles.panel}>
      <div className={`eyebrow ${styles.panelEyebrow}`}>{title}</div>
      <div className={styles.navList}>
        {items.map((item) => {
          const inner = (
            <>
              <span className={styles.navLinkBody}>
                <span className={styles.navLabel}>{item.label}</span>
                <span className={`muted ${styles.navDetail}`}>
                  {item.detail}
                </span>
              </span>
              <ArrowRightIcon />
            </>
          );

          if (item.href.startsWith("#") || item.href.startsWith("/api/")) {
            return (
              <a key={item.href} href={item.href} className={styles.navLink}>
                {inner}
              </a>
            );
          }

          return (
            <Link
              prefetch={false}
              key={item.href}
              href={item.href}
              className={styles.navLink}
            >
              {inner}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export function StatGrid({
  stats,
}: {
  stats: Array<{ label: string; value: string; hint: string }>;
}) {
  return (
    <div className={styles.statGrid}>
      {stats.map((stat) => (
        <div key={stat.label} className={styles.statCard}>
          <div className={`num ${styles.statValue}`}>{stat.value}</div>
          <div className={`eyebrow ${styles.statLabel}`}>{stat.label}</div>
          <p className={`muted ${styles.statHint}`}>{stat.hint}</p>
        </div>
      ))}
    </div>
  );
}

export function AboutSection({
  id,
  title,
  children,
}: {
  id?: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.section}>
      <h2 className={styles.sectionHeading}>{title}</h2>
      <div className={styles.sectionBody}>{children}</div>
    </section>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <div className={styles.backLinkWrap}>
      <Link prefetch={false} href={href} className={styles.backLink}>
        <ArrowLeftIcon />
        {label}
      </Link>
    </div>
  );
}

export function ArrowRightIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <path
        d="M3 8h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="m8.75 4.25 3.75 3.75-3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ArrowLeftIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <path
        d="M13 8H4"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <path
        d="M7.25 4.25 3.5 8l3.75 3.75"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
