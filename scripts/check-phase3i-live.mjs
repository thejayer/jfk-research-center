import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10199-10489","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10199-10489.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32288713.pdf",["e104e8c65a47d0104ff9fd95c575da85d98d6277b35b1f8dfb23ce72787ab847","bfdf3a566fd8031d823b4a84301fab8e2525f6a27070ae36e993136afa8328e1","d017228c52a1b18249af098056f0c25a3ce053c78c46bd42379f18ba1e7402ce","90e0d8b7f7c65c8cd9db637c1109675fe35cc20c32dc0174b638c2cbc9dfa5e1","957f954d45e86cd10899f913aebdc1f5722225aa39abbbd1e753c9abe52edc4e","40de687cef6cbae72e03170b58755a2b972df0a22d35b7b4141b433ab7421b39","15f9adbcda46ad86e5eb5a71d45f8cce10ce6f8ed76c6a04d2e6ea804ea5b452"]],["124-10225-10321","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10225-10321.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32299541.pdf",["04efc64e36fc8abc6acb636f8def2dae7cfe624b932f7b0dca9d784c27accfd1","1cb87ec432c5a0cb6154fe9938eadcaa68de29b71e7488f8c9c07cbaa8e974b0","32945a2e07fcabb20940826bf0a6dfad9dac76a6c43e6961e43d57f357244eda","2d7641a6dab4c8491f9ecd8d6f6251311313a2ab71ab8b81fffd0bb11b6c0d0a","c248a68556e56410cf38d36dad067f76d10e17c9f0b8d2f8b29b1caf56a5864e","c90ecc09f4eb035d8498d0d1be574bde7700a199a2b97158dfbf96683be1747c","c138b1f9ce9288887a48dcf8c73997b7d946bcf9265bc3037bd7a15dcb54559b"]],["124-90056-10006","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90056-10006.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32326699.pdf",["425d0a00ead88122ec15841122089a5653c3263275d3b43b7f29099dc5a1394e","93a0461d40c73e833d8dd4df82929a9dd5f8ac1a4efe1870f6e65c186ef62832","746b86d6645de866bb59f2aa767f063841cffcdbf6f85508e12fae01073a935d","f5fde40b6117453dba2bb85efc26f599acc0f18c11d7bcca073dbf9e5aedd870","ce22c9e619c95165db87094a735e9998fb9adc683ba9d514090c3c96c2af40db","740764b287d2994569cbcead6d1ddd9b5a58bb450f36c1db851adbec68c17efb","5a9a44b81e7d0aa23c09d1e6b9d58df7b7dec792a46da58b5afe95914cf192c2","ebbd46fa9a1eb91f06bf97671f9ba3990c0ad43fc2bd179b79209915eb8ba761"]],["104-10135-10326","https://www.archives.gov/files/research/jfk/releases/2025/0318/104-10135-10326.PDF","https://www.archives.gov/files/research/jfk/releases/2022/104-10135-10326.pdf",["e11749c505cd5726a225a12d40ebb0f2e9d023d3d9a0b91f8e1cc9033d1253a6","081337b7ba66a899eeb804563896be9cc804d27959c2c6eb5c6d8e10e1ea6f0e","b63ef29b21f9e8851ab65f507ee535ff44b14c0da3cd94243c5cd13ed5c03ca2","193399acb66910c9d015f0001ed05b76300f6116cc9c9f1fb8730dd86265b0d4","3290ad0941c645e31a4fac3a7be694e9f42c5fabffab2c354073b770948a3465","e962ef310a3f92e86d3b96318eced0eeee98dbba56029c9d977107214a39c204","462a8f0d25636196b9dd4b25a872e5793476482094c72260409cf0f0ea516b3a","923ff0396036de6537f881b661077527ee8e17e5052e00979b98f68684bc0b21","bd753c4da55d867389c3b777c6bed63a028477b3efdccc25c5eac4764c142cc7"]],["124-10224-10029","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10224-10029.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32298749.pdf",["bb4ef08238c113169cf41cb826d397b4f764c641c96e8de04f66731ef334042b","a9b7383f78d374431316d74002aefbe70c12a4c2725ea2e4e733c65234166478","2d1425cbdeef3c9ce88d935d7ea1034c2b69e891f1159b1f04b8f720ed9453c2","28d897f3ba2a4d3753e4515b3809dc8918ca463884eb6cc2a6c3920836e59bac","6b1b2451f4bdc8fc12779c117c04c33b3cd0740a92f7b4cc5cc9541f4194f93d","3892bbae6eda24743f272927a870d34d4a357874221936bdc2fcd21515cb2d82","f7ba5c3f04e107dd8bd456c413a6584f860037c64b479573586beee1eed06a24","d4b88b36400ff5b54748b42d5757c14da1095a9eff5805614bc225ab25ada218","4fec47dd49ec38ffef40ce69b849d5cc11e534f6c82d83c5e529c94f76365e3c"]],["124-10264-10134","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10264-10134.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32195641.pdf",["6eec8c085160fa590736f0a28382c4db1127750ba10639a55098a2e4084f7535","3e32ab7cf52ddde9c25a6aeb7b7f93ca198d7d32612d375d4edb13c5cc8fa9bd","19ca481c0b5db277d2ce8630c62714e9249edf7305319ccda98fc05bf5fbf81f","c7224268ffacb89824e2abfa20b409cd5f2b5737cbbfc0c796b9a64057a0b3e3","f3409cccb35df66ac952ce96070f157cdd67ed3df4ca3685804ea61de5c1bd78","a6b2702f76a132eb0faebad6947f2d2310b24d2d6a954b64eaf5613aa54ba15c","f1a6d3d9d65415732a86d91bb79b10720337090caf45d19f61d1d4ff8cb09dc5","b21168d28c4e1488de9e9396151a3a7d9a1a1b151eb23d3675c543114723ee66","9f37bcf5b5e1395e4222a274bf2c02231a33ad9368123407ce11f2431215135e"]],["180-10143-10099","https://www.archives.gov/files/research/jfk/releases/2025/0318/180-10143-10099.PDF","https://www.archives.gov/files/research/jfk/releases/2022/180-10143-10099.pdf",["5a13bb50853a6d539ce62e38284466960cd19653f780ec0729696affe6a1ec38","c507660b606b59a3b7233e0c6e087d283e9f087370fc292a5aa22f8262d21a8d","1cd1f1efd830d0066b715a7395d5901607267d784c890ef9f8133989c277c680","65605b4bac1b7f80a44774cad4f374905dad93770acc026a2a151903ebee3f7b","ba62f131f18f7f939fd81d216eebc156c477bec3c43fe50921dca987e1e0dda3","a113741aea233ab0b2e5d4d0101591954ebb60a02a8bc1ee71f5b1db9c5d189f","cd02cf538f8864d9a8fdf697a7b6f36d3dd31175fc7bb4f53d30920ee3b468d4","79c97061b9e485aa7bc422ec1395b3ca7c9a402d32e7a30292fed26edb4c90d3","5ea4641848b8d54c6c7c72d30cb81565e05dfa96dee3eb694e2517237f79557c"]]];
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
     count+=expected.length;
     console.log(id,'verified',expected.length,'pages, three citation formats and two source URLs');
   }catch(err){console.error(id,String(err.message).slice(0,240));process.exitCode=1;}
 }
 console.log('Verified pages',count);
 assert.equal(count,58);
 await page.goto('about:blank');
 await pause(65000);
 await open('/search?q=AMARENA&mode=mention');
 const result=page.locator('a[href*="/document/124-90056-10006"]').first();
 await result.waitFor();
 console.log('Search result found',await result.getAttribute('href'));
}finally{await browser.close();}