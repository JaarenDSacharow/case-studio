const {execFileSync}=require("node:child_process");
const fs=require("node:fs");
const path=require("node:path");
function command(...args){
  const options={cwd:__dirname,stdio:"inherit"};
  if(process.platform==="win32")execFileSync("cmd.exe",["/d","/c",args.join(" ")],options);
  else execFileSync(args[0],args,options);
}
function run(argv,cli=command,dir=__dirname){
  const project=require("./web-config.json").projectId;
  if(project!=="fog-case-studio-5dc38531"||fs.readFileSync(path.join(dir,".studio-project"),"utf8").trim()!==project)
    throw Error("Unexpected Case Studio project");
  const firebase=(...args)=>cli("npx","-y","firebase-tools@latest",...args,"--project",project,"--non-interactive");
  if(argv.length!==1||!["--check","--deploy"].includes(argv[0]))throw Error("Use --check or --deploy");
  firebase("login:list");
  if(argv[0]==="--check")return firebase("hosting:sites:list");
  const config=JSON.parse(fs.readFileSync(path.join(dir,"firebase.json"),"utf8"));
  const folder=path.join(dir,"hosted");
  const allowed=["hotel.svg","index.html","login.css","login.js","seal.svg","studio.css"];
  if(config.hosting?.public!=="hosted"||config.hosting.site||config.hosting.target||
    fs.lstatSync(folder).isSymbolicLink())throw Error("Check Hosting target");
  cli("node","build.cjs");
  if(fs.readdirSync(folder).length!==allowed.length||!allowed.every(file=>fs.lstatSync(path.join(folder,file)).isFile()))
    throw Error("Unexpected hosted files");
  firebase("deploy","--only","firestore:rules");
  cli("npx","-y","--package=firebase-tools@16.0.1","node","admin.cjs","publish");
  firebase("deploy","--only","hosting");
}
if(require.main===module)run(process.argv.slice(2));
module.exports=run;
