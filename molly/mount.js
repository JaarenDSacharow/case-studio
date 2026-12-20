// Molly's tutorial in Case Studio (school-info-app openspec change molly-gamedev-tutorials).
// Runs inside the private editor source, after tutorial.js (the shared engine, a synced copy:
// edit it in school-info-app, never here). window.caseCloud.help is login.js's adapter to this
// project's Firestore (molly_help, molly_help_status, tutorial_audio; see firestore.rules).
(function(){
  var cloud=window.caseCloud;
  if(!cloud||!cloud.help||!window.MollyTutorial||!window.MOLLY_TUTORIAL_SCRIPT)return;
  if(window.MOLLY_TUTORIAL_GATED&&!/[?&]tutorial=1\b/.test(location.search))return;
  var actions=document.querySelector(".actions");
  if(!actions||document.getElementById("tutorial"))return;
  var b=document.createElement("button");
  b.id="tutorial";
  b.type="button";
  b.textContent="Tutorial";
  b.onclick=function(){window.MollyTutorial.start({script:window.MOLLY_TUTORIAL_SCRIPT,adapter:cloud.help});};
  actions.insertBefore(b,actions.firstChild);
})();
