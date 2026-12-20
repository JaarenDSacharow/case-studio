const {readFileSync,existsSync}=require("node:fs");
const path=require("node:path");
const project=require("./web-config.json").projectId;
if(project!=="fog-case-studio-5dc38531" || readFileSync(".studio-project","utf8").trim()!==project)throw Error("Unexpected target");
const root="projects/"+project;
const db=root+"/databases/(default)/documents";
const accounts=["jaarensacharow@gmail.com","aaronredacted0013@gmail.com"];
async function main(){
  const bin=process.env.PATH.split(path.delimiter).find(dir=>existsSync(path.join(dir,"../firebase-tools/lib/auth.js")));
  const auth=require(path.resolve(bin,"../firebase-tools/lib/auth.js"));
  const account=auth.getGlobalDefaultAccount();
  if(account.user.email!==accounts[0])throw Error("Unexpected CLI account");
  const token=await auth.getAccessToken(account.tokens.refresh_token,["https://www.googleapis.com/auth/cloud-platform"]);
  async function api(service,route,body){
    const res=await fetch("https://"+service+".googleapis.com/v1/"+route,{
      method:body?"POST":"GET",headers:{Authorization:"Bearer "+token.access_token,"Content-Type":"application/json"},
      body:JSON.stringify(body)
    });
    const result=await res.json();
    if(!res.ok)throw Error(res.status+" "+result.error.message);
    return result;
  }
  const fs=(route,body)=>api("firestore",db+route,body);
  const users=async()=>((await fs("/users")).documents||[]).map(d=>d.name.split("/").pop()).sort();
  if(process.argv[2]==="inspect"){
    console.log(await fs(":listCollectionIds",{}),await users());
    const release=await api("firebaserules",root+"/releases/cloud.firestore");
    console.log((await api("firebaserules",release.rulesetName)).source.files);
    const provider=await api("identitytoolkit","../admin/v2/"+root+"/defaultSupportedIdpConfigs/google.com");
    console.log("Google enabled",provider.enabled);
    return;
  }
  if(process.argv[2]==="seed"){
    await fs(":commit",{writes:accounts.map(email=>({
      update:{name:db+"/users/"+email,fields:{enabled:{booleanValue:true}}},currentDocument:{exists:false}
    }))});
    console.log(await users());
    return;
  }
  if(process.argv[2]!=="publish" || JSON.stringify(await users())!==JSON.stringify([...accounts].sort()))throw Error("Check users");
  const read=file=>readFileSync("public/"+file,"utf8");
  const html=read("index.html").split("<body>")[1].split("</body>")[0];
  const source=read("playable.js")+"\n"+read("studio.js")+"\n"+readFileSync("library.js","utf8");
  await fs(":commit",{writes:[{update:{name:db+"/private/editor",fields:{
    html:{stringValue:html},source:{stringValue:source}
  }}}]});
  console.log("Published private editor");
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
