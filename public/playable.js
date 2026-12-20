"use strict";
let game=null;
const collections=["suspects","clues","meetings","phone_calls","cameras","surveillance_events","trivia_questions"];
const domains={killer:"suspects",victim:"suspects",weapon_used:"weapons",murder_location:"rooms",correct_motive:"motives"};
const lists=["rooms","weapons","motives"];
const object=value=>value!==null && typeof value==="object" && !Array.isArray(value);
const caption=key=>key==="case_id"?"Case ID":String(key).replaceAll("_"," ").replace(/^./,c=>c.toUpperCase());
function isPlayable(d){
  return object(d) && ["case_id","title","description",...Object.keys(domains)].every(k=>typeof d[k]==="string") &&
    collections.every(k=>Array.isArray(d[k]) && d[k].every(row=>object(row)&&typeof row.id==="string")) &&
    lists.every(k=>Array.isArray(d[k]) && d[k].every(v=>typeof v==="string")) &&
    object(d.resolution) && object(d.interview_rules);
}
function renderCover(){
  $("serial").textContent=game.case_id.replace("_"," ").toUpperCase();
  $("name").textContent=game.title||"Untitled case";
  $("excerpt").textContent=game.description;
  for(const id of ids){
    const value=game[id];
    $(id+"Value").textContent=domains[id]==="suspects"?game.suspects.find(s=>s.id===value)?.name||value:caption(value);
  }
}
function openEditor(){
  const sections=$("section");
  sections.replaceChildren();
  for(const [key,label] of Object.entries({overview:"Case & solution",suspects:"Guests & interviews",clues:"Clues",meetings:"Meetings",phone_calls:"Phone calls",cameras:"Cameras",surveillance_events:"Surveillance",trivia_questions:"Trivia",interview_rules:"Interview rules",resolution:"Resolution",options:"Rooms, weapons & motives"})){
    sections.add(new Option(label+(collections.includes(key)?" ("+game[key].length+")":""),key));
  }
  sections.onchange=selectSection;
  $("record").onchange=drawFields;
  $("raw").onclick=editJSON;
  $("check").onclick=checkCase;
  selectSection();
}
function selectSection(){
  const key=$("section").value, picker=$("record");
  picker.replaceChildren();
  $("recordLabel").hidden=!collections.includes(key);
  if(collections.includes(key))game[key].forEach((row,i)=>{
    const label=row.name||row.title||row.from||row.question||row.text||row.description||row.id;
    picker.add(new Option((i+1)+". "+String(label).slice(0,75),i));
  });
  drawFields();
}
function drawFields(){
  const key=$("section").value, panel=$("controls");
  panel.replaceChildren();
  if(key==="overview"){
    for(const k of ["title","case_id","description",...ids])field(panel,game,k);
    const known=["title","case_id","description",...ids,...lists,...collections,"resolution","interview_rules"];
    for(const k of Object.keys(game))if(!known.includes(k))field(panel,game,k);
    panel.append(create("p","Changing the solution leaves authored clues and dialogue intact. Check them before playtesting."));
  }else if(key==="options"){
    for(const k of lists)field(panel,game,k,true);
  }else{
    const row=collections.includes(key)?game[key][$("record").value]:game[key];
    if(!row)panel.append(create("p","Use Edit JSON to add a record."));
    else for(const k of Object.keys(row))field(panel,row,k);
  }
}
function field(panel,parent,key,expanded=false){
  const value=parent[key], name=Array.isArray(parent)?"Item "+(+key+1):caption(key);
  if(value!==null && typeof value==="object"){
    const group=create("details");
    group.open=expanded;
    group.append(create("summary",name+(Array.isArray(value)?" · "+value.length:"")));
    for(const k of Object.keys(value))field(group,value,k);
    panel.append(group);
    return;
  }
  const caller=key==="from" && game.phone_calls.includes(parent);
  const label=create("label",caller?"Caller":name);
  let input;
  if(caller){
    const picker=create("select"), custom=create("input");
    const choices=["Anonymous","Gore","Hash","Kilt","Nux"];
    for(const person of choices)picker.add(new Option(person,person));
    picker.add(new Option("Other caller…",""));
    picker.dataset.field="from";
    picker.value=choices.includes(value)?value:"";
    custom.placeholder="Caller name";
    custom.setAttribute("aria-label","Other caller");
    custom.required=true;
    custom.value=picker.value?"":value;
    custom.disabled=custom.hidden=!!picker.value;
    picker.onchange=custom.oninput=()=>{
      custom.disabled=custom.hidden=!!picker.value;
      parent.from=picker.value||custom.value;
      const record=$("record");
      record.selectedOptions[0].textContent=(record.selectedIndex+1)+". "+parent.from;
      changed();
    };
    label.append(picker,custom);
    panel.append(label,create("p","Shown on the phone and in Blue’s notes. Check the dialogue below for references to the previous caller."));
    return;
  }else if(parent===game && ids.includes(key)){
    input=create("select");
    const values=game[domains[key]];
    for(const entry of values)input.add(object(entry)?new Option(entry.name||entry.id,entry.id):new Option(caption(entry),entry));
    if(!Array.from(input.options).some(o=>o.value===value))input.add(new Option("Missing · "+value,value));
  }else if(typeof value==="boolean"){
    input=create("select");
    for(const v of ["true","false"])input.add(new Option(v,v));
  }else if(typeof value==="string" && (value.length>50 || /[\r\n]/.test(value) || ["description","text","npc","confession","accusation","exorcism"].includes(key))){
    input=create("textarea");
    input.rows=Math.min(10,Math.max(3,Math.ceil(value.length/60)+1));
  }else{
    input=create("input");
    if(typeof value==="number"){input.type="number";input.step="any";input.required=true;}
    if(value===null)input.disabled=true;
  }
  input.value=String(value);
  input.dataset.field=key;
  const clock=create("span");
  function updateTime(){
    if(key==="minute")clock.textContent=Math.floor(parent[key]/60)+":"+String(parent[key]%60).padStart(2,"0");
  }
  updateTime();
  input.oninput=()=>{
    if(input.type==="number" && !Number.isFinite(input.valueAsNumber)){
      input.value=String(parent[key]);
      notify("Enter a valid number. The previous value was kept.");
      return;
    }
    parent[key]=input.type==="number"?input.valueAsNumber:typeof value==="boolean"?input.value==="true":input.value;
    updateTime();
    changed();
  };
  if(input.type==="number"){
    input.onchange=input.oninput;
    input.oninput=()=>{dirty=true;$("status").textContent="Unsaved changes";};
  }
  label.append(clock,input);
  panel.append(label);
}
function editJSON(){
  const box=create("textarea"), error=create("p");
  box.value=json();
  box.rows=17;
  box.spellcheck=false;
  box.className="code";
  box.setAttribute("aria-label","Full case JSON");
  const apply=button("Apply changes",()=>{
    try{
      const next=JSON.parse(box.value);
      if(!isPlayable(next))throw Error("Keep the full case structure and field types.");
      game=next;
      openEditor();
      changed();
      modal.close();
    }catch(e){error.textContent=e.message;}
  });
  apply.className="primary";
  show("Edit full JSON",create("p","Add or remove records here. Apply to update this draft, or close to cancel."),box,error,apply);
}
function revisionPrompt(){
  return "Read the Fog Over the Commons project-knowledge skill. Review this edited playable case and ask for my revision instructions if absent. Compare with the latest workspace file before editing. Preserve hand edits, stable IDs, extra fields and unrelated content. Flag conflicts before overwriting. Check clues against the solution, run CaseValidator and verify a timed route. Return the complete revised playable JSON for Case Studio. Leave the catalogue unchanged.\n\n"+json();
}
function problems(d){
  const issues=[], seen=new Set(), index={};
  const text=v=>typeof v==="string" && !!v.trim();
  const unique=a=>Array.isArray(a)&&a.length&&a.every(text)&&new Set(a).size===a.length;
  const time=m=>Number.isInteger(m)&&m>=720&&m<1440;
  for(const key of ["case_id","title","description"])if(!text(d[key]))issues.push("Missing "+key);
  for(const key of lists)if(!unique(d[key]))issues.push("Check empty or duplicate values in "+key);
  if(d.motives.length!==4)issues.push("Provide four motives.");
  for(const key of collections){
    index[key]=new Map();
    if(!d[key].length)issues.push("Empty "+key);
    for(const row of d[key]){
      if(!text(row.id)||seen.has(row.id))issues.push(key+" has a blank or repeated ID "+row.id);
      seen.add(row.id);
      index[key].set(row.id,row);
      if(["meetings","surveillance_events","phone_calls"].includes(key)&&!time(row.minute))issues.push(row.id+" needs a minute from 720 to 1439.");
    }
  }
  for(const [key,list] of Object.entries(domains)){
    if(!(index[list]?index[list].has(d[key]):d[list].includes(d[key])))issues.push("Unknown "+key+" — "+d[key]);
  }
  if(d.killer===d.victim)issues.push("Killer and victim must differ.");
  for(const key of ["accusation","confession","exorcism"])if(!text(d.resolution[key]))issues.push("Missing resolution "+key);
  for(const guest of d.suspects){
    const facts=guest.dossier?.fun_facts, chat=guest.icebreaker;
    if(!unique(facts)||!unique(chat?.questions)||facts.length!==chat.questions.length)issues.push(guest.id+" needs one distinct question per fun fact.");
    if(!String(chat?.meeting).includes("{room}")||!String(chat?.meeting).includes("{time}")||!String(chat?.departure).includes("{time}"))issues.push(guest.id+" has missing icebreaker placeholders.");
    if(!index.trivia_questions.has(guest.trivia_id))issues.push(guest.id+" has missing trivia.");
    const moves=guest.schedule;
    if(!Array.isArray(moves)||moves[0]?.minute!==720||moves.some((m,i)=>!time(m?.minute)||(i&&m.minute<=moves[i-1].minute)||![...d.rooms,guest.room].includes(m.room)))issues.push(guest.id+" has an invalid schedule.");
  }
  for(const m of d.meetings){
    if(!d.cameras.some(c=>c.room===m.room)||!d.rooms.includes(m.room))issues.push(m.id+" needs a room with a camera.");
    if(!unique(m.participants)||m.participants.length<2)issues.push(m.id+" needs distinct participants.");
    else for(const id of m.participants){
      const moves=index.suspects.get(id)?.schedule;
      if(!Array.isArray(moves)||moves.findLast(move=>move?.minute<=m.minute)?.room!==m.room)issues.push(m.id+" conflicts with "+id+"’s schedule.");
    }
    if(!unique(m.new_clues)||m.new_clues.some(id=>index.clues.get(id)?.meeting_id!==m.id))issues.push(m.id+" has missing or mismatched clues.");
  }
  const topics=new Map(Object.entries({killer:"killer",victim:"victim",room:"murder_location",weapon:"weapon_used",motive:"correct_motive"}));
  for(const c of d.clues){
    if(!text(c.text))issues.push(c.id+" needs clue text.");
    if("suspect_id" in c && !index.suspects.has(c.suspect_id))issues.push(c.id+" references a missing guest.");
    if("meeting_id" in c){
      const links=index.meetings.get(c.meeting_id)?.new_clues;
      if(!Array.isArray(links)||!links.includes(c.id))issues.push(c.id+" is missing from its meeting.");
    }
    if(c.condition){
      const a=c.condition,b=c.consequence;
      if(!topics.has(a.topic)||!topics.has(b?.topic))issues.push(c.id+" needs valid topics.");
      else if(d[topics.get(a.topic)]===a.value && (d[topics.get(b.topic)]===b.value)!==(c.importance==="strong"))issues.push(c.id+" contradicts the solution.");
    }
  }
  for(const e of d.surveillance_events)if(!index.cameras.has(e.camera_id))issues.push(e.id+" references a missing camera.");
  for(const call of d.phone_calls){
    if(!text(call.from))issues.push(call.id+" needs a caller.");
    const branches=call.branches;
    if(!object(branches)||!Object.hasOwn(branches,call.start)){issues.push(call.id+" needs a starting branch.");continue;}
    for(const [id,b] of Object.entries(branches)){
      if(!text(b?.npc)||!Array.isArray(b.questions)||b.questions.some(q=>!text(q?.text)||!Object.hasOwn(branches,q.to)))issues.push(call.id+" has broken dialogue in "+id);
    }
  }
  return issues;
}
function checkCase(){
  const issues=problems(game), list=create("ul");
  for(const message of issues)list.append(create("li",message));
  show(issues.length?"Review case":"Basic checks passed",list,create("p","These checks cover common errors. Run Godot’s CaseValidator and test a timed solution before publishing."));
}
