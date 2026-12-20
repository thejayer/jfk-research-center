import {chromium} from 'playwright-core';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const checks=[["124-90039-10004","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90039-10004.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32325912.pdf",["a93265fc93b9c7f38ab9378b258f7564c2de05be5efe14796ebc492aa84e22e0","65f6c29107cfe8bb77a9105393c640931438e91915cbabb61d3fd8fa87a6f9d5"]],["124-90055-10019","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90055-10019.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32326427.pdf",["627bb95ce32553d7ce0fdbe4b26f92d29f07b480564972b7158fc311b1ab4bf1","cec7d6ae080dd994653fd89911cf80ab22958bf765b94aab13466581e398cd5b","1b52af93e7a26f33c1a4e6617f046d9c90c0db373a630331e822612cb9482e71"]],["124-90055-10279","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90055-10279.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32326687.pdf",["7caf886e6d50ee4a39919ec2beeae47f56f66e8d9ceaecee460d5278db150d9a","1eb6888afa6444ef9217829543a5f9dd2becf4ce851f963d84d9e04a3dde0ad7"]],["124-90086-10240","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90086-10240.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32329583.pdf",["d802744c3c4fa752f604bc31a14159843626118b3e5a83c321c3539f0a121031","8a900eb7cd3dcd7384143ec6dd2ddaaba78ea331131a6705b521e5731d7ac14c","5a83709ffd187f43c7edf5d3ddeac15b765b8a212a4e1f495b7dd037e652e4b8"]],["124-90086-10241","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90086-10241.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32329584.pdf",["edfbbf4568765a0a2555684926f76323c2f14b03a55a424762e0663d5329fe7a","4c70565534e0b281ceb502b56b3c891b952cdfe6c621d23ac3301bca08401646"]],["124-90104-10087","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90104-10087.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32332789.pdf",["503e62f3f0cedb072c96b5288bbed6b677ed78513b8a6de208bc0e907c2fe01d","f1960a55a664acf96316fb4542cbc21698531ffbec4cddf2fd74537c619a03b1","d0755935d9f352a1d4cf44f26e07ce0a4ceb876d2ea022cf1c9ab0dafe30ee59"]],["124-90137-10052","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90137-10052.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32337286.pdf",["c35a472fe0a0e796bd0862e9239160d6cfbda6dbc2a531c8e9f1a6f86e49882c","d504d16b8602f526b4f84f19875f8089df07cb908448f60d6b859dd60fbc321c"]],["124-90141-10015","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90141-10015.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32338219.pdf",["76edf7f8df653e8091a63f96f72024cf29123145cf12bf8dac1fe14ea55ad312","13d41b4ac2c1b7aed90e585ac771e3548c7f35e0b02228f0bcf4170c9815b791"]],["124-90141-10027","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90141-10027.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32338231.pdf",["0301a3dccdc8452fcb8a6615122496a6e1d146ee7f458f1df144ff26cf84713c","48b162f3467d4048bcf80e1b5d6da1db6a02782e77ed34d61e1a910ae01fc9e3","f136cb0f4d22110c8b9a38976293cbb91105f102d467f55e21337421dc1d87ca"]],["124-90146-10081","https://www.archives.gov/files/research/jfk/releases/2025/0318/124-90146-10081.PDF","https://www.archives.gov/files/research/jfk/releases/2022/docid-32339249.pdf",["6454ceacd3bec0ba7c9d783ff9aacee52d3d1f059f81bfd3243ff53d30220ea0","38bcbab1e5840733cba7e86a9050f6d548d8c091c660c000ea77857cada23217","e0bc20c8539e703b2976d8b41334e47d1dbc23efd92869dd42bd928285f0df88"]]];
const base="https://researchjfk.ai";
const browser=await chromium.launch({channel:'chrome'});
try {
 const page=await browser.newPage();
 page.setDefaultTimeout(15000);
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
     if(id!==checks[0][0])await pause(15500);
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
     await button('Previous').click();
     await validate(0);
     for(let n=1;n<expected.length;n++){await button('Next').click();await validate(n);}
     count+=expected.length;
     console.log(id,'verified',expected.length,'pages and two source URLs');
   }catch(err){console.error(id,String(err.message).slice(0,240));process.exitCode=1;}
 }
 console.log('Verified pages',count);
 await pause(15500);
 await open('/search?q=Spellmeyer&mode=mention');
 const result=page.locator('a[href*="/document/124-90137-10052"]').first();
 await result.waitFor();
 console.log('Search result found',await result.getAttribute('href'));
}finally{await browser.close();}