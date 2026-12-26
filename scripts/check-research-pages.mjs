import { chromium } from "playwright-core";

const MAX_429_RETRIES = 4;
const MAX_TOTAL_429_WAIT_MS = 120_000;
let remaining429WaitMs = MAX_TOTAL_429_WAIT_MS;

function consume429WaitBudget(waitMs) {
  if (waitMs > remaining429WaitMs) return false;
  remaining429WaitMs -= waitMs;
  return true;
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function parseRetryAfterMs(headerValue, attempt) {
  const raw = typeof headerValue === "string" ? headerValue.trim() : "";
  if (raw) {
    if (/^\d+(\.\d+)?$/.test(raw)) {
      return Math.min(65_000, Math.max(1_000, Math.ceil(Number(raw) * 1000)));
    }
    const now = Date.now();
    const parsedDate = Date.parse(raw);
    if (Number.isFinite(parsedDate) && parsedDate > now) {
      return Math.min(65_000, Math.max(1_000, parsedDate - now));
    }
  }
  return Math.min(60_000, (15 + attempt * 5) * 1000);
}

async function fetchWith429Retry(
  url,
  {
    method = "GET",
    timeoutMs = 30_000,
    headers,
    redirect = "error",
    label = url,
  } = {},
) {
  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
    const res = await fetch(url, {
      method,
      redirect,
      signal: AbortSignal.timeout(timeoutMs),
      headers,
    });
    if (res.status !== 429 || attempt === MAX_429_RETRIES) {
      return res;
    }
    const waitMs = parseRetryAfterMs(res.headers.get("retry-after"), attempt);
    if (!consume429WaitBudget(waitMs)) {
      console.log(
        `[rate-limit] ${label}: HTTP 429; retry budget exhausted (${Math.ceil(remaining429WaitMs / 1000)}s left, need ${Math.ceil(waitMs / 1000)}s)`,
      );
      return res;
    }
    await res.body?.cancel().catch(() => {});
    console.log(
      `[rate-limit] ${label}: HTTP 429; waiting ${Math.ceil(waitMs / 1000)}s before retry ${attempt + 1}/${MAX_429_RETRIES}`,
    );
    await delay(waitMs);
  }
  throw new Error(`${label} exhausted 429 retries`);
}

async function gotoWith429Retry(reader, url, label = url) {
  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
    const response =
      attempt > 0 && reader.url() === url
        ? await reader.reload({ waitUntil: "load", timeout: 45_000 })
        : await reader.goto(url, { waitUntil: "load", timeout: 45_000 });
    const status = response?.status() ?? 0;
    if (status !== 429 || attempt === MAX_429_RETRIES) {
      return response;
    }
    const waitMs = parseRetryAfterMs(response?.headers?.()["retry-after"], attempt);
    if (!consume429WaitBudget(waitMs)) {
      console.log(
        `[rate-limit] ${label}: HTTP 429; retry budget exhausted (${Math.ceil(remaining429WaitMs / 1000)}s left, need ${Math.ceil(waitMs / 1000)}s)`,
      );
      return response;
    }
    console.log(
      `[rate-limit] ${label}: HTTP 429; waiting ${Math.ceil(waitMs / 1000)}s before retry ${attempt + 1}/${MAX_429_RETRIES}`,
    );
    await delay(waitMs);
  }
  return null;
}

// Anonymous read-only checks. Keep the paths fixed and use a fresh browser
// context for the reader, which accepts browser traffic only.
async function page(path) {
  const res = await fetchWith429Retry("https://researchjfk.ai" + path, {
    redirect: "error",
    timeoutMs: 30_000,
    headers: { "User-Agent": "JFK-Research-Center/deploy-check" },
    label: path,
  });
  if (!res.ok) throw new Error(path + " returned " + res.status);
  return (await res.text())
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replaceAll("&amp;", "&");
}

async function check(name, run) {
  try {
    await run();
  } catch (error) {
    console.error("::warning::" + name + " failed. " + error.message);
    process.exitCode = 1;
  }
}

await check("OCR citation", async () => {
  const mentions = await page("/search?q=Oswald&mode=mention");
  const path = "/document/104-10002-10008?chunk=1";
  if (!mentions.includes('href="' + path + '#chunk-1"')) {
    throw new Error("Expected Oswald result to link to chunk 1.");
  }
  const executablePath = process.env.AXE_CHROMIUM_PATH?.trim() || undefined;
  const browser = await chromium.launch(
    executablePath ? { executablePath } : { channel: "chrome" },
  );
  try {
    const reader = await browser.newPage();
    reader.setDefaultTimeout(20000);
    const response = await gotoWith429Retry(
      reader,
      "https://researchjfk.ai" + path + "#chunk-1",
      path + "#chunk-1",
    );
    if (!response?.ok()) throw new Error("Reader returned " + response?.status());
    const hit = reader.locator("article#chunk-1 > p").filter({ hasText: /\boswald\b/i });
    await hit.waitFor();
    console.log("Oswald verified in the linked OCR text of 104-10002-10008, chunk 1.");

    const pages = reader.getByRole("navigation", { name: "OCR pages" });
    await pages.getByRole("button", { name: "Previous", exact: true }).click();
    const cover = reader.locator("article#chunk-0 > p");
    await cover.waitFor();
    if (/\boswald\b/i.test(await cover.innerText())) {
      throw new Error("Unexpected Oswald text on the cover.");
    }
    await pages.getByRole("button", { name: "Next", exact: true }).click();
    await hit.waitFor();
    console.log("Reader navigation verified from chunk 1 to the cover and back.");

    const chunk = reader.locator("article#chunk-1");
    const find = chunk.getByRole("searchbox", { name: "Find in this chunk" });
    await find.fill("oswald");
    const match = hit.locator('mark[aria-current="true"]');
    await match.waitFor();
    if (!/^oswald$/i.test(await match.innerText())) throw new Error("Unexpected selected match.");
    await match.evaluate(el => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
    });
    await chunk.locator("blockquote").filter({ hasText: /^oswald$/i }).waitFor();
    await chunk.getByRole("button", { name: /^Save to research tray:/ }).click();
    await reader.getByRole("button", { name: /^Research tray, 1 saved item$/ }).click();
    const tray = reader.getByRole("dialog", { name: "Research tray" });
    await tray.locator('a[href="' + path + '#chunk-1"]').waitFor();
    await reader.keyboard.press("Escape");
    await tray.waitFor({ state: "hidden" });
    await chunk.getByRole("button", { name: "Cite chunk 1", exact: true }).click();
    const formats = chunk.getByRole("region", { name: "Chunk citation formats" });
    await formats.waitFor();
    if (!(await formats.textContent()).includes(path + "#chunk-1")) throw new Error("Citation lost the chunk link.");
    console.log("Reader search, selected passage, local tray and citation link verified.");
  } finally {
    await browser.close();
  }
});

const scope = "entity=cia&entity=oswald&match=graph&yearFrom=1960&yearTo=1965";
const banner = "Graph records with medium or high confidence for every selected entity";
await check("Shared records", async () => {
  const firstPath = "/search?" + scope;
  const nextPath = firstPath + "&page=2";
  const first = await page(firstPath);
  if (!first.includes(banner) || !first.includes('href="' + nextPath + '"')) {
    throw new Error("Missing shared-record scope or next-page link.");
  }
  const second = await page(nextPath);
  const ids = html => Array.from(html.matchAll(/href="\/document\/([^"?]+)\?from=/g), m => m[1]);
  const a = ids(first);
  const b = ids(second);
  if (!second.includes(banner) || a.length !== 50 || !b.length ||
      new Set([...a, ...b]).size !== a.length + b.length) {
    throw new Error("Expected two non-overlapping result pages with the same graph filters.");
  }
  console.log("CIA + Oswald, 1960–1965. Distinct records on first two pages", a.length, b.length);
});

await check("Media scope", async () => {
  const html = await page("/search?group=media&" + scope);
  if (html.includes(banner) || !html.includes("Related JFK Library media")) {
    throw new Error("Expected a separate media heading without the graph evidence claim.");
  }
  console.log("Media scope verified.");
});

await check("Agent instructions", async () => {
  const guide = await page("/llms.txt");
  if (!guide.includes("Do not crawl") || !guide.includes("Offline archive access is closed.")) {
    throw new Error("Expected disabled private archive instructions");
  }
  const response = await fetchWith429Retry("https://researchjfk.ai/api/auth/archive", {
    method: "GET",
    redirect: "error",
    timeoutMs: 15_000,
    label: "/api/auth/archive",
  });
  if (response.status !== 404) throw new Error("Unexpected archive gate status " + response.status);
  console.log("Verified agent guide and disabled download route");
});
