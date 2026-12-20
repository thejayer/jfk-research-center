import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10289-10485","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10289-10485.PDF","https://www.archives.gov/files/research/jfk/releases/2023/124-10289-10485.pdf",["52c0c093dae12db2db46ac972a30093a8ddccf6a5b93e4de1872848bdfa2e7b8","b2562b1424d795729d0e5c17fbf1484ee8df11e361fe4ac2de9830b73bd50dc7","58471dd50457187c4c538744f7ae83d5e20413a49226b4057e1d9c4b042fbb87"]],["124-90039-10003","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90039-10003.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32325911.pdf",["cd67908eb579e1459d82b2f3626257dd8c4c70373eb3af255ab41c33e38575af","0516f100f110b0cc329352c93189ed66ea446323903ef45a965b42a7ef85b151","adf8a0417aea8a054780bae42f2f09b2ccecd50d6e32f36241e8237bd54603e6"]],["124-90120-10036","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90120-10036.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32334931.pdf",["e9b97b0275661df34f0229036125db24e27f4d63dccd3b0b385e7222c08e4ef9","b6095fd2711fd731ea3796a7cfdfa719e59c6b7947a58e180abaa05608a33d0c","8be4d4715e0257cbd63ee63c16e7e8568892ce77a1c115aeca6cc2084913bf79"]],["124-10198-10303","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10198-10303.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32288027.pdf",["239c31f4cc70cb3ec2cb003556021756dd9ae5df9abf8065a4dd1f218240f0f8","3082c65df6a66a43dcd9959243e270d9c28d8673e291141216e764566b29e7b9","6b7fad0f396f2fe249ee35bd38d8f0b8e565549b1dfa56b8c38ea68167baa1ce","dcd8304aa5a154a836d54f02740bf76a03cc80a810a34e3b8f3c0771476eced9"]],["124-90056-10011","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90056-10011.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32326704.pdf",["3cd6773b4fe8c56c04cc2b7b470c4e54c0c5efdc19b9fd292f7509e39ae2279c","8525d0a24c2aca24f4251d9bc024b3a08ef6b364ec71693e7ed21f8fd1a51329","fc00f74a12ede13264e99d240b8f6f5b26a32872237517a920346f49200af833","c14569e97aaab1c888f3368f9b58ce58719285b2aadf34dde3a48fd46290e768"]],["124-10271-10074","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10271-10074.pdf","https://www.archives.gov/files/research/jfk/releases/2022/docid-32989523.pdf",["13f749dfddb47e12a4ed88ec4325f680efc50fbde2fb09b812d1a5f2fa902d16","26161f824a0bd0bf9ae08e723dd3f24643722d61fa5fe586a3a07407a6d6326b","e9453b657ce5390e2e2f6666b4c0f8ebc536267b5577cd4f6caaeb6f3c40205b","c714c07cd4ed59b4fefa2bd0012bb0cba8fe2efe8ada97688f8fcd4332ec989c","2837ac1aa21effa5379eb188a48ee6b6bc31ccde9a400e59e736b5946b922038"]],["104-10130-10088","https://www.archives.gov/files/research/jfk/releases/2025/0318/104-10130-10088.PDF","https://www.archives.gov/files/research/jfk/releases/2022/104-10130-10088.pdf",["a2e68eaaa7416f2b1486ddbf55c3b45eebe69a72b9cda4ff3c51e089f43a228f","d30b2dba3bb3941e48d186c76d8aaff8d65704aac166f093664eb45a6abf0800","200a52cd00168bdbcc6f72ce644dc83dcb4424213f734b89f82a85d2975932f7","10eda1d64e3ff9c323c1c538217bfe2f4ed029bd763a7af929625260b4ff434a","b989ddd8a031e948a1a3578991e2813398722c0ae8536a670c9b49e5ee578e61","cae9cb752ecc6d63046ccd491d4bd25319461ab48992f47073bbf79546706fcb"]]];
const base="https://researchjfk.ai";
const browser=await chromium.launch({channel:'chrome'});
try {
 const page=await browser.newPage();
 page.setDefaultTimeout(30000);
 page.on('response',r=>{if(r.url().includes('124-10271-10074')||r.status()>=400)console.log('Network',r.status(),new URL(r.url()).pathname,new URL(r.url()).searchParams.get('chunk'));});
 page.on('pageerror',e=>console.log('Browser error',e.name));
 page.on('requestfailed',req=>console.log('Request error',new URL(req.url()).pathname,req.failure()?.errorText));
 const pause=ms=>new Promise(ok=>setTimeout(ok,ms));
 const open=async path=>{
   for(let attempt=0;attempt<2;attempt++){
     const res=await page.goto(base+path,{waitUntil:'load',timeout:45000});
     if(res.status()===429 && !attempt){await pause(65000);continue;}
     assert.ok(res.ok(),'HTTP '+res.status());return;
   }
 };
 const nav=page.getByRole('navigation',{name:'OCR pages'});
 const button=name=>nav.getByRole('button',{name,exact:true});
 let count=0;
 for(const [id,pdf,old,expected] of [checks[5]]){
   try {
     
     const get=async path=>{
       let res=await page.request.get(base+path,{timeout:45000});
       if(res.status()===429){await pause(65000);res=await page.request.get(base+path,{timeout:45000});}
       assert.ok(res.ok(),path+' status '+res.status());
       return res;
     };
     const bare=await get('/document/'+id);
     assert.ok((await bare.text()).includes(pdf),'Bare page missing checked PDF');
     const api=await get('/api/document/'+id);
     const data=(await api.json()).document;
     assert.equal(data.digitalObjectUrl,pdf);
     assert.equal(data.sourceUrl,old);
     assert.equal(data.hasOcr,true);
     assert.equal(data.pageCount,expected.length);
     console.log(id,'HTML and API verified. Age',bare.headers().age,api.headers().age);
     await open('/document/'+id+'?chunk=1#chunk-1');
     await page.locator('article#chunk-1 > p').waitFor();
     const links=await page.locator('aside[aria-label="Source links"] a').evaluateAll(as=>as.map(a=>a.href));
     assert.ok(links.includes(pdf)&&links.includes(old),'Expected reviewed and dated scans');
     assert.ok((await page.locator('body').innerText()).includes("release date has not been verified"),'Expected undated edition notice');
     const validate=async n=>{
       const reader=page.locator('article#chunk-'+n+' > p');
       await reader.waitFor();
       assert.equal(createHash('sha256').update(await reader.textContent()).digest('hex'),expected[n],'Unexpected reading on page '+(n+1));
       assert.equal(await button('Previous').isDisabled(),n===0);
       assert.equal(await button('Next').isDisabled(),n===expected.length-1);
     };
     await validate(1);
     await page.waitForLoadState("networkidle",{timeout:5000}).catch(()=>{});
     const header=page.locator("header").filter({has:page.locator("h1")});
     assert.equal(await header.getByRole("link",{name:"Open PDF"}).getAttribute("href"),pdf);
     await header.getByRole('button',{name:'Cite',exact:true}).click();
     const box=header.getByRole('region',{name:'Citation formats'});
     for(const name of ['Chicago','APA','Bluebook']){
       const tab=box.getByRole('tab',{name,exact:true});
       await tab.click();
       await box.locator('[role="tab"][aria-selected="true"]').filter({hasText:name}).waitFor();
       const value=await box.locator("p").first().textContent();
       assert.ok(value.includes(pdf)&&!value.includes(old),name+' citation does not point to reviewed PDF');
     }
     await header.getByRole('button',{name:'Hide citation',exact:true}).click();
     await button('Previous').click();
     await validate(0);
     for(let n=1;n<expected.length;n++){await button('Next').click();await validate(n);}
     for(let n=expected.length-2;n>=0;n--){await button('Previous').click();await validate(n);}
     count+=expected.length;
     console.log(id,'verified',expected.length,'pages, three citation formats and two source URLs');
   }catch(err){console.error(id,String(err.message).slice(0,240));process.exitCode=1;}
 }
 console.log('Verified pages',count);
 assert.equal(count,5);
 const old=checks[5][2];
 const remote=await fetch(old,{method:'HEAD',signal:AbortSignal.timeout(20000)}).catch(()=>null);
 console.log('Earlier Senate document',remote?.status,remote?.headers.get("content-type"));
 await pause(4000);
 await open('/search?q=ROSITZKE&mode=mention');
 const result=page.locator('a[href*="/document/104-10130-10088"]').first();
 await result.waitFor();
 console.log('Search result found',await result.getAttribute('href'));
}finally{await browser.close();}