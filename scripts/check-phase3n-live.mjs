import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["177-10001-10437","https://www.archives.gov/files/research/jfk/releases/2025/0318/177-10001-10437.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32283340.pdf",["8d26d6fdbe3ea9d51e95e82a381cead65b6d622730f997f361921fcc6addfcdb","66c347cb8b631b3f255f858e29a5d1ac0f8b7eb2e46269b27a9d79b8d4f7f131","fee4941da18fb9f5f5db93d1e2c600eb5033d83d2cc0f83629cc5c51ceb6a38d","5be94243bdd64af9f84de5490b921b7102bc3eee4a4dda8ba57543e40674ef2e","d3f2c219e5271171d8b474d5ca8ae116d0c66939b3655395d763b1610ef0fd9a","31bda2f0a54f5a83978ca76dfea1326d15f6f2aa71af452f23ba7415f606e847","f0b6f465e971302813eff242c3934299736d436a83f6d3d1d22d8e1c7b9f8b3d","3de015bca1b57d3bb89bf896de68dd76a300b97acf76690d3f878e2642dc4d51","6a319e0b410478499262058f061e4c93532b99a61e53e58a2fe3706e6197d234","a9087f3b87b4d5ed3bcceccae83764b26ca2deeddb1d202774c6d37480b0e4e3","6460296f8a8777dea3898274ebbdb3e52b12c3936d3097633abaf07390349a90","a94c8e4b49dc8004abebdf97c5a0b01a7e29bbd487a7b12cc11a7a4f53694718","0fae9ea29963632dedc084b5633acd49140ad12abcc3dd1d67321bd2b08d7c84","80c810ccebd84da7486fc54868cbb6d783c77ec1c671b4de0bab892db93f4a24","2378a3cd67ffee579f297a067bdb32a576a3a744a62eb461b80c054304f679c1","56502efd3abcaa4b3dc6484512eaf29065802531bbd93402616ef7e2e0abfc78","757f0dd611f4b21fc6ef4a003f41f2acee94c6b3daf678b9bfb4bad4c4fb1587","1982003b13cedb7b9bb6404600aec462346905461bbe6ccbdb856ef7c6f894d6","2333383ebeb8e61ce764bae4f483512412d99170141c480be7442c74919d39ba","93a33751d2dfb9b06b49cb699337f8b50145ecbcfdf4c9a41d8abe5de4ac9ab5","176dc92b81af44e1bd91497e0f99a16d1987beb70749fc48c2c1daa11880c747","10d8604b13b4b72a5a5d99c2c1a58e7a24ddc6eea700e04691144ee8a2a9e05e","e1d65f4e841855fa4aea835dd0b8e66d37578d2f69799d16d74cbdacc2b1f024"]]];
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
     assert.deepEqual(payload.relatedEntities.map(x=>x.slug).sort(),[]);
     assert.deepEqual(payload.relatedTopics.map(x=>x.slug).sort(),[]);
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
 assert.equal(count,23);
 await page.goto('about:blank');
 await pause(65000);
 for(const [term,id,chunk] of [['TROOPSHIPS',checks[0][0],6]]){
   await open('/search?q='+term+'&mode=mention');
   const result=page.locator('a[href*="/document/'+id+'?chunk='+chunk+'#chunk-'+chunk+'"]').first();
   await result.waitFor();
   console.log('Search result found',await result.getAttribute('href'));
 }
}finally{await browser.close();}