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
    0
  ],
  [
    "179-10003-10016",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10016.PDF",
    0
  ],
  [
    "179-10003-10023",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10023.PDF",
    6
  ],
  [
    "179-10003-10046",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10046.PDF",
    0
  ],
  [
    "179-10003-10047",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10047.PDF",
    0
  ],
  [
    "179-10003-10074",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10074.PDF",
    3
  ],
  [
    "179-10003-10078",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10003-10078.PDF",
    0
  ],
  [
    "179-10006-10000",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/179-10006-10000.PDF",
    0
  ],
  [
    "203-10001-10000",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/203-10001-10000.pdf",
    8
  ],
  [
    "203-10001-10012",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/203-10001-10012.PDF",
    5
  ]
];
const origin = "https://researchjfk.ai";
const browser = await chromium.launch({channel:"chrome"});
const failures = [];
try {
  const reader = await browser.newPage();
  reader.setDefaultTimeout(14000);
  const nav = reader.getByRole("navigation", { name: "OCR pages" });
  for(const [id, pdf, count] of scans.filter(x=>x[2]<=3).sort((a,b) => b[2] - a[2])) {
    try {
      if (!count) await new Promise(resolve=>setTimeout(resolve,17000));
      const url = origin + "/document/" + id + (count ? "?chunk=1#chunk-1" : "");
      const result = await reader.goto(url, {waitUntil:"load",timeout:45000});
      if(!result?.ok()) throw Error("HTTP " + result?.status());
      const body = await reader.locator("body").innerText();
      const source = reader.locator('aside[aria-label="Source links"]');
      if(!await source.locator('a[href="'+pdf+'"]').count()) throw Error("NARA scan link");
      if(/Release unassigned|2025 NARA scan/i.test(body) || !/release date has not been verified/i.test(body)) throw Error("Date caveat");
      if(!count){
        if(!/No checked transcript/.test(await source.innerText()) || await reader.locator('article[id^="chunk-"]').count()) throw Error("Scan-only indicator");
      } else {
        const hit = reader.locator("article#chunk-1 > p").first();
        await hit.waitFor();
        if(!/Transcript checked/.test(await source.innerText())) throw Error("Transcript indicator");
        await nav.getByRole("button", {name:"Previous",exact:true}).click();
        await reader.locator("article#chunk-0 > p").filter({hasText:"IDENTIFICATION FORM"}).first().waitFor();
        await nav.getByRole("button", {name:"Next",exact:true}).click();
        await hit.waitFor();
        const last = count-1;
        const end = await reader.goto(origin + "/document/" + id + "?chunk="+last+"#chunk-"+last, {waitUntil:"load",timeout:45000});
        if(!end?.ok()) throw Error("Last page " + end?.status());
        await reader.locator("article#chunk-"+last+" > p").first().waitFor();
      }
      console.log("PASS", id, count, "pages of transcript");
      if(count) await new Promise(resolve=>setTimeout(resolve,51000));
    } catch(error) {
      failures.push(id);
      console.error("FAIL", id, error.message.slice(0,300));
    }
  }
  for(const [q,path] of [
    ["Col Seamans","/document/179-10003-10074?chunk=2#chunk-2"],
    ["reprisals politically feasible","/document/179-10003-10074?chunk=2#chunk-2"]
  ]){
    const html = await page("/search?q="+encodeURIComponent(q)+"&mode=mention");
    console.log("Record link",html.match(/href="\/document\/179-10003-10074[^"]*"/)?.[0]);
    if(!html.includes('href="'+path+'"')) failures.push(path);
    else console.log("PASS search",path);
  }
} finally {await browser.close()}
if(failures.length) throw Error("Failed checks: " + failures.join(", "));
