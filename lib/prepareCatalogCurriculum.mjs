import {resolveElectiveGroups} from "./resolveCatalogElectives.mjs";
import {generateAcademicRoadmap} from "./generateAcademicRoadmap.mjs";

// Normalize a human-reviewed catalog transcription before publication.
// Extraction and verification are separate steps; this function never certifies a source.
export function prepareCatalogCurriculum(input) {
  if (!input || !["verified","catalog-sample"].includes(input.status) || !input.verifiedAt) throw Error("Catalog source review required");
  if (!Array.isArray(input.courses)) throw Error("Course list required");
  const normalizeCode = code => {
    if(typeof code!=="string" || !code.trim()) throw Error("Missing course code");
    return code.trim().toUpperCase().replace(/\s+/g," ");
  };
  const electiveCourses=input.electiveGroups?.length ? resolveElectiveGroups(input.electiveGroups,input.electiveSelections||{},input.courses.map(c=>c.code)) : [];
  const courses=[...input.courses,...electiveCourses].map(c=>{
    if(!c || typeof c.title!=="string" || !c.title.trim() || !Array.isArray(c.prerequisites) || !Array.isArray(c.corequisites)) throw Error("Incomplete catalog course");
    return {...c,code:normalizeCode(c.code),title:c.title.trim(),prerequisites:c.prerequisites.map(normalizeCode),corequisites:c.corequisites.map(normalizeCode)};
  });
  const curriculum={...input,courses};
  const fullTime=generateAcademicRoadmap(curriculum);
  let partTime=null,partTimeWarning=null;
  try {partTime=generateAcademicRoadmap(curriculum,{targetCredits:9,maxCredits:11,maxTerms:24});}
  catch(e){partTimeWarning=e.message;}
  return {curriculum,fullTime,partTime,partTimeWarning};
}
