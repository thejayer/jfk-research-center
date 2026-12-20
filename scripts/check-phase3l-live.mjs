import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10210-10284","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10210-10284.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32293008.pdf",["f4d815011174a761f97fbef5326a205e2b8b10d64a255588001b4473ccca7ad8","cb3986eedb3a16fa77c6173f6f7c99b3817c64a51aaede0a8e4f44b6a94dc4c0","d3f5e0be9557d9bbf757a14ffd51b4fc5f297a046dc13152b4878a38a1bf194e","82fea7d465845a7e1a5b35f956dfdfffbb047ddad5a7c1ae3e43cffe25d472fc","7b2ae463b5bc6d0bc42619a0ad41f0bcf42f86c76eb24b4cda653038932ef52b","526dfd772762260c324e4795f1ad3fb260c69dfb077939932574d7e2a88b89aa","25dd4db574240a4cbfbc7df86ab480e38f10027f9949fb03ca01090f5cc79e71","2e4300d7c770373eb876a32e76d1b022516226ec8b9a128858702b18db91f6f8","ba4ccda9e5f30f31849e089d2397c98e7a32930266054fcc98ddc3a9f8cce144","bcc5d016d52683475596fddc5bcfe734649f078ffcef607d04ec98d369371345","b1b7898c39f50533a39c627c34e1e161ddc8c2b7bf5e6e798bc91f4ef1a74256","36a1a60c1ade4126f4238d0a69b7e32d95d2ff8a151854b18cdb7395048bc938","d58918f4e162a309ef9f04f2e86d7b19c2d1bb5c82884e4907722e3c7e3d28c2","8c883242281893c0300fcf3ac640353662527c0ec19dd00fede9634b7737e0cf","1311f10edc4ab25c22a0b9498642b077d34d2a4e953f802afad128e7f8949e29","eaeb28c0fa6219d88d8f8a7ba6bf1c50b4e17af465b3e22e4826145f9a379e32","5c6dc58255d222b756cad68bffce902819e88718c0eb9bc6d7e0e78ccc28b1c7","1d3b2a5530f15049af57f1677facc42374b942dfd82649ebafbe58aed4d24e6e"]],["124-10214-10018","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10214-10018.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32294742.pdf",["9d12878cd8137806a52f851a8588908b9197fc72cf018787432158c5130daeda","87fd5c8d9365c8cf57687ed9682744000c06ff6d07cb4f7dfc87f923802181c1","9062e395a30b489d8e7a7356c1ddd213e452987e3e76d829f11125a342acb5ea","9f32487a8d10e5b13f98f4279616c5a7e30f6219ea30f9ad4618564022e66bcf","4c1ed5e016a87b6956ef444f0f1a6c5601fd0990b1ad8e2cf739f4359be4f303","394a12e99de33cb9ba1b2f03a8c62a02c5ce2e9004292f2e721cab4bb35101fa","e6afb601a8bf0b8ea86c282b26895d64919be3b9cfcd3240dcb513de933527b9","a3bd74ff5217cffa85c2bb6b1a12a85446b573c92305d6ae9cd01db0b36d2f83","d2ede9a17c3ea500ea8c7ab4cfb6845c445d1f551acb6b03b387f8c74bcbe4cd","29403b865e912431944ca63db5651da1b3744ca71095fdc29345d827edf9bb34","3a4bcf78ac8d5c0112ad2e611928adfa4dafdbd2d80791041deb99e73208fcbc","0364c533f0697aacfd0f1612f899b57786ff945c363c8b39b96fa46e65a96bc9","07346ea4ce734c593a6152d3881a4d96f4042d145c957f6c8d5d8bfa8f159afb","f3298bd331c236f2983a121411ac5ceb0d9bfd5ef18b57f828e3d1ef5817c26d","680a7925752230b2fe56aae765b854d22d8f9de09a2063cc809fc37e2ee5d8c4","c0bc996583f2903252240a84aaa3fbbf49389f8930da6b62a447d6055ce11e08","160eefb34d6da465b3b3f5432e81d33bed3306ff96dc1ecd563879c94cdcadab","beba4d8a451a44888654bbfc3da55d264b20114512f57adb5deba340afa7d440"]]];
const base="https://researchjfk.ai";
const browser=await chromium.launch({channel:'chrome'});
try {
 const page=await browser.newPage();
 page.setDefaultTimeout(30000);
 page.on('response',r=>{if(r.status()>=400&&!r.url().endsWith('/api/auth/status')) console.log('Network',r.status(),new URL(r.url()).pathname,new URL(r.url()).searchParams.get('chunk'),r.headers()['retry-after']);});
 page.on('pageerror',e=>console.log('Browser error',e.name));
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
 for(const [id,pdf,old,expected] of checks){
   try {
     if(id!==checks[0][0]){
       await page.goto('about:blank');
       await pause(65000);
     }
     const get=async path=>{
       let res=await page.request.get(base+path,{timeout:45000});
       if(res.status()===429){await pause(65000);res=await page.request.get(base+path,{timeout:45000});}
       assert.ok(res.ok(),path+' status '+res.status());
       return res;
     };
     const bare=await get('/document/'+id);
     assert.ok((await bare.text()).includes(pdf),'Bare page missing checked PDF');
     const api=await get('/api/document/'+id);
     const payload=await api.json();
     assert.deepEqual(payload.relatedEntities.map(x=>x.slug).sort(),['fbi','marcello']);
     assert.deepEqual(payload.relatedTopics.map(x=>x.slug).sort(),['fbi','mob-castro-plots']);
     const data=payload.document;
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
     for(let n=1;n<expected.length;n++){if(n%4===0) await pause(65000);await button('Next').click();await validate(n);}
     count+=expected.length;
     console.log(id,'verified',expected.length,'pages, three citation formats and two source URLs');
   }catch(err){console.error(id,String(err.message).slice(0,240));process.exitCode=1;}
 }
 console.log('Verified pages',count);
 assert.equal(count,36);
 await page.goto('about:blank');
 await pause(65000);
 for(const [term,id,chunk] of [['CONVEYANCE',checks[0][0],15],['SHREVEPORT',checks[1][0],14]]){
   await open('/search?q='+term+'&mode=mention');
   const result=page.locator('a[href*="/document/'+id+'?chunk='+chunk+'#chunk-'+chunk+'"]').first();
   await result.waitFor();
   console.log('Search result found',await result.getAttribute('href'));
 }
}finally{await browser.close();}