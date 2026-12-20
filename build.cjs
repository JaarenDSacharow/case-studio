const fs=require("node:fs");
for(const file of ["hotel.svg","seal.svg"])fs.copyFileSync("public/"+file,"hosted/"+file);
// Molly's tutorial styles ride in the one stylesheet (the CSP allows no inline <style>).
fs.writeFileSync("hosted/studio.css",fs.readFileSync("public/studio.css","utf8")+"\n"+fs.readFileSync("molly/tutorial.css","utf8"));
require("esbuild").buildSync({entryPoints:["login.js"],bundle:true,minify:true,outfile:"hosted/login.js",legalComments:"inline"});
