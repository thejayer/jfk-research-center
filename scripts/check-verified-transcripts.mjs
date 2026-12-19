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



const scans = [
  [
    "124-10223-10219",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10223-10219.PDF",
    6,
    "Date: February 11, 1960. To: Director, Cent",
    "Susan Frank, nee Heiligman, wife of Richar",
    "Heiligman Jefferson",
    5
  ],
  [
    "179-10003-10016",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10016.PDF",
    9,
    "DEPARTMENT OF THE ARMY OFFICE OF THE SECRET",
    "Ignacio agrees with me on this. Your accep",
    "jointly individually attest",
    6
  ],
  [
    "179-10003-10046",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10046.PDF",
    10,
    "OPERATIONAL PLAN I. SITUATION: A. The purpo",
    "Exert all feasible diplomatic, economic, p",
    "submarines overflights defensive",
    7
  ],
  [
    "179-10006-10000",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10006-10000.PDF",
    13,
    "OPERATION MONGOOSE PRIORITY OPERATIONS SCHE",
    "ECONOMIC - continued TASK 23. Submit plan ",
    "counterfeit negotiable instruments",
    12
  ],
  [
    "179-10003-10047",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10047.PDF",
    20,
    "[Partial transcription. Heavy ink and handw",
    "Annex # 3 Specific Economic Actions Taken ",
    "shipment eggs sugar",
    19
  ],
  [
    "179-10003-10078",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10078.PDF",
    27,
    "8 August 1962 MEMORANDUM FOR THE SPECIAL GR",
    "d. We are continuing our efforts to reduce",
    "cartoon books deliveries",
    19
  ]
];
const origin = "https://researchjfk.ai";
const browser = await chromium.launch({channel:"chrome"});
const failures = [];
try {
  const reader = await browser.newPage();
  reader.setDefaultTimeout(20000);
  const nav = reader.getByRole("navigation", { name: "OCR pages" });
  const assertPage = (pos, sample) => reader.locator("article#chunk-" + pos + " > p").filter({hasText:sample}).first().waitFor();
  for (const [id,pdf,count,sample,lastSample,q,pos] of scans) {
    if(id !== scans[0][0]) await new Promise(resolve=>setTimeout(resolve,37000));
    const url = origin + "/document/" + id;
    try {
      const result = await reader.goto(url+"?chunk=1#chunk-1", {waitUntil:"load",timeout:45000});
      if(!result?.ok()) throw Error("HTTP " + result?.status());
      const body = await reader.locator("body").innerText();
      const source = reader.locator('aside[aria-label="Source links"]');
      if(!await source.locator('a[href="'+pdf+'"]').count()) throw Error("NARA scan link");
      if(/Release unassigned|2025 NARA scan/i.test(body) || !/release date has not been verified/i.test(body)) throw Error("Date caveat");
      if(!/Transcript checked/.test(await source.innerText())) throw Error("Transcript indicator");
      await assertPage(1,sample);
      await nav.getByRole("button", {name:"Previous",exact:true}).click();
      await assertPage(0,"IDENTIFICATION FORM");
      await nav.getByRole("button", {name:"Next",exact:true}).click();
      await assertPage(1,sample);
      const last = count-1;
      const end = await reader.goto(url+"?chunk="+last+"#chunk-"+last, {waitUntil:"load",timeout:45000});
      if(!end?.ok()) throw Error("Last page " + end?.status());
      await assertPage(last,lastSample);
      console.log("PASS reader", id, count, "pages, scan, date, navigation and last page");
    } catch(error) {
      failures.push(id);
      console.error("FAIL reader", id, error.message.slice(0,350));
    }
    try {
      const html = await page("/search?q="+encodeURIComponent(q)+"&mode=mention");
      const path = "/document/"+id+"?chunk="+pos+"#chunk-"+pos;
      if(!html.includes('href="'+path+'"')) throw Error("Expected " + path);
      console.log("PASS search",q,path);
    } catch(error) {
      failures.push(q);
      console.error("FAIL search",id,error.message.slice(0,350));
    }
  }
} finally {await browser.close()}
if(failures.length) throw Error("Failed checks: " + failures.join(", "));
