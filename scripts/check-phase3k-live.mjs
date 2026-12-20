import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10287-10185","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10287-10185.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32305055.pdf",["9c8b9c3e2794237e166b36e094cb21ddaf916b9a3bb01119025231bf914cd0cf","ea3150d7ffe83e5baa3bf05d91bc2d6b6c2bf4804c334d6024ef4dfd0aeec749","7e0106dc0dddece33bbb6f9f903ab895bf107402b005286ecea295baa5678b6e","cdd62ad8bd4817c78e93de9b8a05a967180694a40628b1df6b0ffc51bdefb9bf","ebff9cd19a5751eaa41841184e39749a1ee2b38590ad4f7ad8f768edd50c54ad","2287dd344c406b129b22dc94cffdd2910a7276a36bcf1c09a807d9516a34e59a","8bf09f2eb73ed8387b83b760f7642e4fdb823ae55322587c033f853368f4a753","86a14b97e0a116c0ca77a4857b0fc079bde810fcb4c8cb74a4df015735b5d639","ab17e9c001061d28265a9e2585460bc60b6059efc595718d1ff25d548bde8b77","d7d2f957461b6bc4b060a0fac1f56d5984dbabf1475ed7970dc4858d01f662e7","457357af2264d87811e0590267508c92d886b20df31fd258adb367a1ae94f556","c093d44fbfecdc7a61ab902797536e53bbb983058ae6e9010d5f4928c30c210d","2a7f2f02fc032eb3401c411410de8715c44b043f6dadbd62bbe63fff7342e701","c1b450440276a7963ae25f0ae5b242a816054a775ac6c831dc15a6bb82c30690","66a9fb79cbf4ddecc5ff4d83a1892cadc2b3928086424ff3534af26de6b31f3a","8c9518fc1eb5f4e6438d04a530470a6f686dd52d93832177d3e891a80d7b14fb"]],["124-10292-10057","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10292-10057.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32307354.pdf",["0ebdafdcbbb3119103d0ae4aea638bd7bfaaf0c7ee969670720a456205243d37","3cddd9395fce2393a45bff9e6e92ef79ecadceb2d5e3050a5a10299fd7b816a9","c1494d841ee60c5fac6cf6f5d9842bf967f1044d82d4f72273c5e1c89cfe4d77","eaa460a1593b86ea67d52cc3893574218af036c238ca7815a97cfb758d934cc0","dc74b5a9ee8286ca1335d10745e08f5fcaae00f0b69140c1de5b4469f6d8ac36","e0519c86613570ab94281f078dfebd14f1f8d33524b7a24cb0fcbbf27ef717da","e3ca35d5fe43a4cf4df74a267b855d3321d344b75c99155f7d11a180e515dbe8","bdfe64a5c7337896a5eb14f031f5b5221c540b195b1f396df53ee413a99a7639","3c40c1f2393aa8fba6f14ad7c43dd029db4ae71c41ef4ccc611aa5ecf0b7ebf9","d6265dbcb93db9e087b0ebdb9b4ad806ab3f736094257a632237b380fb5ffda9","acf48d1973e797c4d0b2916528d0432238314070857273285c7e6c216bd3b039","79bf950bc6edb021f71da745b1be6e9e0ec050710021e194699721e848953daa","7f48198663de19697024b213189a2261f533c7e22046d3577470530aac05b387","22324ebd264a982d373d0e519b096a7fb0ad78b5642a2fdbf2ee5f06b42d6fa4","d1b467bf8aee811de8ba01dd9df788f71462f1fee6963d7641f3af2c91f3c418","13292412274740a93fc84fac692fdc0b7e478c7152f2f4afc25cb2530bac1794"]],["124-10371-10131","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10371-10131.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32319600.pdf",["78753efb81f952bb0896b043ad5bfd156ec8b8515c6432310c72e6d3bef1f50b","b12d1cfc63fd5249eeb38c8b89f0ffbb81777d70912b1a30c3c047640e685e8a","8ea8a3c10cbc7246620ebeb8c7752de8e901595c693fa60dd0a6674a85140f5a","4c666467eeab5ebe6e88aa2de2aa73db3b9b655e52b2a982f1953f3a795c4096","93956066b6f750e75bf30d2a8607fc410461681de565dbcef85bc5ac0b8db883","f52fcfc710a720429d762280367f84f6aeb60e66c6ed15b4c3e8e83a5b95a7bd","71c989afe7a6ab9c79a7d7628ca8fcc8fd935f8851a6787840263ba9e49deedf","e9b3d0b2883b862c2198ef741cd2e2def0f776bd028b6ae3d3744f92c7fac019","902cdaed47af843f2d8767f74856b7ad591a2b65a9b91c73dd299725c75475df","e8bd3022e4edcdf9cde062bed22ab02ecb230d8b9f231e2d6d2f227397646557","34e385a76ee6438eb0c86e701d2ca2c78cd1953213243c55c00df235473d883c","dd7f2370cd3fa924ae42f5e3c5c11e63ca160683f7dea7b33c7107dc9cd671df","af1dcf4a558b48bf5c02f451aa0ed078b577d07c9d3db69f925a69fdc2d47d2c","caea6128aba71f09837d85471e4e8056505fd4ac5da2a93692313530bb1a8207","663366e2dc7306e26015a65e5564aad7efda0ada92686b643df99fdc9d6a4ba3","c87e4920cb8191b00786d3b1dca34cb4f2058270c35bef42862c7cfc8419148f"]]];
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
     for(let n=1;n<expected.length;n++){if(n%4===0) await pause(65000);await button('Next').click();await validate(n);}
     count+=expected.length;
     console.log(id,'verified',expected.length,'pages, three citation formats and two source URLs');
   }catch(err){console.error(id,String(err.message).slice(0,240));process.exitCode=1;}
 }
 console.log('Verified pages',count);
 assert.equal(count,48);
 await page.goto('about:blank');
 await pause(65000);
 await open('/search?q=PELLEGRINO&mode=mention');
 const result=page.locator('a[href*="/document/124-10292-10057"]').first();
 await result.waitFor();
 console.log('Search result found',await result.getAttribute('href'));
}finally{await browser.close();}