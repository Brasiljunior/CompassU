// Extract candidate evidence from a single course description, not an entire catalog.
// Never infer that missing prerequisite text means no prerequisites.
export function extractCourseDescriptionEvidence(text){
 if(typeof text!=="string")throw new TypeError("Course description text required");
 const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const credits=[], prerequisites=[],corequisites=[],recommendations=[];
 for(const line of lines){
  for(const match of line.matchAll(/\b(\d+(?:\.\d+)?)\s+(?:credit(?:\s+hours?)?|semester\s+hours?)\b/gi))credits.push({value:Number(match[1]),evidence:line});
  if(/\bpre[- ]?requisites?\b/i.test(line))prerequisites.push(line);
  if(/\bco[- ]?requisites?\b/i.test(line))corequisites.push(line);
  if(/\brecommend(?:ed|ation|s)?\b/i.test(line))recommendations.push(line);
 }
 return {status:"unreviewed",credits,prerequisites,corequisites,recommendations};
}
