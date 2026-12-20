// Sent with the private editor, never included in standalone file mode.
if(!window.caseCloud)location.reload();
const cloud=window.caseCloud;
let revision=0, original="", busy=false, initialized=false, previousLocal=[];
const owner=cloud.email==="jaarensacharow@gmail.com";
const generate=button("Save & generate",()=>saveCloud(true));
generate.type="button";
generate.id="generate";
generate.className="primary";
const cancelJob=button("Cancel request",()=>{
  const question=findCase()?.state==="requested"?"Return this request to a saved brief without generating?":"Discard the pending result and keep this brief? An active model run may still finish.";
  if(confirm(question))saveCloud(false);
});
cancelJob.type="button";
const actions=document.querySelector(".bottom");
actions.insertBefore(generate,$("status"));
actions.insertBefore(cancelJob,$("status"));
const phase={saved:"Saved",queued:"Queued · waiting for this PC",running:"Generating…",failed:"Generation failed",ready:"Generated",review:"Needs review"};
phase.requested=owner?"Awaiting your review":"Awaiting owner approval";
const pending=item=>["requested","queued","running"].includes(item?.state);
const findCase=()=>drafts.find(d=>d.key===current);
function setActions(item){
  const review=item?.state==="requested";
  generate.hidden=!!game||(pending(item)&&!(owner&&review));
  generate.textContent=review?"Approve & generate":owner?"Save & generate":"Request generation";
  cancelJob.hidden=!pending(item)||(!owner&&!review);
  cancelJob.textContent=review&&owner?"Return to draft":"Cancel request";
  $("builder").inert=pending(item);
  $("save").disabled=pending(item);
}
function syncPanel(){
  const item=findCase();
  revision=item?.revision||0;
  original=item?.original||"";
  setActions(item);
  $("save").textContent=game?"Save changes":"Save brief";
  $("status").textContent=item?[phase[item.state],item.message].filter(Boolean).join(" · "):
    dirty?"Imported copy · save to share":"Shared with both editors. Saving alone uses no model.";
}
function failed(e){
  return e.message==="conflict"?"A newer version exists. Download your changes and reopen My cases.":
   "Couldn’t save. Check your connection or access. Your changes are still here.";
}
async function saveCloud(queue){
  if(busy||!initialized)return;
  const review=findCase()?.state==="requested";
  if(queue&&(game||(review&&!owner)||!ready()))return;
  const state=queue?(owner?"queued":"requested"):"saved";
  const payload=review?findCase().payload:JSON.stringify(documentData());
  if(queue&&review){
    const item=findCase();
    if(item.revision!==revision)return notify("Reopen this request in My cases before approving.");
    const summary=create("div"), request=JSON.parse(payload);
    for(const [label,value] of [["Case",request.case_id+" · "+request.title],...ids.map(id=>[fields[id][0],request.labels[id]+" ("+request[id]+")"]),["Author notes",request.motivation]]){
      summary.append(create("strong",label),create("p",value));
    }
    const details=create("details");
    details.append(create("summary","Full request JSON"),create("pre",JSON.stringify(request,null,2)));
    const approve=button("Generate with my subscription",()=>{
      modal.close();
      if(current!==item.key||findCase()?.revision!==item.revision||revision!==item.revision)return notify("Request changed. Review it again.");
      commitCase(payload,state);
    });
    approve.className="primary";
    show("Review generation request",summary,details,create("p","This sends the brief and project context to your local Codex worker. Both editors will see the generated case."),approve);
    return;
  }
  if(queue&&!confirm(owner?
    "Save this brief and generate a full case with your local Codex subscription?":
    "Save the brief and request the owner’s approval? Generation starts only after approval."))return;
  return commitCase(payload,state);
}
async function commitCase(payload,state){
  if(busy)return;
  if(new Blob([payload]).size>(game?800000:16000))return notify("Too large for this save. Download a backup.");
  busy=true;
  document.querySelector("main").inert=true;
  document.querySelector(".actions").inert=true;
  $("status").textContent="Saving…";
  try{
    const key=await cloud.write(current,revision,{payload,original:game?original:payload,state});
    current=key;
    revision++;
    dirty=false;
    if(findCase()?.revision>revision)load(findCase().brief,key);
    else if(findCase()?.revision===revision)syncPanel();
    else {
      if(!game)original=payload;
      setActions({state});
      $("status").textContent=phase[state];
    }
  }catch(e){$("status").textContent=failed(e)}
  finally{
    busy=false;
    document.querySelector("main").inert=false;
    document.querySelector(".actions").inert=false;
  }
}
function library(){
  const list=create("div");
  list.append(create("p","Shared library · Changes are visible to both invited accounts."));
  for(const item of drafts){
    const row=create("div");row.className="item";
    const open=button(item.brief.title||"Untitled case",()=>{
      if(!discard())return;
      modal.close();load(item.brief,item.key);
    });
    open.append(create("small",[item.brief.case_id,isPlayable(item.brief)?"Full case":"Brief",phase[item.state],item.saved.toDate().toLocaleString()].join(" · ")));
    row.append(open);
    if(item.original&&isPlayable(item.brief))row.append(button("Copy brief",()=>{
      if(discard()){modal.close();load(JSON.parse(item.original))}
    }));
    if(!pending(item))row.append(button("Delete",async()=>{
      if(!confirm("Delete this case for both editors?"))return;
      try{await cloud.write(item.key,item.revision,null);modal.close()}
      catch(e){alert(failed(e))}
    }));
    list.append(row);
  }
  if(!drafts.length)list.append(create("p","No cases yet. Save a brief or import a game JSON file."));
  if(previousLocal.length){
    list.append(create("h3","On this device"),create("p","Open a browser draft and save it to add a shared copy."));
    for(const item of previousLocal)list.append(button(item.brief.title||item.brief.case_id,()=>{
      if(discard()){modal.close();load(item.brief)}
    }));
  }
  show("My cases",list);
}
try{previousLocal=readStorage()}catch{}
$("save").onclick=()=>saveCloud(false);
$("archive").onclick=library;
document.querySelector("main").inert=true;
$("new").disabled=$("archive").disabled=true;
$("status").textContent="Loading shared cases…";
cloud.watch(records=>{
  const next=[];
  for(const item of records){
    try{
      const brief=JSON.parse(item.payload);
      if(!isPlayable(brief)&&!validBrief(brief))throw Error();
      next.push({...item,brief});
    }catch{notify("One invalid case could not be opened.")}
  }
  drafts=next.sort((a,b)=>b.saved.toMillis()-a.saved.toMillis());
  updateCount();
  const requests=drafts.filter(item=>item.state==="requested").length;
  if(owner&&requests)$("count").textContent=drafts.length+" · "+requests+" to review";
  if(!initialized){
    initialized=true;
    document.querySelector("main").inert=false;
    $("new").disabled=$("archive").disabled=false;
    load(drafts[0]?.brief,drafts[0]?.key);
  }else if(!busy&&current){
    const latest=findCase();
    if(!latest){
      current=null;revision=0;dirty=true;syncPanel();
      $("status").textContent="Deleted from the library. Save to create a copy.";
    }else if(latest.revision===revision&&!dirty)syncPanel();
    else if(latest.revision!==revision){
      if(dirty||modal.open&&["Edit full JSON","Review generation request"].includes($("modalTitle").textContent))
        $("status").textContent="New version available. Download your edits before reopening.";
      else load(latest.brief,latest.key);
    }
  }
  if(modal.open&&$("modalTitle").textContent==="My cases")library();
},()=>{$("status").textContent="Library unavailable. Check your connection and reload."});
