// Outbound only. Firestore supplies data, never commands, paths or model settings.
const {readFileSync}=require("node:fs");
const {setTimeout:sleep}=require("node:timers/promises");
const {generate,check}=require("./generation.cjs");
const project="fog-case-studio-5dc38531";
const owner="jaarensacharow@gmail.com";
const root=id=>"projects/"+id+"/databases/(default)/documents";
const str=stringValue=>({stringValue});
function live(){
 if(readFileSync(__dirname+"/.studio-project","utf8").trim()!==project)throw Error("Unexpected target");
 const auth=require("./node_modules/firebase-tools/lib/auth.js");
 return async(route,body)=>{
  const account=auth.getGlobalDefaultAccount();
  if(account?.user.email!==owner)throw Error("Check CLI login");
  const token=await auth.getAccessToken(account.tokens.refresh_token,["https://www.googleapis.com/auth/cloud-platform"]);
  return request("https://firestore.googleapis.com",project,token.access_token,route,body);
 };
}
async function request(host,id,token,route,body){
 const r=await fetch(host+"/v1/"+root(id)+route,{
  method:body?"POST":"GET",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},
  body:JSON.stringify(body),signal:AbortSignal.timeout(20000)
 });
 if(!r.ok)throw Error("Firestore "+r.status);
 return r.json();
}
async function processOne(api,runner){
 const rows=await api(":runQuery",{structuredQuery:{from:[{collectionId:"cases"}],
  where:{fieldFilter:{field:{fieldPath:"state"},op:"EQUAL",value:str("queued")}},limit:1}});
 const doc=rows.find(r=>r.document)?.document;
 if(!doc)return false;
 if(!(await api("/users/"+owner)).fields?.enabled?.booleanValue)return false;
 const {name,fields}=doc;
 let stamp=doc.updateTime;
 async function update(state,message="",payload=fields.payload.stringValue){
  const revision=Number(fields.revision.integerValue)+1;
  const next={...fields,state:str(state),message:str(message),payload:str(payload),revision:{integerValue:String(revision)}};
  const result=await api(":commit",{writes:[{update:{name,fields:next},currentDocument:{updateTime:stamp},
   updateTransforms:[{fieldPath:"saved",setToServerValue:"REQUEST_TIME"}]}]});
  stamp=result.writeResults[0].updateTime;
  fields.revision=next.revision;
 }
 await update("running");
 let result;
 try{result=await generate(fields.payload.stringValue,runner)}
 catch(e){
  result={state:"failed",message:"No complete case returned. Check the brief and local Codex login or limits, then retry."};
  console.warn(new Date().toISOString(),"Generation failed",e.name);
 }
 // A cancellation, deletion or other intervening edit invalidates this write.
 for(let retry=0;;retry++){
  try{await update(result.state,result.message,result.payload);break}
  catch(e){
   if(retry>=3||/Firestore (400|404|409)/.test(e.message))throw e;
   await sleep(3000*(retry+1));
  }
 }
 console.log(new Date().toISOString(),result.state);
 return true;
}
async function start(){
 check();
 const api=live();
 if(!(await api("/users/"+owner)).fields?.enabled?.booleanValue)throw Error("Owner disabled");
 console.log(new Date().toISOString(),"Case Studio worker ready",process.pid);
 if(process.argv.includes("--check"))return;
 for(;;){
  try{if(await processOne(api))continue}
  catch(e){console.warn(new Date().toISOString(),/^Firestore \d+$/.test(e.message)?e.message:"Worker unavailable")}
  await sleep(20000);
 }
}
if(require.main===module)start().catch(e=>{console.error(e.message);process.exitCode=1});
module.exports={request,processOne};
