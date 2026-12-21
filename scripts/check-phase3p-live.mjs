import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10218-10137","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10218-10137.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32296861.pdf",["5c01a74d21827e5b477c51b01c53eb18fc6ce8b7d8ca94e4f9bbcfdf83780654","439c572c293f89e7394fdf5dc6c5e3475f08b85532064f8339a98d692fa7c023","bd8db922c6316101883e1f68db3b0d22498dc611b4ac3ea4503966ddd83c5eb7","3bed93b639670e5a758bd04eac752581ac82a56d33a604e4e6ce37a9df34e9e1","2a17006ba9babb76a5551823ec70ba6fc5ead2da7a9daf360a7c0536306838f0","6fea48a436bad611892d3bb0986a60aa2c4e3b94e92d84ee990a56e63896a88d","c6136212b32b49c9fb8421472c87f111d030e49ae3af4cb16810b50a966a2f46","f5c7005bb5ef7b45bb7e2e6b1301a968bb249fdc766e52347850046374160dbc","0c70646f78b5d186b37e51bdd2a8f1b1bf9c4138187b94ec31dae080d85afdfc","3e3f0d6dc1f1de856e211cfeeb2f45429171afb99ae32f56f95d0fd7ccaf6105","5aa7f7507452552cc2b1635b066a4e29925581bcccabcb1a8796966ce08d94ed","9919d2c73ddcb7060e2b64fec47f3ce575e6a7043f501283560352851fc2db84","08cd9e44ae06f609941c26d3d442c6cd0216297fb1500e2e0101c3d902c4c99c","94921e19ff3964caa662541769b485ad29a5c521e66bf6bf6300470ba233f3e8","348dc44e17b9706ae6d753b9041a06d163039d1f48cfeafc84ab4c1e1cd87305","44bc0bfe4643e2b9641045bcffe1a85155381e792476d0672151012013463bc3","281567dc5619b7967401cdcce13cc2c5b420c93bd71aa23eaab9801ccfab583c","da8c0059815bcf75cd4424127c1bf61e4496ffbd9ad5593805ea76fef83e6bf2","c188446d6abcc444acb45a1335a723e007acfac6567760afbef4011ebbbca7c4","cd0a2140225d113c0eb78ac2b29337ce72c3b8977f860d6f170607284ab2f58e","6e529633518c73408d3a779bc5a9eb8393c5e5b61aca83fc826595ae62d11059","93db5e8cd63b051d0d58447d7b0c914170366763fe8c1c03a0bd679deebdc4fc","b7fb7f9ff4122b844acaf3fe16017bbfb00de9973cd4efd55d7715dca6d01089","36c70bcf7c59b7f78e2e404b178fb507b2d9a534e988c5fcff556c6070b6985f","67e61e239e09e0b4d4abe6d2927985919f8731390ea701d510af5734df847173","c77f210378ce7adc97eb6225cdbc031b80573f21f9964e210b36a9fb2d0e6875","0f41d91c795ae3f3dc985e1f918b2537ba6582caa27182c73228a9e12d213a69","c210ae1968fda3496ebaaa4ef20c2e29b26d741c481b38d4c725d01d04b9a309","0f26a6de6f41610aff8ddfaa3941b1248a2a679d5d32078a556fff4fc0ab470e"]],["124-90086-10117","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90086-10117.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32329460.pdf",["cd8498eb59c47b42d540b22282987b2051fc7ea08293a9bcf11dd6cdb1ff3b84","33ca5614a41b889a90873d50900b97c96f7cb9c888d33cc6181f3ef662293b90","022a718471df731094a9eaabcaf93951f2bd77bb298ba7bbc92d4b092f8ab944","3a2b97a9255ef4c7f9f4ec7bda075220ffe8eb299e772e805d2d5bcdc5276af2","47c9f0cd801ce5deaa3343f66c6e6ce92154a8d6304ab7728015af8ebcd9ef30","e4728b79bba94a5931a0ae44513be42666d6c535b87015fced8955ad48ef1b60","50b5972ac0d4719454f95ee34b44abf9577810e7e9e4862a08693e047ec54a3b","86148c667e5325d2b1b61a0ca7117ccc00c96951f66562d4e6b863fa19867745","2adce8d33f94a6c1e7c153329f98762c5b4051d4716b38855aec277d0acf2b90","d7882c6fe645ff1bd69c1ae97ed12573849fbc4e1d7ed67d8c0964cbc36df0a2","0148b1268ce31a3c754d8132fe72ce406442537393a5b2c8e6e874378f1b12ef","8831680f52e1e7680031e325ba902ea172d28b81cfbef70c2bda1916d6725f2e","eb510c8f9613d3ebe5075b17cf4b62abf8cd9af58c31f272dd0d128ca192243c","660612c0c8144972db4ba4d4e4a04a43f26909e90be8ed023f05e4cb2639400e","9db86cefd6d69d3a3a743a2121457fcac508eb5ab27e5fe5d0c9b52980be0d20","3999a4e9da911ff91e0d58d0df4baa7e6139a6d89dd452a2db98bfb7d728d026","363296bb6c7534795eb3a9658f6333cac073f5d854e6bc15c25a5037d7b4831c","3257e06dac7a30b1e2173c41f78d96e907b1b8d561c6f80ecb7cd84c87608571","e7871205e9f02c9ee6642ce6ff5115a4a28f8b3e4fb8e03ae8f88b9cb26796d8","b8c0732ac9c154fe4216dcac50a50fda6cea1033dfc085c028788bc0bda9478c","ddfa1e78172a00617c33f89becfaa8503be6ad504da5cee21757cae9568c9cc8","2961911a1e0cc80f8f45b2d3bda7bd001917006dd06d4fb68e1915c25b88656f","93660a7070ebbbc289bc48a07310d9aa67b57637132deb71afb439bf099fd4e0","1b5745c845a21ba1a13e7391995539137c586292d50a7f5b0bbbab529d2d947b","d7308d0d1f1723cf84b16789fc9f68e47dfa21af87e107cdfb89c33cbb6f31a9","6264d67f3adac5d9ae2fe10a2fa0d4693dce65f17544adb096706f048a421cc1","16bf0a55b42ec8f921cff4215015c6d29f1d486742f942571fc37d593c6f1643","ff13a8f9dad7213f071674a55e55190925f4b262e948c0b385cb7fbbda59c9d3","5e3d07e9f1952e6219d95e2697e704b6c1dc7b69fcf6874450a1d06cad2d9152"]]];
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
     assert.deepEqual(payload.relatedEntities.map(x=>x.slug).sort(),['fbi']);
     assert.deepEqual(payload.relatedTopics.map(x=>x.slug).sort(),['fbi']);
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
 assert.equal(count,58);
 await page.goto('about:blank');
 await pause(65000);
 for(const [term,id,chunk] of [['LIEBMAN',checks[0][0],26],['TOWERLAND',checks[1][0],25]]){
   await open('/search?q='+term+'&mode=mention');
   const result=page.locator('a[href*="/document/'+id+'?chunk='+chunk+'#chunk-'+chunk+'"]').first();
   await result.waitFor();
   console.log('Search result found',await result.getAttribute('href'));
 }
}finally{await browser.close();}