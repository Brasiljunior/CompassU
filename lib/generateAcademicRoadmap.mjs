import { validateAcademicRoadmap } from "./academicRoadmaps.mjs";

// Deterministic planner for a verified, fully resolved catalog curriculum.
// No invented courses, elective substitutions, or prerequisite assumptions.
export function generateAcademicRoadmap(catalog, options = {}) {
  const { targetCredits = 15, maxCredits = 18, maxTerms = 12, balance = true, yearRound = false } = options;
  if (!Number.isInteger(targetCredits) || !Number.isInteger(maxCredits) || targetCredits < 1 || maxCredits < targetCredits || !Number.isInteger(maxTerms) || maxTerms < 1) throw Error("Invalid planning limits");
  if (!["verified","catalog-sample","illustrative"].includes(catalog?.status) || !Array.isArray(catalog.courses) || !catalog.courses.length) throw Error("Reviewed or catalog-sample curriculum required");
  const courses = new Map();
  for (const c of catalog.courses) {
    if (!c?.code || !c.title || !Number.isFinite(c.credits) || c.credits < 0 || courses.has(c.code) || !Array.isArray(c.prerequisites) || !Array.isArray(c.corequisites)) throw Error("Invalid or unresolved catalog course");
    courses.set(c.code,c);
  }
  for (const c of courses.values()) for (const dep of [...c.prerequisites,...c.corequisites]) if (!courses.has(dep)) throw Error("Unresolved dependency: "+dep);
  const done = new Set(), terms = [];
  while (done.size < courses.size && terms.length < maxTerms) {
    const selected = new Set(); let credits = 0;
    const summer = yearRound && terms.length % 3 === 2;
    const termTarget = summer ? 6 : targetCredits;
    const termMax = summer ? 6 : maxCredits;
    const candidates = [...courses.values()].filter(c=>!done.has(c.code)).sort((a,b)=>(a.priority??100)-(b.priority??100)||a.code.localeCompare(b.code));
    for (const c of candidates) {
      if (selected.has(c.code)) continue;
      const group = new Set([c.code]);
      for (const code of group) {
        for (const other of courses.values()) if (!done.has(other.code) && (courses.get(code).corequisites.includes(other.code)||other.corequisites.includes(code))) group.add(other.code);
      }
      const pending = [...group].filter(code=>!done.has(code)&&!selected.has(code)).map(code=>courses.get(code));
      if (!pending.every(x=>x.prerequisites.every(p=>done.has(p)))) continue;
      const load = pending.reduce((n,x)=>n+x.credits,0);
      if (credits+load>termMax || (selected.size && credits+load>termTarget)) continue;
      for (const x of pending) selected.add(x.code);
      credits+=load;
    }
    if (!selected.size && summer) { terms.push({name:"Year "+(Math.floor(terms.length/3)+1)+" — Summer",courses:[]}); continue; }
    if (!selected.size) throw Error("No feasible semester: review dependencies or credit limits");
    terms.push({name:yearRound ? "Year "+(Math.floor(terms.length/3)+1)+" — "+["Fall","Spring","Summer"][terms.length%3] : "Semester "+(terms.length+1),courses:[...selected].map(code=>courses.get(code))});
    for (const code of selected) done.add(code);
  }
  if (done.size!==courses.size) throw Error("Curriculum exceeds planning horizon");
  const {courses: ignored, ...metadata}=catalog;
  const roadmap={...metadata,terms:terms.filter(t=>t.courses.length),planningMethod:"CompassU catalog-based sequencing",planningStatus:"generated",targetCredits,maxCredits};
  // Try a slightly higher soft target only when it reduces the number of terms.
  // The original hard cap and prerequisite checks remain in force.
  if (!yearRound && balance && terms.length > Math.ceil(catalog.totalCredits / targetCredits)) {
    for (let target = targetCredits + 1; target <= maxCredits; target++) {
      try {
        const alternative = generateAcademicRoadmap(catalog,{targetCredits:target,maxCredits,maxTerms,balance:false});
        if (alternative.terms.length < roadmap.terms.length) {
          roadmap.terms = alternative.terms;
          if (roadmap.terms.length <= Math.ceil(catalog.totalCredits / targetCredits)) break;
        }
      } catch { /* retain feasible original sequence */ }
    }
  }
  const errors=validateAcademicRoadmap(roadmap);
  if(errors.length) throw Error(errors.join("; "));
  return roadmap;
}
