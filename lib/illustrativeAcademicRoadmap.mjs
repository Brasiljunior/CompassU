// Illustrative planning categories, never official course codes or requirements.
export function illustrativeAcademicRoadmap({institutionId,institutionName,programId,programName,degreeLevel,catalogUrl}) {
 if(!institutionId||!institutionName||!programId||!programName)return null;
 const bachelor=degreeLevel==="bachelor";
 const associate=degreeLevel==="associate";
 const totalCredits=bachelor?120:60;
 const degree=bachelor?"Bachelor's planning example":associate?"Associate planning example":"60-credit planning example (credential unconfirmed)";
 const topics=["Introduction to "+programName,"Foundations of "+programName,"Applied concepts in "+programName,"Methods and tools in "+programName,"Intermediate "+programName,"Professional practice in "+programName,"Applied project in "+programName,"Advanced topics in "+programName];
 const courses=Array.from({length:totalCredits/3},(_,i)=>({code:"Sample "+String(i+1).padStart(2,"0"),title:i%3===0?["Written communication","Quantitative reasoning","Social science","Natural science","Humanities","Communication"][Math.floor(i/3)%6]:i%3===1?topics[Math.floor(i/3)%topics.length]:"Advisor-approved elective or program requirement",credits:3,priority:i+1,prerequisites:[],corequisites:[]}));
 return {institutionId,institutionName,programId,programName,degree,catalogYear:"Illustrative",pathwayKey:"illustrative",status:"illustrative",totalCredits,courses,sourceUrl:catalogUrl||null,assumptions:["Illustrative planning categories only; these are not confirmed institutional courses or course numbers.","Credit loads and course categories are estimates, not official degree requirements. Confirm credential level, curriculum, prerequisites and availability with your advisor."]};
}
