// Conservative extraction of course-code candidates from catalog text.
// Candidates are evidence for review, never verified curriculum.
export function extractCourseCandidates(text) {
 if(typeof text!=="string")throw new TypeError("Catalog text required");
 const lines=text.split(/\r?\n/);
 const results=new Map();
 for(let i=0;i<lines.length;i++){
  const line=lines[i].trim();
  for(const match of line.matchAll(/\b([A-Z]{2,5})[ \u00a0-]+(\d{3,4}[A-Z]?)\b/g)){
   const code=match[1]+" "+match[2];
   if(!results.has(code))results.set(code,{code,evidence:[]});
   const evidence=results.get(code).evidence;
   if(evidence.length<10)evidence.push({line:i+1,text:line.slice(0,500)});
  }
 }
 return {status:"unreviewed",courses:[...results.values()]};
}
