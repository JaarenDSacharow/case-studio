const fs=require("node:fs");
for(const file of ["hotel.svg","seal.svg","studio.css"])fs.copyFileSync("public/"+file,"hosted/"+file);
require("esbuild").buildSync({entryPoints:["login.js"],bundle:true,minify:true,outfile:"hosted/login.js",legalComments:"inline"});
