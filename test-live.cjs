const {chromium}=require("playwright-core");
const assert=require("node:assert/strict");
const project=require("./web-config.json").projectId;
(async()=>{
 const browser=await chromium.launch({channel:"chrome",headless:true});
 try{
  const page=await browser.newPage();
  page.on("pageerror",err=>console.error(err.message));
  page.on("console",m=>{if(m.type()==="error")console.log(m.text().slice(0,180))});
  const url="https://"+project+".web.app/";
  await page.goto(url);
  assert.equal(await page.locator("#form").count(),0);
  for(const name of ["studio.js","playable.js","public/index.html",".studio-project"]){
    const response=await fetch(url+name);
    assert.equal(response.status,404,name);
  }
  for(const doc of ["private/editor","users/unknown"]){
    const r=await fetch("https://firestore.googleapis.com/v1/projects/"+project+"/databases/(default)/documents/"+doc);
    assert.equal(r.status,403);
  }
  const popup=page.waitForEvent("popup",{timeout:10000});
  await page.click("#google");
  const google=await popup;
  await google.waitForURL("https://accounts.google.com/**",{timeout:12000,waitUntil:"commit"});
  console.log("Public access blocked. Google account chooser reached.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
