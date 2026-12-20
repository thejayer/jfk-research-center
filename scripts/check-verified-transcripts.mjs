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
    "124-90104-10111",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90104-10111.pdf",
    26,
    "FEDERAL BUREAU OF INVESTIGATION REPORTING OFFICE PITTSB",
    "CHARACTERIZATION OF INFORMANTS PG T-1 is a source in a ",
    "Donut Delite varieties",
    10,
    "https://www.archives.gov/files/research/jfk/releases/2022/docid-32332813.pdf"
  ],
  [
    "124-10280-10160",
    "https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10280-10160.PDF",
    16,
    "FEDERAL BUREAU OF INVESTIGATION LOS ANGELES LOS ANGELES",
    "LA 94-250 WWC:scm flew to Tucson where he met two offic",
    "Hoffa Stein Meatball",
    14,
    "https://www.archives.gov/files/research/jfk/releases/2022/docid-32302223.pdf"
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
  for (const [id,pdf,count,sample,lastSample,q,pos,earlier] of scans) {
    if(id !== scans[0][0]) await new Promise(resolve=>setTimeout(resolve,37000));
    const url = origin + "/document/" + id;
    try {
      const result = await reader.goto(url+"?chunk=1#chunk-1", {waitUntil:"load",timeout:45000});
      if(!result?.ok()) throw Error("HTTP " + result?.status());
      const body = await reader.locator("body").innerText();
      const source = reader.locator('aside[aria-label="Source links"]');
      if(!await source.locator('a[href="'+pdf+'"]').count()) throw Error("NARA scan link");
      console.log("Source links",id,await source.getByRole("link").evaluateAll(anchors=>anchors.map(a=>a.href)));
      if(!await source.locator('a[href="'+earlier+'"]').count()) throw Error("Earlier scan link");
      const labels = await source.innerText();
      if (!labels.includes("Earlier NARA scan") || (labels.match(/Transcript checked/g)??[]).length !== 1) throw Error("Source labels");
      if (!body.includes("Page numbers refer to that scan.")) throw Error("Missing page caveat");
      if(/Release unassigned|2025 NARA scan/i.test(body) || !/release date has not been verified/i.test(body)) throw Error("Date caveat");
      if(!/Transcript checked/.test(await source.innerText())) throw Error("Transcript indicator");
      await assertPage(1,sample);
      await nav.getByRole("button", {name:"Previous",exact:true}).click();
      await assertPage(0,"Identification Form");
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
  for (const [id,pdf,,,,,,earlier] of scans) {
    for (const href of [pdf,earlier]) {
      try {
        const res=await fetch(href,{headers:{Range:"bytes=0-127","User-Agent":"JFK-Research-Center/deploy-check"},signal:AbortSignal.timeout(20000)});
        const stream=res.body.getReader();
        const {value}=await stream.read();
        await stream.cancel();
        const isPDF=res.ok && Buffer.from(value??[]).subarray(0,5).toString()==="%PDF-";
        console.log(isPDF?"PASS PDF":"CHECK PDF",res.status,href);
      } catch(e){console.log("CHECK PDF",href,e.message)}
    }
  }
} finally {await browser.close()}
if(failures.length) throw Error("Failed checks: " + failures.join(", "));
