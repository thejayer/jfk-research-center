import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10200-10218","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10200-10218.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32288942.pdf",["a03173dde002fe9d94a948e1e04f294b893e501a0adfcd3bd175dba9f94c6184","867954caad41e3b550587a5dcd21ea6451e0b8fe740eb2a00877dd8f74fec221","5532af8fb62d9eca9e8e1b8d45fb11f39d3bc6e78cfe41c09c8797dc85761352","d9d804fe4be6bca4489c6317d48492202625d9e905b026cc8f483ca91b01c2eb","b2b66e9cc440c29849c472be4ba1c8d4d674a34155668075bdfd15c10809ce30","f1c0b90dd367449d9c925cd9a47e5d29cf82d0c9e4f923ce51e7deba53c26476","2b92ac128c6ba62d9c2b7f530d896f2e40b8c36e9efc43fab8923f276d475df6","61a4352d9b5765ef1bda4d934fe1a468fd9ec2754ff50159733200d5778d831b","77b5d0763d3eb86ce29d628f2be6a8c3ae3727e400c8335286a2c5b1b66a2230","039e09653b0b3c634b2897dd318dca0826c4de0ddd1aeb694d10651f29b64bfe","b967febd5d2a03bc3589025e2811e5bbf451680ea10f7a4b415f939d2eab0368","c4730fdbfdb1a48f5fc12ac3a9f0ec1cc37ecb963937c8468e5ca35f9fa2f3f5","5f0b012c843132f8bd47eb59fd9f0b17a97e2e42c15ca43e358a0fb0ba4ff198","100b83084d14b6a05f7625d079541203d03b6fc2c88e142e5ac0ffa83da0bbc5","5af0cb6d9ded86389d8415419ef50320a433e5b401a3b01c715c19192c88d57c","157d73b77ae8e391b7c5504ea09b749dae792cea4cc44d2b1ea092de83db5a7f","c0f4b24a9630ec818ae9b02d9a0d94832fe85f488299d3c44a01b77496295fcc","f9320a9112c9bdd58a784240eff0d73867d60ca53c6213bc7a49c3cf1b5e4bb2","9f570a641f31f39df529299190fe7d9e7c9b486b619573e25abd0ce5f6aa6d7d","a99511764fdd0ba0d9cb0f53ddeff27b64d1d5eb2f33fb65819fc638a98a056e","586e2ad67e039b67aa054d46a90987910ce5f974ba4575f32bd7a27140dc627f","54fd3677c77c7e0b52d022179883b072424163d68aa4989c7969a5709de5f904"]],["180-10145-10158","https://www.archives.gov/files/research/jfk/releases/2025/0318/180-10145-10158.PDF","https://www.archives.gov/files/research/jfk/releases/2023/180-10145-10158.pdf",["ae2034bfd99808db58811f214ea06298dcb7a5fde2e971a42812dbe079a4ed30","50dae30cba7280c63266b8ccd17b5e97d7b25e846fa023e867428c51ca58e0e9","a46f4f75578f31485718d347f9b6fb4f230075235ce47f9756e1f7c6e6287717","7b1f09fa0db10386d9df3a90c13a4b72b08dc4854d4f03f1bd94d63a8dc9c443","685879bcf2adef9b967058743964aba3735909e1758bf6903a9bb970e7164d16","c98097c06ee794b5a361406109b88f9c90a055f796097f0e7b4f1e58217a09d4","3c2335eb21b216661839d5fc4b52f974a28c4edc3f5b798d78b280dd94e6c9d1","494ab3779fbb19ef388d4fb03dee92958ea72fe21f17580fa297ffd17eda11f5","d9ff0db36926e364d75224feb02b276271f9529e0843a327b0902081645588e4","ca036d620d1cddc9945030ca7f458e0a0e7667dc876c90fd21d564356a7feb27","0fc9167d691cee199f204af688fb3258e50ab3975e568ac78ad370a150833d43","12dfe7934d693d3c126f1dd164c732a5d1d61d918d1336d298b08150382abfd7","cd43c720d5aa43a3bce1eb91309d5041a46074752590ee9128c1652e32dd650e","4c45191511542700673523a592a067492ce6613eb4d49c902bd1c70939fe879d","20368ff9bd8899c2b1adcf2dff9a19aff29a9df0a18dbc5317a1dbe25107cd9c","4de63fbfc93cdc166f733b360921925d608969ef91dc7888370ce0ea4d7008b1","0975d1a701c0f359e446ccbfa76d7e4ddfdf0a9ada7115367e30980175779c25","e28ca14b625a1c401ff6630370639255b8842ae7d9f7ef0556f0201d0dd71ee4","0563a15f65d2ffc853de88bddfca31e2c2e31e6c9d1faa569da755948b6759d1","ef66483ea1db26d0f29b256a6862b54f9a3d45ac919502f7d4bc6f864bd1d860","d5908d5038e612fb5473ff82b27807d50f1f05ef93df800c9e812e49cd0934be","092433f71bbee928d867df27db7a06a8144ae1c20bfccb7fc4b415f1905fa0c7"]]];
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
     assert.deepEqual(payload.relatedEntities.map(x=>x.slug).sort(),id===checks[0][0]?['fbi']:['cia','hsca']);
     assert.deepEqual(payload.relatedTopics.map(x=>x.slug).sort(),id===checks[0][0]?['fbi']:['cia','hsca']);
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
 assert.equal(count,44);
 await page.goto('about:blank');
 await pause(65000);
 for(const [term,id,chunk] of [['SARMIENTO',checks[0][0],4],['SOMBRERO',checks[1][0],12]]){
   await open('/search?q='+term+'&mode=mention');
   const result=page.locator('a[href*="/document/'+id+'?chunk='+chunk+'#chunk-'+chunk+'"]').first();
   await result.waitFor();
   console.log('Search result found',await result.getAttribute('href'));
 }
}finally{await browser.close();}