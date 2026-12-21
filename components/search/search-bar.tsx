"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { refinedSearchUrl, type ParsedSearch } from "@/lib/search";
import { isSearchGroup } from "@/lib/constants";

export function SearchBar({
  autoFocus,
  current,
  size = "md",
  placeholder = "Search the JFK archive",
}: {
  autoFocus?: boolean;
  current?: ParsedSearch;
  size?: "md" | "lg";
  placeholder?: string;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const initial = params?.get("q") ?? "";
  const [value, setValue] = useState(initial);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!autoFocus) return;
    const anchor = window.location.hash.slice(1);
    const result = anchor.startsWith("record-") ? document.getElementById(anchor) : null;
    if (result?.matches("[data-search-result]")) {
      result.focus({ preventScroll: true });
      result.scrollIntoView({ block: "center" });
    } else {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => setValue(initial), [initial]);

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = value.trim();
    if (current) {
      const data = new FormData(e.currentTarget);
      const from = data.get("yearFrom"), to = data.get("yearTo");
      const end = e.currentTarget.elements.namedItem("yearTo");
      if (from && to && Number(from) > Number(to) && end instanceof HTMLInputElement) {
        end.closest("details")?.setAttribute("open", "");
        end.setCustomValidity("Choose an end year on or after the start year.");
        end.reportValidity();
        end.setCustomValidity("");
        return;
      }
      router.push(refinedSearchUrl(current, q, data));
      return;
    }
    const mode = params?.get("mode");
    const group = params?.get("group");
    const next = new URLSearchParams();
    if (q) next.set("q", q);
    if (mode === "mention" || mode === "semantic") next.set("mode", mode);
    if (isSearchGroup(group) && group !== "results") {
      next.set("group", group);
    }
    router.push(`/search?${next.toString()}`);
  }

  const height = size === "lg" ? 60 : 46;
  const fontSize = size === "lg" ? "1.1rem" : "0.98rem";

  return (
    <form
      id={current ? "archive-query" : undefined}
      onSubmit={submit}
      role="search"
      aria-label="Search archive"
      style={{
        display: "flex",
        alignItems: "center",
        background: "var(--surface)",
        border: "1px solid var(--border-strong)",
        borderRadius: "var(--radius-md)",
        transition:
          "border-color var(--motion), box-shadow var(--motion), background var(--motion)",
        height,
        paddingLeft: 16,
        paddingRight: 6,
        boxShadow: size === "lg" ? "var(--shadow-md)" : "var(--shadow-sm)",
        width: "auto",
        maxWidth: "100%",
        minWidth: 0,
        boxSizing: "border-box",
      }}
      onFocusCapture={(e) => {
        (e.currentTarget as HTMLFormElement).style.borderColor = "var(--accent)";
      }}
      onBlurCapture={(e) => {
        (e.currentTarget as HTMLFormElement).style.borderColor =
          "var(--border-strong)";
      }}
    >
      <SearchIcon />
      <input
        ref={inputRef}
        data-search-input="true"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label="Search query"
        style={{
          flex: 1,
          minWidth: 0,
          border: "none",
          outline: "none",
          background: "transparent",
          color: "var(--text)",
          marginLeft: 10,
          fontSize,
          fontFamily: "inherit",
        }}
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setValue("");
            inputRef.current?.focus();
          }}
          aria-label="Clear search"
          style={{
            color: "var(--text-muted)",
            marginRight: 6,
            width: 30,
            height: 30,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            fontSize: "1rem",
            lineHeight: 1,
            flexShrink: 0,
          }}
        >
          <span aria-hidden>×</span>
        </button>
      )}
      <button
        type="submit"
        style={{
          height: height - 12,
          padding: "0 16px",
          background: "var(--text)",
          color: "var(--bg)",
          borderRadius: "var(--radius-sm)",
          fontWeight: 500,
          fontSize: "0.9rem",
          flexShrink: 0,
        }}
      >
        Search
      </button>
    </form>
  );
}

function SearchIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      style={{ color: "var(--text-muted)", flexShrink: 0 }}
    >
      <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.4" />
      <path
        d="M13.5 13.5 L10.5 10.5"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}
