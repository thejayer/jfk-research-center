import Link from "next/link";
import type { CSSProperties } from "react";

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

export function Breadcrumb({
  items,
  style,
  className,
}: {
  items: BreadcrumbItem[];
  style?: CSSProperties;
  className?: string;
}) {
  return (
    <nav
      aria-label="Breadcrumb"
      className={className ? `site-breadcrumb ${className}` : "site-breadcrumb"}
      style={style}
    >
      <ol>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`}>
              {index > 0 && (
                <span aria-hidden="true" className="site-breadcrumb-sep">
                  /
                </span>
              )}
              {!isLast && item.href ? (
                <Link prefetch={false} href={item.href}>
                  {item.label}
                </Link>
              ) : (
                <span
                  aria-current={isLast ? "page" : undefined}
                  className={isLast ? "site-breadcrumb-current" : undefined}
                >
                  {item.label}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
