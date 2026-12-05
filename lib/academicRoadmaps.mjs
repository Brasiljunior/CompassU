// Roadmaps are keyed by institutional ID, program ID and catalog year.
export function findAcademicRoadmap(records, institutionId, programId, catalogYear) {
  if (!institutionId || !programId || !catalogYear) return null;
  return records.find(r => String(r.institutionId) === String(institutionId) &&
    String(r.programId) === String(programId) && r.catalogYear === catalogYear &&
    validateAcademicRoadmap(r).length === 0) || null;
}
export function validateAcademicRoadmap(r) {
  const errors = [];
  if (!r || typeof r !== "object") return ["Missing roadmap"];
  for (const key of ["institutionId","institutionName","programId","programName","degree","catalogYear","sourceUrl","verifiedAt"]) {
    if (!r[key] || !String(r[key]).trim()) errors.push("Missing " + key);
  }
  if (!["verified","catalog-sample"].includes(r.status)) errors.push("Curriculum is not reviewed or catalog-based");
  if(r.status==="catalog-sample" && (!Array.isArray(r.assumptions)||!r.assumptions.length)) errors.push("Sample assumptions required");
  try { if (new URL(r.sourceUrl).protocol !== "https:") errors.push("Invalid catalog URL"); }
  catch { errors.push("Invalid catalog URL"); }
  if (!Number.isFinite(Date.parse(r.verifiedAt))) errors.push("Invalid verification date");
  if (!Number.isFinite(r.totalCredits) || r.totalCredits <= 0) errors.push("Invalid total credits");
  if (!Array.isArray(r.terms) || !r.terms.length) return [...errors,"Missing terms"];
  let total = 0;
  for (const term of r.terms) {
    if (!term?.name || !Array.isArray(term.courses) || !term.courses.length) {
      errors.push("Invalid term"); continue;
    }
    for (const c of term.courses) {
      if (!c?.code || !c?.title || !Number.isFinite(c.credits) || c.credits < 0) errors.push("Invalid course");
      else total += c.credits;
    }
  }
  if (Math.abs(total - r.totalCredits) > 0.001) errors.push("Course credits do not match degree total");
  return errors;
}
// No invented curriculum: an empty catalog intentionally yields unavailable maps.
export const academicRoadmaps = [];
