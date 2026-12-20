// The private editor's source, as published to private/editor (admin.cjs) and loaded by the
// gate test: the editor, the library, and Molly's tutorial (engine, script, button).
// `gated`: true would show the Tutorial button only with ?tutorial=1. Off since 2026-12-20 (owner: always visible).
const {readFileSync}=require("node:fs");
const path=require("node:path");
const GATED=false;
function editorSource(dir=__dirname,{gated=GATED}={}){
  const read=file=>readFileSync(path.join(dir,file),"utf8");
  const script=JSON.parse(read("tutorial.json"));
  return [read("public/playable.js"),read("public/studio.js"),read("library.js"),read("molly/tutorial.js"),
    "window.MOLLY_TUTORIAL_SCRIPT="+JSON.stringify(script)+";window.MOLLY_TUTORIAL_GATED="+JSON.stringify(gated)+";",
    read("molly/mount.js")].join("\n");
}
module.exports={editorSource,GATED};
