const {initializeTestEnvironment,assertSucceeds,assertFails}=require("@firebase/rules-unit-testing");
const {doc,getDoc,setDoc,getDocs,collection,serverTimestamp}=require("firebase/firestore");
const emails=["jaarensacharow@gmail.com","aaronredacted0013@gmail.com"];
(async()=>{
 const env=await initializeTestEnvironment({projectId:"demo-case-studio",firestore:{rules:require("fs").readFileSync("firestore.rules","utf8")}});
 const login=(email,verified=true,provider="google.com")=>env.authenticatedContext(email,{email,email_verified:verified,firebase:{sign_in_provider:provider}}).firestore();
 const read=db=>getDoc(doc(db,"private/editor"));
 const enable=(email,enabled)=>env.withSecurityRulesDisabled(ctx=>setDoc(doc(ctx.firestore(),"users",email),{enabled}));
 try{
  await env.clearFirestore();
  await assertFails(read(env.unauthenticatedContext().firestore()));
  for(const email of emails){
   const db=login(email);
   await assertFails(read(db));
   await enable(email,true);
   await assertSucceeds(read(db));
   const ref=doc(collection(db,"cases"));
   const entry={state:"saved",original:"{}",payload:"{}",revision:1,message:"",saved:serverTimestamp()};
   await assertSucceeds(setDoc(ref,entry));
   await assertFails(setDoc(ref,entry));
   await assertFails(setDoc(ref,{...entry,revision:2,state:"running"}));
   await assertFails(setDoc(ref,{...entry,revision:2,state:"queued",original:"different"}));
   await assertFails(setDoc(doc(collection(login(email,false),"cases")),{...entry,state:"queued"}));
   await assertFails(setDoc(doc(collection(login(email,true,"password"),"cases")),{...entry,state:"queued"}));
   await assertSucceeds(getDocs(collection(db,"cases")));
   await (email===emails[0]?assertSucceeds:assertFails)(setDoc(ref,{...entry,revision:2,state:"queued"}));
   await assertSucceeds(getDoc(doc(db,"users",email)));
   await assertFails(getDoc(doc(db,"users",emails.find(other=>other!==email))));
   await assertFails(getDocs(collection(db,"users")));
   await assertFails(getDocs(collection(db,"private")));
   await assertFails(setDoc(doc(db,"private/editor"),{}));
   await assertFails(setDoc(doc(db,"users",email),{enabled:true}));
   await assertFails(read(login(email,false)));
   await assertFails(read(login(email,true,"password")));
   await enable(email,false);
   await assertFails(setDoc(doc(collection(db,"cases")),{...entry,state:"queued"}));
   await assertFails(getDoc(ref));
   await assertFails(setDoc(doc(collection(db,"cases")),entry));
   await assertFails(read(db));
  }
  await enable("other@example.com",true);
  for(const address of emails)await enable(address,true);
  const ref=doc(collection(login(emails[1]),"cases"));
  const ownerRef=doc(login(emails[0]),"cases",ref.id);
  const request={state:"requested",original:"{}",payload:"{}",revision:1,message:"",saved:serverTimestamp()};
  await assertSucceeds(setDoc(ref,request));
  const approved={...request,revision:2,state:"queued"};
  await assertFails(setDoc(ref,approved));
  await assertFails(setDoc(ownerRef,{...approved,payload:"other",original:"other"}));
  await assertSucceeds(setDoc(ownerRef,approved));
  await assertFails(setDoc(ref,{...request,revision:3,state:"saved"}));
  await assertSucceeds(setDoc(ownerRef,{...request,revision:3,state:"saved"}));
  await assertFails(setDoc(doc(collection(login("other@example.com"),"cases")),{
    state:"queued",original:"{}",payload:"{}",revision:1,message:"",saved:serverTimestamp()
  }));
  await assertFails(read(login("other@example.com")));
  console.log("Access checks passed");
 }finally{await env.cleanup()}
})().catch(e=>{console.error(e);process.exitCode=1});
