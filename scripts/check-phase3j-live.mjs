import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["104-10130-10081","https://www.archives.gov/files/research/jfk/releases/2025/0318/104-10130-10081.PDF","https://www.archives.gov/files/research/jfk/releases/2022/104-10130-10081.pdf",["8de672de9bc3694742d6fe5912582c5ec71af189d27c8922f60e64201fc7e126","66ef1146255bb67dfdd2c2e70e87bf2856e526f0ce0e39f717047653a3893d23","4b87d0d0f8eed70662d07e151483666e58bf9e1e95a1e511f271a3b2186e0a33","e3ae6a0b727358f143de7d888cc5eed2c0ffd6694531b1a0d5791f1943fadd82","3d7e23e5cf9bb7afc8a454f2ef39f42506fe770bbb175d0abc724d236ef009b0","3441fd2913fe0de34c2ca286e072978d632bbac41ff29bbdf29628683e8feb8e","6c35a9b78efeefddda5a88b8e73c303900998b87a43c4bc689af28e240d354c4","5e476f7be919b5ef8854859c0061c14ab389abda442c3f1ea5db1a1ab0cc065d","1eef1fe800d6039c15ad57e0f91a9d88a00e155ae18a930e2011e348dad653bd","247ad9e3373cb15f00b13758470357bca507a8602088731dac96b628b66f7885"]],["124-10271-10050","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10271-10050.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32198709.pdf",["e8f0321c7313b0842eaf0479b170c53347a867b873e4b298e524d734bfd2a855","6cba18c5075ad89f6b4057070123c1bd3ebb0406f812875bec9eefae77a42bea","5d30619fda1ceeccf790d6eb7dbe73bc04f5dc5d4fd820427c5740ed222a32e8","ffc86f0da1eca4a659b8cb044be178c176e3aebde26b082d1c822d9ec0570400","1c15cf37a75a6d07643d4e3c7c35c60d71d9214b35f0c999ff81060a9b3d1502","ce8f16a7f257e00eab9a8640696b2e113893646595715fc283af5f053990fc06","f73b312bcd7ed7c6d9355a98e435355c880e2b761f00712da93356c08968c322","07b84e480e301dc2fe42093f49b3ac2647cdc7d54bd6ff09517429e6abf3199d","c09b1068de83a8b87c161190d0915f347c638caa2e0a2348df7c3da2ca6edfad","cae5e371ce41ea97e51e37d09326523fc4c93bf7becbf1a3739c5fb122adcd7a","e3ab4ce03338f63ec5e8e211a4be9ccc9f6ee3f5435881aa74128c72211bbd7d"]],["194-10005-10031","https://www.archives.gov/files/research/jfk/releases/2025/0318/194-10005-10031.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-34517440.pdf",["e1cba9133c726eef098bfd062acb72b8985754b116b13afd4bdd10e6f05c80d5","7f2674d5fac1019878a3368ea754cda9f1692115b1be0653e5a04f47a6c5948f","93f62e41aab91fae6f2c3522fc68492182f3223c8e26169508588c64d6e4cb63","f3127604e47df0783e8ea2a77307303a6b1ba2fcd54f830a3678a4eb5e403b6c","a8e3d9721e37db2a7c269be77099dd3dcd42a5b30f155d2243451339cd7eac6d","40622e6d378795b631d970a94d8f59ca009cc96f1ce31449e0e5ddd5fd9a5f65","5605a96bd0351680ffbd9ee97fef8780d3982d3c615fe41975a3f9b46ade4e82","7dc23d8b8a46009f12f5dadba74e481e70ec97e4a56127926ff6f37d3c96db31","b6891ecd7b571463a4617d163963baf2e67696df34a8dbfd0ce6c1d393cbca6b","e63be6059fc5d5e021880a92f92d01b1a6b747052cc4eb8b2b53e40afdf7f39f","ac0df6de9fef8eb18da8c30c7e22e06520a96d50bf5c70618dcbe405a264c63d"]],["124-10203-10196","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-10203-10196.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32576742.pdf",["3d91bb2a61b0cbaeb9e7239666e40bd13cb2f467c7576f6b108f852190ef6b23","6a206606afcb313e8dfb453f8f5f8dcfad1b223ff81047b1c1cf818b79cba8a3","fb09a244d3261d241dfb60823883c704116cf00213ee34610ce4ebd8dd4fd0ba","d5ce8c84998a69e4c91d16b0b353809041abea6fc9d46c97d49761d9a9673a6d","e45eedfb8b0843951b089eaabc87a4c31ceb4e0b60a5b4fc5cec9561bd1740ae","a90b490640dfc1f9053dd498a3b4c94da2bae7d7845f89f1e15f0bc6b0bd9503","73df1d860ce2aa54a0ef6a86a8c11aae62a9f345131d9b1f70588ff0d2529262","b90c5ba952d64aa2451a9bbdd1bbc648b1562a119a705aaec0df07466ae3e2c7","affa70bfbe40eefb177be33b5a8c344b647b537a9c761c62035fed97737ecde1","74350c111eb7745b883bf0a8d976aa612d0da2aa0f667e6564f7f846c02d41da","b0555ab95a21d4c3d771639b74820ad6ff1ecf99b29e06506e21074ea286d9f3","657b0d53cad065c5d27df8cb3ffe4555878951b0bc2dae594500a06be90c6267"]]];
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
 // The other two records passed in run 50665118924.
 for(const [id,pdf,old,expected] of [checks[0],checks[3]]){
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
     for(let n=1;n<expected.length;n++){
       if(n===4 || n===8) await pause(65000);
       await button('Next').click();await validate(n);
     }
     count+=expected.length;
     console.log(id,'verified',expected.length,'pages, three citation formats and two source URLs');
   }catch(err){console.error(id,String(err.message).slice(0,240));process.exitCode=1;}
 }
 console.log('Verified pages',count);
 assert.equal(count,22);
 await page.goto('about:blank');
 await pause(65000);
 await open('/search?q=SCIARRA&mode=mention');
 const result=page.locator('a[href*="/document/124-10203-10196"]').first();
 await result.waitFor();
 console.log('Search result found',await result.getAttribute('href'));
}finally{await browser.close();}