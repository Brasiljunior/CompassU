import {readFile,writeFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {extractCourseCandidates} from "../lib/extractCatalogCandidates.mjs";
import {extractCourseDescriptionEvidence} from "../lib/extractCourseDescriptionEvidence.mjs";
const [input,output,mode]=process.argv.slice(2);
if(mode && mode!=="--single-course")throw Error("Unknown extraction mode");
if(!input||!output)throw Error("Usage: node scripts/extract-catalog.mjs catalog-file candidates.json");
const metadata=JSON.parse(await readFile(input+".metadata.json","utf8"));
let text;
if(metadata.contentType.startsWith("application/pdf")){
 text=execFileSync("pdftotext",["-layout",input,"-"],{encoding:"utf8",maxBuffer:64*1024*1024,timeout:60000});
}else if(metadata.contentType.startsWith("text/html")){
 text=(await readFile(input,"utf8")).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,"").replace(/<\/(p|div|tr|li|h[1-6])\s*>|<br\s*\/?\s*>/gi,"\n").replace(/<[^>]*>/g," ").replace(/&nbsp;|&#160;/gi," ").replace(/&amp;/gi,"&");
}else throw Error("Unsupported catalog content type");
if(!text.trim())throw Error("No extractable text; scanned PDFs require separate review");
const result=extractCourseCandidates(text);
await writeFile(output,JSON.stringify({...result,...(mode==="--single-course"?{descriptionEvidence:extractCourseDescriptionEvidence(text)}:{}),source:metadata},null,2),{flag:"wx"});
console.log("Extracted "+result.courses.length+" unreviewed course candidates");
