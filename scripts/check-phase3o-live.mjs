import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-10283-10181","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10283-10181.pdf","https://www.archives.gov/files/research/jfk/releases/docid-32303169.pdf",["58bae85c9458b782d425f398634ed0280bafcfdc1937f9105584656954278bcf","e11f22c89a83753f446fade87abd3ec8dcf9a8281011c2b6fc47ce950d62effb","4566181627013a48703f58f1f063d1e604a94ebaa2c58ff63b3b0f561f718d46","6d51eaafe8b0ec1eaf68108d9aea214f14bb44537b3ade06f23f89ae783b9bb3","6c3026e13e42674c50fcba07fda5469f11737969421463dc91a63143e00f34c3","e7772de9f6ac70a3894c12f109067e0f6ddc6eb37c425468fb487e57e50eb62b","39d1e567dc3a2fbcdd242e331ccc38b2335778bd223f4e2f43b8ef217d1538ab","f73e3ff7685235baf1f84c290911d9b2f39389cc581bdc675a7a3e366a64747a","85f22b91b53b988a43273d5d0938507d580b15b60a92248d20bfa5ed7adc4984","edad2913d40527e51902af31468bee9e5264cb6985109e81e463906abd93a991","1a0b6322c66f593f2fab90aed6a45b56512475063d0529b36c785b672e95a5dc","ecd748eec5a7685045a8f8339af655525ec9f2beaaea6d427dcb8db87f37ec53","3284f2f6b13ab7965a100afcc04c58a385de9d5185fa78d50ef2ecf4caf057c2","ca6c7fd5af2d494c601180198d58130db8760394ab0b639a71417a544365cf55","acc1569b8c742717baa9e056feaea0fe4cb6e0f318a8c2fc0cecbea80b6325ea","b06fb080c3b703b6a812bd2a1e204f73bf36f9a2539019482ca319df25dbeb37","81b412d831d14f32453219f548442d40d509f3aafc2e3270dd4262908643a123","309df5a461c798982ce2d862e0119201f9a337fbd0b77110f44cc6ecea7fecc7","7a2ea76c696ae186c33a11cff7c9657bbf1de19b7612cbc980fb9c9525aa6ea3","07c53c86b1ba91a696db502a26e9ae81c1b8394d58110eda03dfab53b5013455","4a587762b1c8f0d554027cd85ad9effe7d92df353554099cdbb9090ce0309ff2","565c1faca2fdfeafbb32e32164c128119a285c9d256e5adf053d1d298c5b32c0","a385168a3f6ce0760c18d6531a2bd24bea72b4469bcf96bcd5d7a2b6ac429bf8","36fbcb425af96630402cd9aebfc08bd7c20ff57cd61b89d4e2ef5f74c3f4d547","ea58f8bcd2cd9f67e1af132f576f452eced2ee44e4e5d0efd71f20b85ea0fee2","0466d16f29c96611621fd2f0323c79461fac93df30352370db019735ba9032f8","b3e30a50e14f79a0846c4276e97446dd76103359593efc5ed616c3f7f9bb7611","d3f2ba6bef5593f1af25113af1573affc26216393bbf73100d590c9bd4bfe01c"]],["124-90086-10234","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90086-10234.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32329577.pdf",["2c1d9f4c4fdf157aff9ab7680f43064b3a3840783fcb78488f510442ce963ec6","2de0079105449287f4f9b47db1987e4b15899cc8bc23b3414cc6957d6b709702","cf34c02c94cf7bfa57c2ca23d09d6fdc6143cfc0cd6204e73659d1e707ca112f","bfc15bf570aed29c0bafafe6d90b0b8b75a0aa78c1fd52b5a367101f5128d388","5d6be8f0b3f1628e9be2698dee9383767fc40082a573c6d944ae88e1348c8331","7bcf348366e3cb1d11757e22ef2631e9094f59b84fc0aecdbb5b0ce829d1cb79","1fc85d2b90b3a4b4f01aa7061302793c9022960aa02829d5221c9885b427ea0f","815244ac65c7b5351db842c4c281ddc3735e86568e78d5c36c7212a6fca92dee","8104ed67ba9bf1bdd19517a40db08f6ce57a129d154a95fa1e8340e41171578f","ce9429290accd7fed3d8488cf9b36ee7c4804d72610a0aa9f1baf475ece5d80c","b63a728c310e46a5ca0b938d9360c7f62d7d891e4e84aba4935adcbb1b447137","245110d79c9b9da2be1f4aaa5ca334155f1b2a3a6c61c2ec7075ced43e70ebf5","e6f1ec1a7acde5c13a114756d2326a4af2c6273e2ffc0ab002ac53b09416ef91","41a3efc3b63a8ff858d66fb429636f6666d4f3374b07bec38abd16fb35b1dfba","74396cfc5bb84348759a99da313041a613efad1eba3aa45af364f7cfb4f246be","de343fd41f9194d7da82a17f8856b8621b26ab65b81a31b81c3aaac75c157dbd","ad313f728d6cd1af4aaed5c855628de9bfd8bff59a13282cc49a76975f281a23","9075d824b22f6fac7f8a6d8ba004498fcddbf47d1949eebce1303f0e469a6c59","f63d604f21d3c6fb155cfb247f8dee4dd28e0bfbc0f259485174faed461b7983","619f4abffa07636ffbb9a2463a40363412a5cfe8b93630064b0b60cf82f12a99","7178f80ffecb88c6d17be49f3c21a5b4b89c0f6de6199a14e5781d227b1b90e7","94e64e611f4d51262bec9b40e375534150d29df2cf2f9cd7b57542de7c66ed39","57a2b4b4ee4be948f83a47dce04f33754c36b752d7b893ba4e805c54f48b5325","44c9ef3c93c7575a92b80af703f6279d839ae913641d1b52630f700e50c3bd78","0f8db8d94b79099ed699cde6c7e4aa0825ff07ba5fa27c736353b41c24b63734","a36efbfcce5ee33680ac1043d9c340dd5ec044112b51cd005f9135476dbf6b54","0540c195586c47dd3c6d05b1b7ac90420e31625965cc8f947cb8903ee8593889","56a43187cec3147c25271b97baf639418c21df7fff1c5e1e1de5ddb8cdaf7c59"]]];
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
 assert.equal(count,56);
 await page.goto('about:blank');
 await pause(65000);
 for(const [term,id,chunk] of [['BOOTLEGGERS',checks[0][0],8],['PAVILIONS',checks[1][0],4]]){
   await open('/search?q='+term+'&mode=mention');
   const result=page.locator('a[href*="/document/'+id+'?chunk='+chunk+'#chunk-'+chunk+'"]').first();
   await result.waitFor();
   console.log('Search result found',await result.getAttribute('href'));
 }
}finally{await browser.close();}