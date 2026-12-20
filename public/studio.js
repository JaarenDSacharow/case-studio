"use strict";
const $ = id => document.getElementById(id);
const cast = {agatha:"Agatha Donnelly", langstrom:"Dr. Elias Langstrom", marrow:"Prof. Helen Marrow", ritchie:"Anton Ritchie", flapper:"Boris Flapper"};
const options = list => Object.fromEntries(list.map(id=>[id,id.replaceAll("_"," ").replace(/\b\w/g,c=>c.toUpperCase())]));
const fields = {
  killer:["Killer",cast,"people"],
  victim:["Victim",cast,"people"],
  weapon_used:["Weapon",options(["service_pistol","poison_phial","ceremonial_dagger","broken_bottle"]),"crime"],
  murder_location:["Location",options(["lobby","conference_room","rooftop_garden","fitness_center","storage_closet"]),"crime"],
  correct_motive:["Motive category",options(["professional_rivalry","blackmail","financial_gain","jealousy"]),"motive"]
};
const storageKey = "fog.caseStudio.v1" + (document.body.dataset.account ? "." + document.body.dataset.account : "");
const kind = "fog-case-brief/v1";
const ids = Object.keys(fields);
const form = $("form");
const modal = $("modal");
const create = (name,text="")=>Object.assign(document.createElement(name),{textContent:text});
const slug = text=>text.normalize("NFKD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g,"_").replace(/^_+|_+$/g,"");
let drafts = [], current = null, dirty = false, timer, canSave = true;
function notify(message){
  clearTimeout(timer);
  $("toast").textContent=message;
  $("toast").hidden=false;
  timer=setTimeout(()=>$("toast").hidden=true,3800);
}
function show(title,...nodes){
  $("modalTitle").textContent=title;
  $("body").replaceChildren(...nodes);
  modal.showModal();
}
function button(label,action){
  const el=create("button",label);
  el.onclick=action;
  return el;
}
function readStorage(){
  const list=JSON.parse(localStorage.getItem(storageKey)||"[]");
  if(!Array.isArray(list) || !list.every(item=>validBrief(item.brief)||isPlayable(item.brief))) throw Error("Invalid archive");
  return list;
}
function updateCount(){ $("count").textContent=drafts.length; }
function validBrief(data){
  return data?.format===kind && typeof data.title==="string" && typeof data.motivation==="string" &&
    typeof data.case_id==="string" && ids.every(id=>typeof data[id]==="string" && typeof data.labels?.[id]==="string" &&
      (!data[id] || /^[a-z0-9_]+$/.test(data[id])));
}
for(const [id,[label,choices,section]] of Object.entries(fields)){
  const wrapper=create("div"), caption=create("label",label), select=create("select"), custom=create("input");
  select.id=id;
  select.required=true;
  select.add(new Option("Select "+label.toLowerCase(),""));
  for(const [value,text] of Object.entries(choices))select.add(new Option(text,value));
  select.add(new Option("＋ Custom…","custom"));
  custom.id=id+"Text";
  custom.placeholder="Enter "+label.toLowerCase();
  custom.setAttribute("aria-label","Custom "+label.toLowerCase());
  custom.maxLength=70;
  custom.hidden=custom.disabled=true;
  custom.required=true;
  caption.append(select);
  wrapper.append(caption,custom);
  $(section).append(wrapper);
  const row=create("div"), value=create("dd");
  value.id=id+"Value";
  row.append(create("dt",id==="correct_motive"?"Motive":label),value);
  $("summary").append(row);
}
function brief(){
  const data={format:kind,case_id:$("case_id").value.trim(),title:$("title").value.trim()};
  const labels={};
  for(const id of ids){
    const select=$(id), other=$(id+"Text");
    other.disabled=other.hidden=select.value!=="custom";
    const label=other.disabled ? fields[id][1][select.value]||"" : other.value.trim();
    labels[id]=label;
    const match=Object.keys(fields[id][1]).find(key=>slug(fields[id][1][key])===slug(label));
    data[id]=other.disabled ? select.value : match||slug(label);
  }
  return {...data,motivation:$("motivation").value.trim(),labels};
}
function documentData(){return game || brief();}
function changed(){
  dirty=true;
  $("status").textContent="Unsaved changes";
  render();
}
function render(){
  if(game)return renderCover();
  const data=brief();
  $("serial").textContent=data.case_id.replace("_"," ").toUpperCase();
  $("name").textContent=data.title||"Untitled case";
  $("excerpt").textContent=data.motivation;
  for(const id of ids){
    $(id+"Value").textContent=data.labels[id]||"—";
    const other=$(id+"Text");
    other.setCustomValidity(!other.disabled && (!data[id] || data[id]==="custom" ||
      (Object.hasOwn(fields[id][1],data[id]) && slug(data.labels[id])!==slug(fields[id][1][data[id]]))) ? "Use a unique name with letters or digits.":"");
  }
  for(const [a,b] of [["killer","victim"],["victim","killer"]]){
    for(const option of $(a).options)option.disabled=option.value!=="custom" && !!option.value && option.value===data[b];
  }
  $("victim").setCustomValidity(data.killer && data.killer===data.victim ? "Choose two different people.":"");
  for(const id of ["title","motivation"])$(id).setCustomValidity($(id).value&&!data[id]?"Enter some text.":"");
  $("case_id").setCustomValidity(/^case_0*[01]$/.test(data.case_id)?"Choose a number from 02 onwards. Case 01 is reserved.":"");
}
function load(data=null,key=null){
  current=key;
  game=isPlayable(data)?structuredClone(data):null;
  $("builder").hidden=!!game;
  $("editor").hidden=!game;
  for(const control of $("builder").querySelectorAll("input,select,textarea"))control.disabled=!!game;
  $("badge").textContent=game?"PLAYABLE CASE":"CASE BRIEF";
  document.querySelector("h1").textContent=game?"Case editor":"Case builder";
  $("controls").replaceChildren();
  form.reset();
  if(game)openEditor();
  let n=2;
  while(drafts.some(d=>Number(d.brief.case_id.slice(5))===n))n++;
  $("case_id").value=data?.case_id??"case_"+String(n).padStart(2,"0");
  $("title").value=data?.title||"";
  $("motivation").value=data?.motivation||"";
  if(!game)for(const id of ids){
    const known=data && Object.hasOwn(fields[id][1],data[id]);
    $(id).value=known?data[id]:data?.labels[id]?"custom":"";
    $(id+"Text").value=known?"":data?.labels[id]||"";
  }
  dirty=!!data&&!key;
  $("status").textContent=canSave?(key?"Saved in this browser.":dirty?"Imported as a new draft.":"Saved cases stay in this browser."):"Browser storage unavailable. Download to keep your work.";
  render();
  if(window.caseCloud)syncPanel();
}
function persist(list){
  if(!canSave)return false;
  try{
    if(JSON.stringify(readStorage())!==JSON.stringify(drafts)){
      notify("Cases changed in another tab. Download your work before reloading.");return false;
    }
    localStorage.setItem(storageKey,JSON.stringify(list));
    drafts=list;
    updateCount();
    return true;
  }catch{
    notify("Could not save here. Download a JSON backup.");
    return false;
  }
}
function save(){
  if(!canSave){notify("Browser storage unavailable. Download a JSON backup.");return;}
  const key=current||Array.from(crypto.getRandomValues(new Uint32Array(4))).join("-");
  const entry={key,brief:documentData(),saved:new Date().toISOString()};
  if(persist([entry,...drafts.filter(d=>d.key!==key)])){
    current=key;
    dirty=false;
    $("status").textContent="Saved in this browser at "+new Date().toLocaleTimeString();
  }
}
function archive(){
  const list=create("div");
  list.append(create("p",drafts.length?"Drafts saved in this browser. Download a copy to move between devices.":"No saved drafts in this browser yet."));
  for(const item of drafts){
    const row=create("div");row.className="item";
    const open=button(item.brief.title||"Untitled case",()=>{
      if(!discard())return;
      modal.close();load(item.brief,item.key);
    });
    open.append(create("small",(isPlayable(item.brief)?"Full case · ":"Brief · ")+item.brief.case_id+" · "+new Date(item.saved).toLocaleString()));
    row.append(open,button("Delete",()=>{
      if(!confirm("Delete this saved draft from this browser?"))return;
      if(persist(drafts.filter(d=>d.key!==item.key))){
        if(current===item.key){current=null;dirty=true;$("status").textContent="Draft removed. Unsaved copy still open.";}
        archive();
      }
    }));
    list.append(row);
  }
  show("My cases",list);
}
function discard(){return !dirty||confirm("Leave this draft without saving your changes?");}
function json(){return JSON.stringify(documentData(),null,2)+"\n";}
function ready(){render();return form.reportValidity();}
form.addEventListener("input",()=>{if(!game)changed();});
form.onsubmit=e=>{
  e.preventDefault();
  if(!ready())return;
  const link=create("a");
  link.download=game?game.case_id.replace(/[^a-zA-Z0-9_-]/g,"_")+".json":brief().case_id+".brief.json";
  link.href=URL.createObjectURL(new Blob([json()],{type:"application/json"}));
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(link.href),5000);
};
$("save").onclick=save;
$("archive").onclick=archive;
$("new").onclick=()=>{if(discard()){load();$("title").focus();}};
$("close").onclick=()=>modal.close();
$("import").onclick=()=>$("file").click();
$("file").onchange=async()=>{
  const file=$("file").files[0];
  if(!file)return;
  $("file").value="";
  try{
    const data=JSON.parse((await file.text()).replace(/^\uFEFF/,""));
    if(!isPlayable(data) && (!validBrief(data) || Object.keys(data).some(k=>!Object.hasOwn(brief(),k))))throw Error();
    if(discard())load(data);
  }catch{notify("Choose a Case Studio brief or a complete game case JSON.");}
};
$("preview").onclick=()=>show(game?"Playable case JSON":"Case brief JSON",create("p",game?"Includes the solution and private author context.":"Author draft for expansion. Keep separate from the playable catalogue."),create("pre",json()));
$("prompt").onclick=async()=>{
  if(!ready())return;
  const text=game?revisionPrompt():"Read the project-knowledge skill for Fog Over the Commons. Expand the attached JSON brief into a complete editable Godot case in data/cases/"+brief().case_id+".json. Preserve my five solution choices. Use motivation as private author context and write a separate spoiler-free player description. Follow the current case schema, dossier and icebreaker rules. Create the remaining cast, motives, schedules, evidence, interviews, calls, meetings, red herrings and resolution. Run CaseValidator and check a timed solution. Preserve all hand edits. If that ID is taken, flag the conflict before replacing any file. Keep the new case out of the catalogue until approved.\n\n"+json();
  try{await navigator.clipboard.writeText(text);notify("Prompt and case JSON copied.");}
  catch{const box=create("textarea");box.rows=12;box.value=text;show("Copy prompt and case",box);box.select();}
};
window.addEventListener("beforeunload",event=>{if(dirty&&!document.body.dataset.locked){event.preventDefault();event.returnValue=true;}});
if(!window.caseCloud){
  try{drafts=readStorage();}catch{canSave=false;}
  updateCount();
  load(drafts[0]?.brief,drafts[0]?.key);
}
