// Resolve reviewed elective groups without silently inventing course choices.
export function resolveElectiveGroups(groups, selections, requiredCodes=[]){
 const used=new Set(requiredCodes), resolved=[];
 for(const group of groups){
  const chosen=selections[group.id];
  if(!Array.isArray(chosen)||chosen.length!==group.choose)throw Error("Select exactly "+group.choose+" courses for "+group.id);
  const options=new Map(group.options.map(c=>[c.code,c]));
  let credits=0;
  for(const code of chosen){
   if(used.has(code)||!options.has(code))throw Error("Duplicate or ineligible elective: "+code);
   const course=options.get(code);
   if(!Number.isFinite(course.credits)||course.credits<=0)throw Error("Invalid elective credits: "+code);
   used.add(code);credits+=course.credits;resolved.push(course);
  }
  if(credits!==group.credits)throw Error("Elective credit mismatch: "+group.id);
 }
 return resolved;
}
