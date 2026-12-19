import { chromium } from "playwright-core";

// Anonymous read-only checks. Keep the paths fixed and use a fresh browser
// context for the reader, which accepts browser traffic only.
async function page(path) {
  const res = await fetch("https://researchjfk.ai" + path, {
    redirect: "error",
    signal: AbortSignal.timeout(30000),
    headers: { "User-Agent": "JFK-Research-Center/deploy-check" },
  });
  if (!res.ok) throw new Error(path + " returned " + res.status);
  return (await res.text())
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replaceAll("&amp;", "&");
}


const path = "/document/179-10003-10015?chunk=1#chunk-1";
const scan = "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10015.PDF";
const mentions = await page("/search?q=Dear%20Guillermo&mode=mention");
console.log('Mention link to page 2', mentions.includes('href="' + path + '"'));
const browser = await chromium.launch({channel:"chrome"});
try {
  const reader = await browser.newPage();
  reader.setDefaultTimeout(20000);
  const response = await reader.goto("https://researchjfk.ai" + path, {waitUntil:"load",timeout:45000});
  if (!response?.ok()) throw Error("Reader " + response?.status());
  const hit = reader.locator("article#chunk-1 > p").filter({hasText:/Dear Guillermo: Come up to Miami!/});
  await hit.waitFor();
  console.log("Checked memorandum, chunk 1");
  const body = await reader.locator("body").innerText();
  console.log("Date caveat", /release date (has not been verified|is unverified)/i.test(body));
  console.log("NARA PDF", await reader.locator('a[href="'+scan+'"]').count());
  const nav = reader.getByRole("navigation",{name:"OCR pages"});
  await nav.getByRole("button",{name:"Previous",exact:true}).click();
  await reader.locator("article#chunk-0 > p").filter({hasText:"IDENTIFICATION FORM"}).waitFor();
  await nav.getByRole("button",{name:"Next",exact:true}).click();
  await hit.waitFor();
  console.log("Checked both directions");
  if(!/release date (has not been verified|is unverified)/i.test(body)||/Release unassigned|2025 NARA scan/i.test(body)||!await reader.locator('a[href="'+scan+'"]').count()) throw Error("Source or release metadata mismatch");
  if(!mentions.includes('href="' + path + '"')) throw Error("Missing search link");
} finally { await browser.close() }
