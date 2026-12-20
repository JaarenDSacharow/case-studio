// Substitute only the Google identity in an isolated Chrome test. Use the real Firestore emulator.
const {chromium}=require("playwright-core");
const {readFileSync:read}=require("node:fs");
const {buildSync}=require("esbuild");
const assert=require("node:assert/strict");
(async()=>{
 const host=process.env.FIRESTORE_EMULATOR_HOST;
 assert.match(host,/^127\.0\.0\.1:\d+$/);
 const projectId="demo-case-studio";
 const docs="http://"+host+"/v1/projects/"+projectId+"/databases/(default)/documents/";
 const put=async(path,fields)=>{
   const r=await fetch(docs+path,{method:"PATCH",headers:{Authorization:"Bearer owner","Content-Type":"application/json"},body:JSON.stringify({fields})});
   assert.equal(r.status,200);
 };
 const email="jaarensacharow@gmail.com";
 const second="aaronredacted0013@gmail.com";
 await put("users/"+second,{enabled:{booleanValue:true}});
 await put("users/"+email,{enabled:{booleanValue:true}});
 await put("private/editor",{html:{stringValue:read("public/index.html","utf8").split("<body>")[1].split("</body>")[0]},
 source:{stringValue:require("./editor-source.cjs").editorSource(__dirname,{gated:false})}});
 const input=read("login.js","utf8").replace(/^import .*from "firebase\/auth";/m,`
 import {connectFirestoreEmulator} from "firebase/firestore";
 let cb;
 const initializeAuth=()=>({}),browserSessionPersistence=null,browserPopupRedirectResolver=null;
 class GoogleAuthProvider{setCustomParameters(){}}
 function onAuthStateChanged(a,f){cb=f;f(null)}
 async function signOut(a){a.currentUser=null;cb(null)}
 async function signInWithPopup(a){
  const email=location.search==="?second"?${JSON.stringify(second)}:location.search?"other@example.com":${JSON.stringify(email)};
  connectFirestoreEmulator(db,"127.0.0.1",${host.split(":")[1]},{mockUserToken:{sub:email,email,email_verified:true,firebase:{sign_in_provider:"google.com"}}});
  cb(a.currentUser={email,uid:email});
 }`).replace("initializeApp(config)",'initializeApp({projectId:"demo-case-studio"})');
 const js=buildSync({stdin:{contents:input,resolveDir:__dirname},bundle:true,write:false}).outputFiles[0].text;
 const browser=await chromium.launch({channel:"chrome"});
 try{
  const page=await browser.newPage();
  page.setDefaultTimeout(12000);page.on("console",m=>console.log(m.text().slice(0,260)));
  page.on("pageerror",e=>console.log(e.message));
  await page.route("http://127.0.0.1:8080/**",route=>{
   if(/\/(google\.firestore\.|v1\/)/.test(route.request().url()))return route.continue();const file=new URL(route.request().url()).pathname.slice(1)||"index.html";
   if(file==="login.js")return route.fulfill({body:js,contentType:"text/javascript"});
   return route.fulfill({path:"hosted/"+file});
  });
  await page.goto("http://127.0.0.1:8080/?other");
  await page.click("#google");
  await page.getByText(/Access denied/).waitFor().catch(async e=>{console.log(await page.locator("body").innerText());throw e});
  assert.equal(await page.locator("#form").count(),0);
  await page.goto("http://127.0.0.1:8080/");
  await page.click("#google");
  await page.locator("#killer option").first().waitFor({state:"attached"});
  // Molly's tutorial (school-info-app openspec change molly-gamedev-tutorials): every target is on
  // the page, the tour walks each block to its question, a question reaches molly_help and Molly's
  // answer shows, the offline note follows the heartbeat, Escape closes, and nothing is saved.
  {
   const script=JSON.parse(read("tutorial.json","utf8"));
   const CHECK="Anything you need to ask about this so far before we continue?";
   const missing=[];
   page.on("console",m=>{if(m.text().startsWith("tutorial target not shown"))missing.push(m.text())});
   assert.deepEqual(await page.evaluate(s=>window.MollyTutorial.validateScript(s,document),script),[]);
   await page.click("#tutorial");
   const panel=page.locator(".mt-panel"),text=()=>panel.locator(".mt-text").innerText();
   for(const [bi,b] of script.blocks.entries()){
    for(const s of b.steps){
     assert.equal(await text(),s.text,"step "+s.id);
     if(s.id==="brief-people"){await page.waitForTimeout(500);await page.screenshot({path:"tutorial-step.png"})}
     await panel.getByRole("button",{name:"Next"}).click();
    }
    assert.equal(await text(),CHECK);
    if(bi===0){
     await panel.locator(".mt-offline").waitFor({state:"visible"});
     await panel.locator("textarea").fill("What should a case ID look like?");
     await panel.getByRole("button",{name:"Send"}).click();
     await panel.locator(".mt-wait").waitFor();
     let asked=[];
     for(let i=0;i<50&&!asked.length;i++){
      const list=await (await fetch(docs+"molly_help",{headers:{Authorization:"Bearer owner"}})).json();
      asked=(list.documents||[]).filter(d=>d.fields.role.stringValue==="member");
      if(!asked.length)await page.waitForTimeout(100);
     }
     assert.equal(asked.length,1);
     assert.equal(asked[0].fields.uid.stringValue,email);
     assert.equal(asked[0].fields.status.stringValue,"pending");
     const id=asked[0].name.split("/").pop();
     await put("molly_help/"+id+"-a",{role:{stringValue:"molly"},tool:{stringValue:"fog"},uid:{stringValue:email},
      conversation_id:asked[0].fields.conversation_id,text:{stringValue:"Use case_ and two digits, like case_02."},
      reply_to:{stringValue:id},kind:{stringValue:"answer"},created_at:{timestampValue:new Date().toISOString()}});
     await put("molly_help_status/bridge",{at:{timestampValue:new Date().toISOString()}});
     await panel.locator(".mt-molly").getByText("Use case_ and two digits, like case_02.").waitFor();
     await panel.locator(".mt-offline").waitFor({state:"hidden"});
     await page.screenshot({path:"tutorial.png"});
    }
    await panel.getByRole("button",{name:bi+1<script.blocks.length?"Continue":"Finish"}).click();
   }
   await panel.getByText("That's the whole tour.",{exact:false}).waitFor();
   await page.keyboard.press("Escape");
   assert.equal(await page.locator(".mt-panel,.mt-spot").count(),0);
   assert.deepEqual(missing,[]);
   assert.equal(await page.locator("#count").innerText(),"0");
   console.log("Tutorial walk, checkpoint question and answer, offline note and escape passed");
  }
  page.on("dialog",d=>d.accept());
  const data=require("../fog-over-the-commons/data/cases/case_01.json");
  await page.fill("#title",data.title);
  await page.fill("#motivation","Test motivation");
  for(const key of ["killer","victim","weapon_used","murder_location","correct_motive"])await page.selectOption("#"+key,data[key]);
  await page.click("#save");
  await page.waitForFunction(()=>document.querySelector("#count").textContent==="1");
  await page.goto("http://127.0.0.1:8080/?second");
  await page.click("#google");
  await page.waitForFunction(()=>document.querySelector("#count")?.textContent==="1");
  assert.equal(await page.inputValue("#title"),data.title);
  assert.equal(await page.innerText("#generate"),"Request generation");
  await page.click("#generate");
  await page.getByText("Awaiting owner approval",{exact:true}).waitFor();
  const {request,processOne}=require("./worker.cjs");
  const api=(route,body)=>request("http://"+host,projectId,"owner",route,body);
  const mock=brief=>JSON.stringify({...data,case_id:brief.case_id});
  assert.equal(await processOne(api,mock),false);
  await page.goto("http://127.0.0.1:8080/");
  await page.click("#google");
  await page.getByText("Approve & generate",{exact:true}).waitFor();
  assert.equal(await page.inputValue("#motivation"),"Test motivation");
  await page.click("#generate");
  await page.getByText("Generate with my subscription",{exact:true}).click();
  await page.waitForFunction(()=>document.querySelector("#status").textContent.includes("Queued"));
  assert.equal(await processOne(api,mock),true);
  assert.equal(await processOne(api,mock),false);
  await page.goto("http://127.0.0.1:8080/?second");
  await page.click("#google");
  await page.waitForSelector("#section");
  await page.selectOption("#section","phone_calls");
  await page.selectOption("#record","1");
  for(const name of ["Hash","Kilt","Nux","Anonymous","Gore"])await page.selectOption("[data-field=from]",name);
  await page.click("#save");
  await page.waitForFunction(()=>document.querySelector("#status").textContent.startsWith("Saved"));
  await page.goto("http://127.0.0.1:8080/");
  await page.click("#google");
  await page.click("#archive");
  await page.click(".item button");
  const download=page.waitForEvent("download");
  await page.click("#download");
  const file=await download;
  assert.equal(file.suggestedFilename(),"case_02.json");
  data.phone_calls[1].from="Gore";
  assert.deepEqual(JSON.parse(read(await file.path(),"utf8")),{...data,case_id:"case_02"});
  console.log("Firestore round trip, mock generation, edit and full export passed");
  await page.getByText("Sign out",{exact:true}).click();
  await page.waitForSelector("#google:enabled");
  assert.equal(await page.locator("#form").count(),0);
  await page.click("#google");
  await page.waitForSelector("#form");
  await put("users/"+email,{enabled:{booleanValue:false}});
  await page.waitForSelector("#google:enabled");
  assert.equal(await page.locator("#form").count(),0);
  console.log("Denied account, editor load, sign-out and revocation passed");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});




