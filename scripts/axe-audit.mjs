// WCAG and responsive regression audit.
// Run locally against deterministic mock data:
//   npm run audit:a11y
// Run against an existing deployment:
//   npm run audit:a11y -- https://researchjfk.ai

import { once } from "node:events";
import { existsSync, readFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import axeModule from "@axe-core/playwright";

const AxeBuilder = axeModule.default ?? axeModule.AxeBuilder ?? axeModule;
const REPORT_PATH = "axe-report.json";
const ARTIFACT_DIR = "axe-artifacts";
const LOCAL_PORT = Number(process.env.AXE_AUDIT_PORT || 3100);
const requestedBase = process.argv[2]?.trim();
const baseUrl = (requestedBase || `http://127.0.0.1:${LOCAL_PORT}`).replace(/\/$/, "");
const mode = requestedBase ? "external" : "local-mock";
const MAX_EXTERNAL_429_RETRIES = 4;

const VIEWPORTS = [
  { name: "desktop", width: 1280, height: 900 },
  {
    name: "mobile",
    width: 390,
    height: 844,
    contextOptions: {
      isMobile: true,
      hasTouch: true,
      userAgent:
        "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
    },
  },
];

const ROUTES = [
  { name: "home", path: "/", trayFocus: true },
  { name: "advanced-search", path: "/search?advanced=1" },
  { name: "empty-search", path: "/search" },
  {
    name: "queried-search",
    path: "/search?q=Oswald",
    queriedResults: true,
  },
  {
    name: "document",
    path: "/document/wc-report-1964",
  },
  {
    name: "mention-search",
    path: "/search?q=Oswald&mode=mention",
  },
  { name: "custom-timeline", path: "/timeline?view=custom" },
  { name: "timeline", path: "/timeline" },
  { name: "timeline-list", path: "/timeline?view=list" },
  { name: "timeline-dallas", path: "/timeline?view=dallas" },
  {
    name: "timeline-event",
    path:
      mode === "local-mock"
        ? "/timeline/event/case-oswald-birth"
        : "/timeline/event/tl-1939-10-18-oswald-born",
  },
  { name: "entities", path: "/entities" },
  { name: "entity", path: "/entity/oswald" },
  { name: "topics", path: "/topics" },
  { name: "topic", path: "/topic/cia" },
  { name: "topic-expanded", path: "/topic/parkland-and-bethesda" },
  { name: "topic-oswald-defection", path: "/topic/oswald-defection-ussr" },
  { name: "topic-release-waves", path: "/topic/2017-2025-release-waves" },
  { name: "stories", path: "/stories" },
  { name: "story-dealey-plaza", path: "/stories/dealey-plaza-1229-1235" },
  { name: "story-oswald-minsk-nola", path: "/stories/oswald-1959-minsk-to-new-orleans-1963" },
  { name: "media", path: "/media" },
  { name: "media-item", path: "/media/jfkl-jfkwhp-1963-11-23-a" },
  {
    name: "open-questions",
    path: "/open-questions",
  },
  {
    name: "open-question",
    path: "/open-questions/cia",
  },
  { name: "graph", path: "/graph" },
  { name: "dealey-plaza", path: "/dealey-plaza" },
  { name: "trajectory", path: "/dealey-plaza/trajectory", serialViewports: true },
  { name: "evidence", path: "/evidence" },
  { name: "corrections", path: "/corrections" },
  { name: "about", path: "/about" },
  { name: "methodology", path: "/about/methodology" },
  { name: "editorial-policy", path: "/about/editorial-policy" },
  { name: "roadmap", path: "/about/roadmap" },
  { name: "docs", path: "/docs" },
  { name: "docs-api", path: "/docs/api" },
  { name: "docs-ai-agents", path: "/docs/ai-agents" },
  { name: "bibliography", path: "/bibliography" },
  { name: "glossary", path: "/glossary" },
  { name: "releases", path: "/releases" },
  { name: "tensions", path: "/tensions" },
  {
    name: "established-facts",
    path: "/established-facts",
  },
  { name: "research-paths", path: "/research-paths" },
  { name: "research-brief", path: "/research/brief" },
  { name: "compare", path: "/compare" },
  {
    name: "evidence-item",
    path: mode === "local-mock" ? "/evidence/ce-399" : "/evidence/CE-399",
  },
];

const report = {
  generatedAt: new Date().toISOString(),
  mode,
  baseUrl,
  viewports: VIEWPORTS,
  scenarios: [],
};

rmSync(ARTIFACT_DIR, { recursive: true, force: true });

let localServer;
let browser;
let failureCount = 0;

try {
  if (!requestedBase) {
    const nextBin = fileURLToPath(
      new URL("../node_modules/next/dist/bin/next", import.meta.url),
    );
    if (!(process.env.AXE_REUSE_BUILD === "1" && existsSync(".next/BUILD_ID"))) {
      await buildMockApp(nextBin);
    }
    localServer = startMockServer(nextBin);
    await waitForServer(baseUrl, localServer);
  }

  try {
    const executablePath = process.env.AXE_CHROMIUM_PATH?.trim();
    browser = await chromium.launch(executablePath ? { executablePath } : undefined);
  } catch (error) {
    throw new Error(
      `${messageOf(error)} Install Chromium with "npx playwright-core install chromium".`,
    );
  }

  const BLOCKING_MODERATE_RULES = new Set([
    "landmark-no-duplicate-main",
    "landmark-main-is-top-level",
    "landmark-unique",
    "heading-order",
  ]);
  const DARK_CONTRAST_ROUTES = new Set([
    "home",
    "queried-search",
    "mention-search",
    "document",
    "entities",
    "topics",
    "topic-expanded",
    "topic-oswald-defection",
    "topic-release-waves",
    "stories",
    "story-dealey-plaza",
    "story-oswald-minsk-nola",
    "media",
    "media-item",
    "timeline",
    "timeline-event",
    "open-question",
    "graph",
    "dealey-plaza",
    "evidence",
    "evidence-item",
    "corrections",
    "releases",
    "tensions",
    "research-paths",
    "about",
    "methodology",
    "editorial-policy",
    "roadmap",
    "docs",
    "docs-api",
    "docs-ai-agents",
    "entity",
    "glossary",
    "trajectory",
  ]);
  const MOBILE_DARK_CONTRAST_ROUTES = new Set([
    "home",
    "queried-search",
    "mention-search",
    "document",
    "tensions",
    "graph",
    "dealey-plaza",
    "trajectory",
    "evidence",
    "releases",
    "timeline-event",
    "media-item",
  ]);
  const RESIZE_SWEEP_ROUTES = new Set([
    "home",
    "queried-search",
    "mention-search",
    "document",
    "topics",
    "topic-expanded",
    "topic-oswald-defection",
    "stories",
    "story-dealey-plaza",
    "story-oswald-minsk-nola",
    "media",
    "graph",
    "dealey-plaza",
    "evidence",
    "releases",
    "tensions",
    "about",
    "roadmap",
    "docs",
    "docs-api",
    "docs-ai-agents",
    "bibliography",
    "open-question",
    "timeline-list",
    "established-facts",
    "trajectory",
  ]);
  const RESIZE_WIDTHS = [320, 768, 900, 1024, 1120, 1200];
  const ROUTE_CONCURRENCY = mode === "external" ? 1 : 2;

  let nextRouteIndex = 0;
  const resultsByRoute = new Array(ROUTES.length);

  const workerCount = Math.min(ROUTE_CONCURRENCY, ROUTES.length);
  const workers = Array.from({ length: workerCount }, async () => {
    const workerContexts = [];
    for (const viewport of VIEWPORTS) {
      workerContexts.push({
        viewport,
        context: await browser.newContext({
          viewport: { width: viewport.width, height: viewport.height },
          ...(viewport.contextOptions ?? {}),
        }),
      });
    }

    try {
      while (true) {
        const routeIndex = nextRouteIndex;
        nextRouteIndex += 1;
        if (routeIndex >= ROUTES.length) break;
        const route = ROUTES[routeIndex];
        const matchingContexts = workerContexts.filter(
          ({ viewport }) => !route.viewports || route.viewports.includes(viewport.name),
        );
        const runViewport = async ({ viewport, context }) => {
        const page = await context.newPage();
        const scenario = {
          name: `${viewport.name}:${route.name}`,
          route: route.path,
          url: `${baseUrl}${route.path}`,
          viewport,
          assertions: [],
          totalViolations: 0,
          seriousOrCritical: 0,
          violations: [],
        };
        let scenarioFailures = 0;

        try {
          try {
            const response = await gotoScenario(page, scenario.url, scenario.name);
            const status = response?.status() ?? 0;
            await page
              .locator("main")
              .first()
              .waitFor({ state: "visible", timeout: 15_000 });
            const headingText = (
              (await page.locator("main h1").first().textContent()) ?? ""
            ).trim();
            const isNotFoundPage = headingText.includes(
              "The page you requested is not in the archive.",
            );
            if (status >= 400 || status === 0 || isNotFoundPage) {
              throw new Error(
                `Route returned status=${status}, h1="${headingText.slice(0, 80)}"`,
              );
            }

            if (route.name === "trajectory") {
              await page
                .getByRole("heading", {
                  name: "Hypothesized shooter positions & crossfire",
                })
                .waitFor({ state: "visible", timeout: 30_000 });
            }

            const axeResults = await new AxeBuilder({ page })
              .withTags([
                "wcag2a",
                "wcag2aa",
                "wcag21aa",
                "wcag22aa",
                "best-practice",
              ])
              .analyze();
            const violations = axeResults.violations.filter(
              (violation) =>
                violation.impact === "serious" ||
                violation.impact === "critical" ||
                BLOCKING_MODERATE_RULES.has(violation.id),
            );

            if (
              (viewport.name === "desktop" && DARK_CONTRAST_ROUTES.has(route.name)) ||
              (viewport.name === "mobile" && MOBILE_DARK_CONTRAST_ROUTES.has(route.name))
            ) {
              await page.evaluate(async () => {
                const style = document.createElement("style");
                style.id = "__axe_no_transition__";
                style.textContent = "*, *::before, *::after { transition: none !important; animation: none !important; }";
                document.head.appendChild(style);
                document.documentElement.setAttribute("data-theme", "dark");
                void document.documentElement.offsetHeight;
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              });
              const darkAxe = await new AxeBuilder({ page })
                .withRules(["color-contrast"])
                .analyze();
              for (const violation of darkAxe.violations) {
                if (violation.impact === "serious" || violation.impact === "critical") {
                  violations.push({
                    ...violation,
                    id: `dark:${violation.id}`,
                  });
                }
              }
              await page.evaluate(async () => {
                document.documentElement.setAttribute("data-theme", "light");
                void document.documentElement.offsetHeight;
                await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
                document.getElementById("__axe_no_transition__")?.remove();
              });
            }

            scenario.totalViolations = axeResults.violations.length;
            scenario.seriousOrCritical = violations.length;
            scenario.violations = violations.map((violation) => ({
              id: violation.id,
              impact: violation.impact,
              help: violation.help,
              helpUrl: violation.helpUrl,
              nodes: violation.nodes.map((node) => ({
                target: node.target,
                summary: node.failureSummary,
              })),
            }));

            scenario.assertions.push(...(await responsiveAssertions(page)));

            if (mode === "local-mock" && ["entity", "topic"].includes(route.name)) {
              scenario.assertions.push(await profileAssertion(page));
            }
            if (mode === "local-mock" && route.name === "document") {
              scenario.assertions.push(await passageAssertion(page));
              const size = page.getByRole("button", { name: "Larger text" });
              const text = page.locator("#ocr-text article.ocr-chunk > p, #ocr-text > p").first();
              const before = await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
              await size.click({ timeout: 5000 });
              const after = await text.evaluate(el => parseFloat(getComputedStyle(el).fontSize));
              const jumps = await page.getByRole("navigation", { name: "On this record" })
                .locator("a").evaluateAll(links => links.every(a => document.getElementById(a.hash.slice(1))));
              scenario.assertions.push({
                name: "transcript-size-and-section-links",
                passed: after > before && jumps,
                details: { before, after, jumps },
              });
            }

            if (route.name === "custom-timeline" && mode === "local-mock") {
              scenario.assertions.push(await chronologyAssertion(page, viewport));
            }

            if (route.queriedResults) {
              scenario.assertions.push(
                await queriedResultVisibilityAssertion(page, viewport),
              );
              if (mode === "local-mock") scenario.assertions.push(await resultNavigation(page));
            }

            if (route.name === "advanced-search") {
              scenario.assertions.push({
                name: "advanced-search-deep-link",
                passed: await page.locator('select[name="field"]').isVisible(),
                details: {},
              });
            }
            if (route.trayFocus) {
              scenario.assertions.push(...(await trayFocusAssertions(page)));
              scenario.assertions.push(await navigationAssertion(page, viewport));
              if (mode === "local-mock" && viewport.name === "desktop") {
                scenario.assertions.push(await keyboardShortcutsToggleAssertion(page));
              }
            }
            if (mode === "local-mock" && route.name === "glossary") {
              scenario.assertions.push(await glossaryFilterAssertion(page));
            }
            if (mode === "local-mock" && route.name === "open-question" && viewport.name === "desktop") {
              scenario.assertions.push(await cryptonymPopoverAssertion(page, viewport));
            }
            if (mode === "local-mock" && route.name === "topic" && viewport.name === "desktop") {
              scenario.assertions.push(await topicTabsAssertion(page));
            }
            if (mode === "local-mock" && route.name === "trajectory") {
              scenario.assertions.push(
                await trajectoryCrossfireAssertion(page, viewport),
              );
            }
            if (route.name === "mention-search" && viewport.name === "desktop") {
              scenario.assertions.push(await mentionSearchTabHoverAssertion(page));
            }
            if (route.name === "tensions") {
              scenario.assertions.push(await tensionsPageAssertion(page));
            }
            if (route.name === "graph") {
              scenario.assertions.push(await graphLayoutAssertion(page));
            }
            if (route.name === "dealey-plaza") {
              scenario.assertions.push(await dealeyPlazaZoomPlacementAssertion(page));
            }
            if (route.name === "evidence") {
              scenario.assertions.push(await evidenceTableA11yAssertion(page));
            }
            if (viewport.name === "desktop" && RESIZE_SWEEP_ROUTES.has(route.name)) {
              scenario.assertions.push(
                await resizeSweepAssertion(page, route.name, RESIZE_WIDTHS, viewport),
              );
            }
          } catch (error) {
            scenario.error = messageOf(error);
          }

          const failedAssertions = scenario.assertions.filter(
            (assertion) => !assertion.passed,
          );
          scenarioFailures =
            scenario.seriousOrCritical + failedAssertions.length + (scenario.error ? 1 : 0);

          if (scenarioFailures > 0) {
            const screenshotName = scenario.name.replace(/[^a-z0-9_-]+/gi, "-");
            const screenshotPath = `${ARTIFACT_DIR}/${screenshotName}.png`;
            try {
              mkdirSync(ARTIFACT_DIR, { recursive: true });
              await page.screenshot({ path: screenshotPath, fullPage: true });
              scenario.screenshot = screenshotPath;
            } catch (error) {
              scenario.screenshotError = messageOf(error);
            }
          }
        } finally {
          await page.close();
        }
        return { scenario, scenarioFailures };
        };

        const routeResults = [];
        if (route.serialViewports || mode === "external") {
          for (const entry of matchingContexts) {
            routeResults.push(await runViewport(entry));
          }
        } else {
          routeResults.push(...(await Promise.all(matchingContexts.map(runViewport))));
        }

        resultsByRoute[routeIndex] = routeResults;
      }
    } finally {
      for (const { context } of workerContexts) {
        await context.close();
      }
    }
  });

  await Promise.all(workers);

  for (const routeResults of resultsByRoute) {
    if (!routeResults) continue;
    for (const { scenario, scenarioFailures } of routeResults) {
      failureCount += scenarioFailures;
      report.scenarios.push(scenario);
      printScenario(scenario);
    }
  }
} catch (error) {
  failureCount += 1;
  report.fatalError = messageOf(error);
  console.error(`Audit setup failed: ${report.fatalError}`);
} finally {
  if (browser) await browser.close();
  if (localServer) await stopServer(localServer);

  report.failureCount = failureCount;
  writeFileSync(REPORT_PATH, JSON.stringify(report, null, 2));
  console.log(`\nFull report: ./${REPORT_PATH}`);
}

if (failureCount > 0) {
  console.error(`Audit failed with ${failureCount} regression(s).`);
  process.exit(1);
}

console.log(
  `Audit passed: ${report.scenarios.length} route/viewport scenarios are clean.`,
);

function buildMockApp(nextBin) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [nextBin, "build"], {
      cwd: process.cwd(),
      env: {
        ...process.env,
        JFK_DATA_SOURCE: "mock",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: "inherit",
    });
    child.on("error", reject);
    child.on("exit", (code, signal) => {
      if (code === 0) {
        resolve();
        return;
      }
      reject(new Error(`next build failed (${signal ?? `exit ${code}`}).`));
    });
  });
}

function startMockServer(nextBin) {
  const child = spawn(
    process.execPath,
    [nextBin, "start", "-H", "127.0.0.1", "-p", String(LOCAL_PORT)],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_ENV: "production",
        PORT: String(LOCAL_PORT),
        JFK_DATA_SOURCE: "mock",
        NEXT_TELEMETRY_DISABLED: "1",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );

  child.stdout.on("data", (chunk) => process.stdout.write(chunk));
  child.stderr.on("data", (chunk) => process.stderr.write(chunk));
  return child;
}

async function waitForServer(url, child) {
  const deadline = Date.now() + 60_000;

  while (Date.now() < deadline) {
    if (child.exitCode != null) {
      throw new Error(`Mock server exited with code ${child.exitCode}.`);
    }

    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      // The server is still starting.
    }

    await delay(500);
  }

  throw new Error(`Timed out waiting for the mock server at ${url}.`);
}

async function stopServer(child) {
  if (child.exitCode != null) return;

  child.kill();
  await Promise.race([once(child, "exit"), delay(5_000)]);

  if (child.exitCode == null) {
    child.kill("SIGKILL");
    await Promise.race([once(child, "exit"), delay(2_000)]);
  }
}

async function responsiveAssertions(page) {
  const layout = await page.evaluate(() => {
    const visible = (element) => {
      const style = window.getComputedStyle(element);
      const rect = element.getBoundingClientRect();
      return (
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        rect.width > 0 &&
        rect.height > 0
      );
    };
    const rectOf = (element) => {
      const rect = element.getBoundingClientRect();
      return {
        label:
          element.getAttribute("aria-label") ||
          element.textContent?.trim().replace(/\s+/g, " ").slice(0, 80) ||
          element.tagName.toLowerCase(),
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
      };
    };
    const overlaps = (a, b) =>
      Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
      Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

    const viewportWidth = document.documentElement.clientWidth;
    const chromeRects = Array.from(
      document.querySelectorAll("header:not(main header) a, header:not(main header) button"),
    )
      .filter(visible)
      .map(rectOf);
    const outOfBounds = chromeRects.filter(
      (rect) => rect.left < -1 || rect.right > viewportWidth + 1,
    );
    const collisions = [];

    for (let index = 0; index < chromeRects.length; index += 1) {
      for (let other = index + 1; other < chromeRects.length; other += 1) {
        if (overlaps(chromeRects[index], chromeRects[other])) {
          collisions.push([
            chromeRects[index].label,
            chromeRects[other].label,
          ]);
        }
      }
    }

    const mastheadLabel = document.querySelector(".masthead-collection-label");
    const mastheadStatus = mastheadLabel?.nextElementSibling;
    const mastheadRects =
      mastheadLabel &&
      mastheadStatus &&
      visible(mastheadLabel) &&
      visible(mastheadStatus)
        ? [rectOf(mastheadLabel), rectOf(mastheadStatus)]
        : [];
    const mastheadCollision =
      mastheadRects.length === 2 && overlaps(mastheadRects[0], mastheadRects[1]);

    return {
      viewportWidth,
      scrollWidth: document.documentElement.scrollWidth,
      outOfBounds,
      collisions,
      mastheadRects,
      mastheadCollision,
    };
  });

  return [
    {
      name: "no-horizontal-overflow",
      passed: layout.scrollWidth <= layout.viewportWidth + 1,
      details: {
        viewportWidth: layout.viewportWidth,
        scrollWidth: layout.scrollWidth,
      },
    },
    {
      name: "site-chrome-within-viewport",
      passed: layout.outOfBounds.length === 0,
      details: { outOfBounds: layout.outOfBounds },
    },
    {
      name: "site-chrome-controls-do-not-collide",
      passed: layout.collisions.length === 0,
      details: { collisions: layout.collisions },
    },
    {
      name: "masthead-label-and-status-do-not-collide",
      passed:
        layout.mastheadRects.length === 2 &&
        !layout.mastheadCollision &&
        layout.mastheadRects.every(
          (rect) => rect.left >= -1 && rect.right <= layout.viewportWidth + 1,
        ),
      details: {
        viewportWidth: layout.viewportWidth,
        rects: layout.mastheadRects,
        collision: layout.mastheadCollision,
      },
    },
  ];
}

async function resizeSweepAssertion(page, routeName, widths, originalViewport) {
  const failures = [];
  const sweepWidths =
    routeName === "trajectory"
      ? Array.from(new Set([...widths, 680])).sort((a, b) => a - b)
      : widths;
  const openCrossfireBundle =
    routeName === "trajectory" && mode === "local-mock";

  try {
    await page.evaluate(() => window.scrollTo(0, 0));
    if (openCrossfireBundle) {
      await page
        .getByRole("button", { name: "Files / Chicago Outfit" })
        .click({ timeout: 5000 });
      await page
        .getByRole("table", {
          name: "Geometry comparison for active hypothesized positions",
        })
        .waitFor({ state: "visible", timeout: 5000 });
    }
    for (const width of sweepWidths) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
      );

      const baseChecks = await responsiveAssertions(page);
      const baseFailed = baseChecks.filter((check) => !check.passed);
      if (baseFailed.length > 0) {
        failures.push({ width, phase: "layout", failedChecks: baseFailed });
      }

      if (openCrossfireBundle && width <= 680) {
        const tableCheck = await page.evaluate(() => {
          const table = document.querySelector("table");
          const th = table?.querySelector("tbody th");
          const wrapper = table?.parentElement;
          if (!table || !th || !wrapper) {
            return { ok: false, reason: "missing-table" };
          }
          const thPos = getComputedStyle(th).position;
          const tabIndex = wrapper.getAttribute("tabindex");
          return {
            ok: thPos !== "sticky" && tabIndex === null,
            thPos,
            tabIndex,
          };
        });
        if (!tableCheck.ok) {
          failures.push({
            width,
            phase: "crossfire-table",
            failedChecks: [
              {
                name: "crossfire-mobile-card-header-unpinned",
                passed: false,
                details: tableCheck,
              },
            ],
          });
        }
      }

      if (routeName === "home") {
        const inlineNav = width >= 900;
        const trigger = page
          .locator(
            inlineNav
              ? 'header button:has-text("Explore")'
              : 'header button[aria-label="Open menu"]',
          )
          .first();
        const menuSelector = inlineNav ? "#explore-nav-menu" : "#primary-mobile-nav";
        const menu = page.locator(menuSelector);
        await trigger.click({ timeout: 5000 });
        await menu.waitFor({ state: "visible", timeout: 5000 });
        await page.evaluate(
          () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
        );

        const menuChecks = await responsiveAssertions(page);
        const menuBox = await menu.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          return {
            left: rect.left,
            right: rect.right,
            bottom: rect.bottom,
            viewportWidth: document.documentElement.clientWidth,
            viewportHeight: window.innerHeight,
          };
        });
        const menuInBounds =
          menuBox.left >= -1 &&
          menuBox.right <= menuBox.viewportWidth + 1 &&
          menuBox.bottom <= menuBox.viewportHeight + 1;
        const menuFailed = menuChecks.filter((check) => !check.passed);
        if (!menuInBounds) {
          menuFailed.push({
            name: "open-menu-within-viewport",
            passed: false,
            details: menuBox,
          });
        }
        if (menuFailed.length > 0) {
          failures.push({ width, phase: inlineNav ? "explore-menu" : "mobile-menu", failedChecks: menuFailed });
        }

        await page.keyboard.press("Escape");
        await menu.waitFor({ state: "hidden", timeout: 5000 });
      }
    }
    if (openCrossfireBundle) {
      await page
        .getByRole("button", { name: "Clear overlay" })
        .click({ timeout: 5000 });
    }
  } finally {
    await page.setViewportSize({
      width: originalViewport.width,
      height: originalViewport.height,
    });
  }

  return {
    name: "multi-width-resize-sweep",
    passed: failures.length === 0,
    details: { widths: sweepWidths, failures },
  };
}

async function passageAssertion(page) {
  const options = { timeout: 6000 };
  const chunk = page.locator("article#chunk-1");
  const find = chunk.getByRole("searchbox", { name: "Find in this chunk" });
  const paragraph = chunk.locator(":scope > p");
  const original = await paragraph.textContent(options);
  await find.fill("o", options);
  await chunk.getByRole("button", { name: "Next match" }).click(options);
  const moved = await paragraph.locator("mark").nth(1).getAttribute("aria-current") === "true";
  await find.fill("oswald", options);
  const hit = paragraph.locator("mark").first();
  await hit.waitFor(options);
  const preserved = original === await paragraph.textContent();
  await hit.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
  });
  await chunk.locator("blockquote").filter({ hasText: /^Oswald$/ }).waitFor(options);
  await chunk.getByRole("button", { name: /^Save to research tray:/ }).click(options);
  await page.getByRole("button", { name: /^Research tray, 1 saved item$/ }).click(options);
  const dialog = page.getByRole("dialog", { name: "Research tray" });
  const [file] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }),
    dialog.getByRole("button", { name: /Download JSON/ }).click(options),
  ]);
  const packet = JSON.parse(readFileSync(await file.path(), "utf8"));
  const path = "/document/wc-report-1964?chunk=1#chunk-1";
  const exported = packet.sources.length === 1 && packet.sources[0].context === "Transcript excerpt “Oswald”" &&
    packet.sources[0].url === "https://researchjfk.ai" + path;
  await dialog.getByRole("button", { name: /^Remove saved item:/ }).click(options);
  await dialog.getByText("No saved items yet").waitFor(options);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", ...options });
  await find.fill("", options);
  await chunk.getByRole("button", { name: "Cite chunk 1" }).click(options);
  const formats = chunk.getByRole("region", { name: "Chunk citation formats" });
  for (const name of ["Chicago", "APA", "Bluebook"]) {
    await formats.getByRole("tab", { name }).click(options);
    const citation = await formats.textContent();
    if (!citation.includes(path) || !citation.includes("NAID 193887")) throw new Error(name + " citation lost document ID or catalog ID");
  }
  const chicagoTab = formats.getByRole("tab", { name: "Chicago" });
  await chicagoTab.click(options);
  await chicagoTab.focus(options);
  await page.keyboard.press("ArrowRight");
  const arrowSwitched =
    (await formats.getByRole("tab", { name: "APA" }).getAttribute("aria-selected")) === "true" &&
    (await chunk.isVisible());
  await page.keyboard.press("Escape");
  return { name: "find-select-export-and-cite", passed: moved && preserved && exported && arrowSwitched,
    details: { moved, preserved, exported, arrowSwitched } };
}

async function profileAssertion(page) {
  const nav = page.getByRole("navigation", { name: /^On this (profile|topic)$/ });
  const anchors = await nav.locator('a[href^="#"]').evaluateAll(links =>
    links.length > 0 && links.every(link => document.getElementById(link.hash.slice(1))));
  const section = page.locator("#documents");
  const rows = section.locator("ol li");
  const count = await rows.count();
  const options = { timeout: 6000 };
  await section.getByRole("searchbox").fill("no-archive-record-xyz", options);
  await rows.first().waitFor({ state: "hidden", ...options });
  await section.getByRole("button", { name: "Reset" }).click(options);
  const href = await rows.first().locator("a").first().getAttribute("href", options);
  const reset = count > 0 && await rows.count() === count;
  await rows.first().getByRole("button", { name: /^Save to research tray:/ }).click(options);
  await page.getByRole("button", { name: /^Research tray, 1 saved item$/ }).click(options);
  const dialog = page.getByRole("dialog", { name: "Research tray" });
  await dialog.getByRole("button", { name: /^Document/i }).click(options);
  const [file] = await Promise.all([
    page.waitForEvent("download", { timeout: 10000 }),
    dialog.getByRole("button", { name: /Download JSON/ }).click(options),
  ]);
  const packet = JSON.parse(readFileSync(await file.path(), "utf8"));
  const exported = packet.sources.length === 1 && packet.sources[0].citation === 1 &&
    packet.sources[0].url === new URL(href, "https://researchjfk.ai").href;
  await dialog.getByRole("button", { name: /^Remove saved item:/ }).click(options);
  await dialog.getByText("No saved items yet").waitFor(options);
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", ...options });
  // Both IDs in the download must lead back to the record, even when they differ.
  const search = section.getByRole("searchbox");
  for (const identifier of [packet.sources[0].sourceId, packet.sources[0].context]) {
    if (!identifier) throw new Error("Missing exported record identifier");
    await search.fill(identifier, options);
    await section.getByRole("button", { name: "Reset" }).waitFor(options);
    await rows.locator('a[href="' + href + '"]').waitFor({ state: "visible", ...options });
    await section.getByRole("button", { name: "Reset" }).click(options);
  }
  return { name: "profile-filter-save-export", passed: anchors && reset && exported,
    details: { anchors, reset, exported } };
}

async function resultNavigation(page) {
  const rows = page.locator('[data-search-result="true"]');
  const row = rows.nth(1);
  const id = await row.getAttribute("id");
  await row.locator("summary").first().click({ timeout: 5000 });
  const expanded = await row.getByRole("group", { name: "Why this result matched" }).isVisible();
  const save = row.getByRole("button", { name: /^Save to research tray:/ });
  await save.click({ timeout: 5000 });
  await row.getByRole("button", { name: /^Remove from research tray:/ }).click({ timeout: 5000 });
  await row.locator("h2 a").first().click({ timeout: 5000 });
  const back = page.getByRole("link", { name: "Back to results", exact: true }).first();
  await back.click({ timeout: 15000 });
  await row.waitFor({ state: "visible", timeout: 15000 });
  await page.waitForFunction(anchor => document.activeElement?.id === anchor, id, { timeout: 6000 });
  const url = new URL(page.url());
  await page.keyboard.press("j");
  const advanced = await rows.nth(2).evaluate(el => document.activeElement === el);
  await page.keyboard.press("k");
  const returned = await row.evaluate(el => document.activeElement === el);
  return {
    name: "save-and-return-to-search-result",
    passed: advanced && returned && expanded && url.searchParams.get("q") === "Oswald" && url.hash === "#" + id,
    details: { expanded, advanced, returned, id, hash: url.hash },
  };
}

async function chronologyAssertion(page, viewport) {
  const rows = page.getByRole("list", { name: "Matching events" }).locator("li");
  const total = await rows.count();
  await page.getByRole("button", { name: "Nov 22–25, 1963" }).click({ timeout: 5000 });
  const dates = await rows.locator("time").allTextContents();
  const filtered = dates.length > 0 && dates.length < total &&
    dates.every(date => date >= "1963-11-22" && date <= "1963-11-25");
  let exported = null;
  if (viewport.name === "desktop") {
    const [file] = await Promise.all([
      page.waitForEvent("download", { timeout: 10000 }),
      page.getByRole("button", { name: "Download JSON" }).click({ timeout: 5000 }),
    ]);
    const packet = JSON.parse(readFileSync(await file.path(), "utf8"));
    exported = packet.events.length === dates.length &&
      packet.events.every((event, i) => event.date === dates[i] &&
        event.eventUrl.endsWith("/timeline/event/" + encodeURIComponent(event.id)));
  }
  const checks = rows.getByRole("checkbox");
  await checks.first().check({ timeout: 5000 });
  await checks.last().check({ timeout: 5000 });
  const comparison = page.locator("#compare-events");
  const link = comparison.getByRole("link", { name: "Open selection in a new tab" });
  const firstHref = new URL(await link.getAttribute("href"), page.url());
  const before = page.url();
  await comparison.getByRole("button", { name: "Show relationship graph" }).click({ timeout: 5000 });
  const chart = comparison.locator(".case-link-chart");
  await chart.waitFor({ state: "visible", timeout: 15000 });
  await comparison.getByLabel("Graph entity for event 2").selectOption("oswald", { timeout: 5000 });
  const secondHref = new URL(await link.getAttribute("href"), page.url());
  const synced = firstHref.searchParams.get("from") === "oswald" &&
    firstHref.searchParams.get("to") === "ruby" &&
    firstHref.searchParams.get("yearFrom") === "1963" &&
    firstHref.searchParams.get("yearTo") === "1963" &&
    secondHref.searchParams.get("node") === "oswald" && !secondHref.searchParams.has("from") &&
    await chart.isVisible() && page.url() === before;
  const layout = await responsiveAssertions(page);
  await comparison.getByRole("button", { name: "Remove event 1" }).click({ timeout: 5000 });
  const removed = (await chart.count()) === 0;
  await page.getByRole("button", { name: "Clear filters" }).click({ timeout: 5000 });
  return {
    name: "custom-timeline-filter-export-reset",
    passed: filtered && exported !== false && synced && removed && layout.every(a => a.passed) && (await rows.count()) === total,
    details: { total, matches: dates.length, exported, synced, removed, layout },
  };
}

async function queriedResultVisibilityAssertion(page, viewport) {
  const firstResult = page.locator('[data-search-result="true"]').first();

  try {
    await firstResult.waitFor({ state: "visible", timeout: 15_000 });
    const box = await firstResult.boundingBox();
    return {
      name: "queried-search-first-result-in-initial-viewport",
      passed: Boolean(box && box.y < viewport.height && box.y + box.height > 0),
      details: {
        firstResultTop: box?.y ?? null,
        firstResultBottom: box ? box.y + box.height : null,
        viewportHeight: viewport.height,
      },
    };
  } catch (error) {
    return {
      name: "queried-search-first-result-in-initial-viewport",
      passed: false,
      details: { error: messageOf(error), viewportHeight: viewport.height },
    };
  }
}

async function navigationAssertion(page, viewport) {
  const mobile = viewport.name === "mobile";
  const trigger = page.locator(mobile
    ? 'header button[aria-label="Open menu"]'
    : 'header button:has-text("Explore")').first();
  const menu = page.locator(mobile ? "#primary-mobile-nav" : "#explore-nav-menu");
  await trigger.click({ timeout: 5000 });
  await menu.waitFor({ state: "visible", timeout: 5000 });
  const compare = menu.locator('a[href="/timeline?view=custom"]');
  await compare.focus({ timeout: 5000 });
  const layout = await responsiveAssertions(page);
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden", timeout: 5000 });
  const restored = await trigger.evaluate(el => document.activeElement === el);
  await trigger.click({ timeout: 5000 });
  await menu.waitFor({ state: "visible", timeout: 5000 });
  await compare.focus({ timeout: 5000 });
  await page.keyboard.press("/");
  await page.keyboard.press("Escape");
  await menu.waitFor({ state: "hidden", timeout: 5000 });
  const searchKeptFocus = await page.locator("[data-search-input]").first()
    .evaluate(el => document.activeElement === el);
  const tools = page.getByRole("navigation", { name: "Research tools", exact: true });
  const hrefs = await tools.locator("a").evaluateAll(links => links.map(link => link.getAttribute("href")));
  const destinations = ["/search?advanced=1", "/timeline?view=custom", "/graph"];
  return {
    name: "research-navigation",
    passed: restored && searchKeptFocus && layout.every(check => check.passed) && destinations.every(href => hrefs.includes(href)),
    details: { restored, searchKeptFocus, hrefs, layout },
  };
}

async function trayFocusAssertions(page) {
  const trigger = page.getByRole("button", { name: /^Research tray,/ });
  const close = page.getByRole("button", { name: "Close research tray" });
  const dialog = page.getByRole("dialog", { name: "Research tray" });
  const assertions = [];

  await trigger.focus();
  await trigger.press("Enter");
  await dialog.waitFor({ state: "visible", timeout: 5_000 });

  assertions.push({
    name: "tray-focus-moves-to-close-control",
    passed: await close.evaluate((element) => document.activeElement === element),
  });

  await page.keyboard.press("Shift+Tab");
  const wrappedToLast = await dialog.evaluate((element) => {
    const focusable = element.querySelectorAll(
      'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])',
    );
    return (
      focusable.length > 0 &&
      document.activeElement === focusable[focusable.length - 1]
    );
  });
  assertions.push({
    name: "tray-shift-tab-wraps-to-last-control",
    passed: wrappedToLast,
  });

  await page.keyboard.press("Tab");
  assertions.push({
    name: "tray-tab-wraps-to-first-control",
    passed: await close.evaluate((element) => document.activeElement === element),
  });

  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", timeout: 5_000 });
  assertions.push({
    name: "tray-escape-restores-trigger-focus",
    passed: await trigger.evaluate((element) => document.activeElement === element),
  });

  return assertions;
}

async function keyboardShortcutsToggleAssertion(page) {
  const options = { timeout: 5000 };
  const footerBtn = page.getByRole("button", { name: "Keyboard shortcuts" });
  await footerBtn.click(options);
  const dialog = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await dialog.waitFor({ state: "visible", ...options });
  const toggle = dialog.getByRole("switch", { name: "Single-key shortcuts" });
  const initiallyOn = (await toggle.getAttribute("aria-checked")) === "true";
  await toggle.click(options);
  const turnedOff = (await toggle.getAttribute("aria-checked")) === "false";
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", ...options });
  await footerBtn.focus(options);
  await page.keyboard.press("/");
  const searchNotFocused = !(await page
    .locator("[data-search-input]")
    .first()
    .evaluate((el) => document.activeElement === el));
  await footerBtn.click(options);
  await dialog.waitFor({ state: "visible", ...options });
  await dialog.getByRole("switch", { name: "Single-key shortcuts" }).click(options);
  const restoredOn =
    (await dialog
      .getByRole("switch", { name: "Single-key shortcuts" })
      .getAttribute("aria-checked")) === "true";
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden", ...options });
  return {
    name: "keyboard-shortcuts-toggle",
    passed: initiallyOn && turnedOff && searchNotFocused && restoredOn,
    details: { initiallyOn, turnedOff, searchNotFocused, restoredOn },
  };
}

async function glossaryFilterAssertion(page) {
  const options = { timeout: 5000 };
  const input = page.getByRole("searchbox", {
    name: "Filter cryptonyms and archival terms",
  });
  await input.fill("AMLASH", options);
  const found = await page.locator("article#AMLASH").isVisible();
  const clearBtn = page.getByRole("button", { name: "Clear glossary filter" });
  await clearBtn.click(options);
  const cleared = (await input.inputValue()) === "";
  const refocused = await input.evaluate((el) => document.activeElement === el);
  return {
    name: "glossary-filter-and-clear",
    passed: found && cleared && refocused,
    details: { found, cleared, refocused },
  };
}

async function cryptonymPopoverAssertion(page, viewport) {
  const options = { timeout: 5000 };
  const trigger = page.locator("button.cryptonym-trigger").first();
  await trigger.focus(options);
  const popover = page.locator(".cryptonym-popover").first();
  await popover.waitFor({ state: "visible", ...options });
  const role = await popover.getAttribute("role");
  const box = await popover.boundingBox();
  const inBounds = Boolean(
    box && box.x >= -1 && box.x + box.width <= viewport.width + 1,
  );
  // Dismiss via Escape while focus is on an interactive link inside the popover.
  const glossaryLink = popover.getByRole("link", { name: /View in glossary/i });
  await glossaryLink.focus(options);
  await page.keyboard.press("Escape");
  await popover.waitFor({ state: "hidden", ...options });
  const focusReturnedEscape = await trigger.evaluate(
    (el) => document.activeElement === el,
  );
  // Reopen via Enter (fires onClick directly without mouseenter 400ms race) and dismiss via × close button.
  await trigger.press("Enter", options);
  await popover.waitFor({ state: "visible", ...options });
  await popover.locator("button.cryptonym-popover-close").click(options);
  await popover.waitFor({ state: "hidden", ...options });
  const focusReturnedClose = await trigger.evaluate(
    (el) => document.activeElement === el,
  );
  return {
    name: "cryptonym-popover-region-escape",
    passed:
      role === "region" &&
      inBounds &&
      focusReturnedEscape &&
      focusReturnedClose,
    details: {
      role,
      box,
      viewportWidth: viewport.width,
      inBounds,
      focusReturnedEscape,
      focusReturnedClose,
    },
  };
}

async function topicTabsAssertion(page) {
  const options = { timeout: 5000 };
  const tablist = page.getByRole("tablist", { name: "Content depth" });
  const summaryTab = tablist.getByRole("tab", { name: "Short summary" });
  const articleTab = tablist.getByRole("tab", { name: "Long-form analysis" });
  const allAriaControlsValidBefore = await tablist
    .getByRole("tab")
    .evaluateAll((tabs) =>
      tabs.every((t) => {
        const id = t.getAttribute("aria-controls");
        return Boolean(id && document.getElementById(id));
      }),
    );
  await summaryTab.focus(options);
  await page.keyboard.press("ArrowRight");
  const selected = (await articleTab.getAttribute("aria-selected")) === "true";
  const panelId = await articleTab.getAttribute("aria-controls");
  const panelVisible = panelId
    ? await page.locator(`#${panelId}`).isVisible()
    : false;
  const allAriaControlsValidAfter = await tablist
    .getByRole("tab")
    .evaluateAll((tabs) =>
      tabs.every((t) => {
        const id = t.getAttribute("aria-controls");
        return Boolean(id && document.getElementById(id));
      }),
    );
  return {
    name: "topic-split-pill-tabs",
    passed:
      selected &&
      panelVisible &&
      allAriaControlsValidBefore &&
      allAriaControlsValidAfter,
    details: {
      selected,
      panelId,
      panelVisible,
      allAriaControlsValidBefore,
      allAriaControlsValidAfter,
    },
  };
}

async function trajectoryCrossfireAssertion(page, viewport) {
  const options = { timeout: 10000 };
  const heading = page.getByRole("heading", {
    name: "Hypothesized shooter positions & crossfire",
  });
  await heading.waitFor({ state: "visible", ...options });

  const filesBundle = page.getByRole("button", {
    name: "Files / Chicago Outfit",
  });
  await filesBundle.click(options);
  const bundlePressed =
    (await filesBundle.getAttribute("aria-pressed")) === "true";

  const table = page.getByRole("table", {
    name: "Geometry comparison for active hypothesized positions",
  });
  await table.waitFor({ state: "visible", ...options });

  const checkPlanLabelsInBounds = async () =>
    page.evaluate(() => {
      const svg = document.querySelector(
        'section[aria-label="Linked 2D trajectory plan view"] svg',
      );
      if (!svg) return { ok: false, reason: "missing-svg", clipped: [] };
      const sb = svg.getBoundingClientRect();
      const clipped = [];
      for (const el of svg.querySelectorAll("g > text")) {
        const text = (el.textContent || "").trim();
        if (!text || /^Z\d+$/.test(text)) continue;
        const tb = el.getBoundingClientRect();
        if (
          tb.left < sb.left - 1.5 ||
          tb.right > sb.right + 1.5 ||
          tb.top < sb.top - 1.5 ||
          tb.bottom > sb.bottom + 1.5
        ) {
          clipped.push({
            text,
            left: Math.round(tb.left - sb.left),
            right: Math.round(tb.right - sb.left),
            svgWidth: Math.round(sb.width),
          });
        }
      }
      return { ok: clipped.length === 0, clipped };
    });

  const bundleLabelsInBounds = await checkPlanLabelsInBounds();

  const twoRows = (await table.locator("tbody tr").count()) === 2;
  const bundleLabels = await table.locator("tbody th").allTextContents();
  const hasFilesAndDalTex =
    bundleLabels.some((t) => t.includes("Knoll Fence (Files)")) &&
    bundleLabels.some((t) => t.includes("Dal-Tex 2F"));

  await page
    .getByRole("checkbox", {
      name: /South Knoll \/ Parking Lot \(Fiester \/ Plumlee\)/,
    })
    .check(options);
  const threeRows = (await table.locator("tbody tr").count()) === 3;
  const threeLabelsInBounds = await checkPlanLabelsInBounds();

  // Light axe scan while bundle + 3-row table are open.
  const openLightAxe = await new AxeBuilder({ page })
    .withTags([
      "wcag2a",
      "wcag2aa",
      "wcag21aa",
      "wcag22aa",
      "best-practice",
    ])
    .analyze();
  const openLightViolations = openLightAxe.violations.filter(
    (v) =>
      v.impact === "serious" ||
      v.impact === "critical" ||
      BLOCKING_MODERATE_RULES.has(v.id),
  );

  // Dark color-contrast scan on desktop while 3-row table is open.
  let openDarkViolations = [];
  if (viewport.name === "desktop") {
    await page.evaluate(async () => {
      const style = document.createElement("style");
      style.id = "__axe_no_transition__";
      style.textContent =
        "*, *::before, *::after { transition: none !important; animation: none !important; }";
      document.head.appendChild(style);
      document.documentElement.setAttribute("data-theme", "dark");
      void document.documentElement.offsetHeight;
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
    });
    const darkAxe = await new AxeBuilder({ page })
      .withRules(["color-contrast"])
      .analyze();
    openDarkViolations = darkAxe.violations.filter(
      (v) => v.impact === "serious" || v.impact === "critical",
    );
    await page.evaluate(async () => {
      document.documentElement.setAttribute("data-theme", "light");
      void document.documentElement.offsetHeight;
      await new Promise((r) =>
        requestAnimationFrame(() => requestAnimationFrame(r)),
      );
      document.getElementById("__axe_no_transition__")?.remove();
    });
  }

  // Verify keyboard :focus-visible outline is rendered (not IACVT-reset to none).
  await filesBundle.focus();
  await page.keyboard.press("Tab");
  const focusOutline = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el) return { ok: false, outlineStyle: "none", outlineWidth: "0px" };
    const cs = getComputedStyle(el);
    return {
      ok: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2,
      tag: el.tagName,
      text: (el.textContent || "").trim().slice(0, 40),
      outlineStyle: cs.outlineStyle,
      outlineWidth: cs.outlineWidth,
      outlineColor: cs.outlineColor,
    };
  });

  const dalTexCard = page
    .locator("article")
    .filter({ hasText: "Dal-Tex Building, 2nd Floor (Nicoletti / Dal-Tex)" })
    .first();
  await dalTexCard.getByRole("button", { name: /Camera POV/ }).click(options);
  const url = new URL(page.url());
  const viewParamOk = url.searchParams.get("view") === "daltex2nd";
  const selectVal = await page
    .getByLabel("Reconstruction viewpoint")
    .inputValue();
  const selectUpdated = selectVal === "daltex2nd";

  // Verify "Load in primary ray" updates status banner without claiming SE bay.
  await dalTexCard
    .getByRole("button", { name: /Load in primary ray/ })
    .click(options);
  const noticeText = (
    (await page
      .locator(
        'section[aria-label="Dealey Plaza 3D trajectory scene"] > p[role="status"]',
      )
      .first()
      .textContent()) ?? ""
  ).trim();
  const primaryRayNoticeOk =
    noticeText.includes("Dal-Tex Building, 2nd Floor") &&
    !noticeText.toLowerCase().includes("southeast bay");

  const layout = await responsiveAssertions(page);
  const layoutOk = layout.every((check) => check.passed);

  let reflow320Ok = true;
  let reflow320Details = null;
  if (viewport.name === "mobile") {
    try {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      reflow320Details = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        clientWidth: document.documentElement.clientWidth,
      }));
      reflow320Ok =
        reflow320Details.scrollWidth <= reflow320Details.clientWidth + 1;
    } finally {
      await page.setViewportSize({
        width: viewport.width,
        height: viewport.height,
      });
    }
  }

  await page.getByRole("button", { name: "Clear overlay" }).click(options);
  await table.waitFor({ state: "hidden", ...options });

  return {
    name: "trajectory-crossfire-overlay",
    passed:
      bundlePressed &&
      twoRows &&
      hasFilesAndDalTex &&
      threeRows &&
      bundleLabelsInBounds.ok &&
      threeLabelsInBounds.ok &&
      openLightViolations.length === 0 &&
      openDarkViolations.length === 0 &&
      focusOutline.ok &&
      viewParamOk &&
      selectUpdated &&
      primaryRayNoticeOk &&
      layoutOk &&
      reflow320Ok,
    details: {
      viewport: viewport.name,
      bundlePressed,
      twoRows,
      hasFilesAndDalTex,
      threeRows,
      bundleLabelsInBounds,
      threeLabelsInBounds,
      openLightViolations: openLightViolations.map((v) => v.id),
      openDarkViolations: openDarkViolations.map((v) => v.id),
      focusOutline,
      viewParamOk,
      selectVal,
      primaryRayNoticeOk,
      noticeText: noticeText.slice(0, 120),
      reflow320Details,
      layout,
    },
  };
}

async function mentionSearchTabHoverAssertion(page) {
  const activeTab = page
    .locator('nav[aria-label="Search mode"] a[aria-current="page"]')
    .first();
  await activeTab.waitFor({ state: "visible", timeout: 5000 });
  await page.evaluate(() => {
    const style = document.createElement("style");
    style.id = "__axe_hover_no_transition__";
    style.textContent =
      "*, *::before, *::after { transition: none !important; animation: none !important; }";
    document.head.appendChild(style);
  });
  let colors;
  try {
    await activeTab.hover({ timeout: 5000 });
    await page.evaluate(
      () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
    );
    colors = await activeTab.evaluate((el) => {
      const parseRgb = (str) => {
        const m = str.match(/rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
        if (!m) return null;
        return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
      };
      const luminance = ({ r, g, b }) => {
        const chan = [r, g, b].map((v) => {
          const s = v / 255;
          return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
      };
      const cs = getComputedStyle(el);
      const fg = parseRgb(cs.color);
      const bg = parseRgb(cs.backgroundColor);
      let ratio = null;
      if (fg && bg && fg.a > 0 && bg.a > 0) {
        const l1 = luminance(fg);
        const l2 = luminance(bg);
        ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      return { color: cs.color, backgroundColor: cs.backgroundColor, ratio };
    });
  } finally {
    await page.evaluate(() => {
      document.getElementById("__axe_hover_no_transition__")?.remove();
    });
  }
  const passed = typeof colors.ratio === "number" && colors.ratio >= 4.5;
  return {
    name: "mention-search-active-tab-hover-contrast",
    passed,
    details: colors,
  };
}

async function tensionsPageAssertion(page) {
  const listCards = page.locator('[data-tensions-list="true"] > article');
  await listCards.first().waitFor({ state: "visible", timeout: 10000 });
  const count = await listCards.count();
  const filtersVisible = await page
    .locator('section[aria-label="Tension filters"]')
    .isVisible();
  const typeNavVisible = await page
    .locator('nav[aria-label="Filter by tension type"]')
    .isVisible();
  const headingText =
    (await page.locator('section[aria-label="Mapped tensions"] h2').first().textContent()) ??
    "";
  const totalMatch = headingText.match(/of\s+([\d,]+)\s+threads/i);
  const hasTotalHeading = Boolean(totalMatch);
  const totalThreads = totalMatch ? Number(totalMatch[1].replace(/,/g, "")) : null;
  const requiresPagination = totalThreads !== null && totalThreads > 24;
  const paginationVisible = await page
    .locator('nav[aria-label="Pagination"]')
    .isVisible();
  const passed =
    hasTotalHeading &&
    count >= 1 &&
    count <= 24 &&
    filtersVisible &&
    typeNavVisible &&
    (!requiresPagination || paginationVisible);
  return {
    name: "tensions-filter-and-pagination",
    passed,
    details: {
      hasTotalHeading,
      count,
      totalThreads,
      requiresPagination,
      paginationVisible,
      filtersVisible,
      typeNavVisible,
    },
  };
}

async function graphLayoutAssertion(page) {
  const nodes = page.locator(".case-link-node");
  await nodes.first().waitFor({ state: "visible", timeout: 10000 });
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))),
  );
  const fitAllVisible = await page
    .locator('.case-link-zoom-controls button:has-text("Fit all")')
    .isVisible();
  const overlapResult = await page.evaluate(() => {
    const visible = Array.from(document.querySelectorAll(".case-link-node")).filter(
      (el) => {
        const cs = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
      },
    );
    const rects = visible.map((el) => {
      const r = el.getBoundingClientRect();
      return {
        label: (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40),
        left: r.left,
        right: r.right,
        top: r.top,
        bottom: r.bottom,
      };
    });
    const overlaps = [];
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i];
        const b = rects[j];
        if (
          Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
          Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
        ) {
          overlaps.push([a.label, b.label]);
        }
      }
    }
    return { nodeCount: rects.length, overlaps };
  });
  return {
    name: "graph-fit-all-and-no-node-overlaps",
    passed:
      fitAllVisible &&
      overlapResult.nodeCount > 0 &&
      overlapResult.overlaps.length === 0,
    details: { fitAllVisible, ...overlapResult },
  };
}

async function dealeyPlazaZoomPlacementAssertion(page) {
  const zoomInStage = await page.locator(".dp-stage .dp-zoom").isVisible();
  let pinFocusStable = true;
  let centerDelta = null;

  if (mode === "local-mock") {
    const pin = page.locator('.dp-pin[tabindex="0"]').first();
    await pin.waitFor({ state: "visible", timeout: 10_000 });
    const relativeCenter = async () =>
      pin.evaluate((el) => {
        const svg = el.closest("svg");
        const pr = el.getBoundingClientRect();
        const sr = svg ? svg.getBoundingClientRect() : { left: 0, top: 0 };
        return {
          cx: pr.left - sr.left + pr.width / 2,
          cy: pr.top - sr.top + pr.height / 2,
        };
      });
    const before = await relativeCenter();
    try {
      await pin.focus();
      await page.evaluate(
        () =>
          new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          ),
      );
      const after = await relativeCenter();
      centerDelta = Math.hypot(after.cx - before.cx, after.cy - before.cy);
      pinFocusStable = centerDelta <= 20;
    } finally {
      await pin.evaluate((el) => {
        if (typeof el.blur === "function") el.blur();
      });
    }
  }

  return {
    name: "dealey-plaza-zoom-inside-stage",
    passed: zoomInStage && (mode !== "local-mock" || pinFocusStable),
    details: { zoomInStage, pinFocusStable, centerDelta },
  };
}

async function evidenceTableA11yAssertion(page) {
  const wrapper = page.locator(
    'div[role="region"][aria-label="Evidence comparison table"][tabindex="0"]',
  );
  const wrapperVisible = await wrapper.isVisible();
  const hasCaption = (await wrapper.locator("table caption").count()) > 0;
  const colHeaders = await wrapper.locator('th[scope="col"]').count();
  return {
    name: "evidence-table-region-and-semantics",
    passed: wrapperVisible && hasCaption && colHeaders > 0,
    details: { wrapperVisible, hasCaption, colHeaders },
  };
}

function printScenario(scenario) {
  const failedAssertions = scenario.assertions.filter(
    (assertion) => !assertion.passed,
  );
  const status =
    scenario.error || scenario.seriousOrCritical > 0 || failedAssertions.length > 0
      ? "FAIL"
      : "PASS";

  console.log(
    `${status.padEnd(4)} ${scenario.name.padEnd(24)} axe=${scenario.seriousOrCritical} assertions=${failedAssertions.length}`,
  );

  if (scenario.error) console.error(`     error: ${scenario.error}`);
  for (const violation of scenario.violations) {
    console.error(
      `     axe: ${violation.id} (${violation.impact}) - ${violation.help}`,
    );
  }
  for (const assertion of failedAssertions) {
    console.error(
      `     assertion: ${assertion.name} ${JSON.stringify(assertion.details ?? {})}`,
    );
  }
}

function messageOf(error) {
  return error instanceof Error ? error.message : String(error);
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

async function gotoScenario(page, url, scenarioName) {
  if (mode !== "external") {
    return page.goto(url, {
      waitUntil: "load",
      timeout: 45_000,
    });
  }

  for (let attempt = 0; attempt <= MAX_EXTERNAL_429_RETRIES; attempt += 1) {
    const response =
      attempt > 0 && page.url() === url
        ? await page.reload({ waitUntil: "load", timeout: 45_000 })
        : await page.goto(url, { waitUntil: "load", timeout: 45_000 });
    const status = response?.status() ?? 0;
    if (status !== 429 || attempt === MAX_EXTERNAL_429_RETRIES) {
      return response;
    }
    const waitMs = parseRetryAfterMs(response?.headers?.()["retry-after"], attempt);
    console.log(
      `[rate-limit] ${scenarioName}: HTTP 429; waiting ${Math.ceil(waitMs / 1000)}s before retry ${attempt + 1}/${MAX_EXTERNAL_429_RETRIES}`,
    );
    await delay(waitMs);
  }
  return null;
}
