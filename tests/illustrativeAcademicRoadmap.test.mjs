import test from "node:test";
import assert from "node:assert/strict";
import { illustrativeAcademicRoadmap } from "../lib/illustrativeAcademicRoadmap.mjs";
import { generateAcademicRoadmap } from "../lib/generateAcademicRoadmap.mjs";
import { validateAcademicRoadmap } from "../lib/academicRoadmaps.mjs";
for(const degreeLevel of ["associate","bachelor",undefined]){
 for(const [institutionId,institutionName] of [[146348,"Kankakee Community College"],[138187,"Valencia College"]]){
  test(institutionName+" "+degreeLevel,()=>{
   for(const programId of [212,224]){
    const input=illustrativeAcademicRoadmap({institutionId,institutionName,programId,programName:programId===212?"Business Administration":"Supply Chain Management",degreeLevel});
    for(const options of [{targetCredits:12,maxCredits:12,maxTerms:24,yearRound:true},{targetCredits:9,maxCredits:11,maxTerms:24}]){
     const map=generateAcademicRoadmap(input,options);
     assert.deepEqual(validateAcademicRoadmap(map),[]);
     assert.equal(map.totalCredits,degreeLevel==="bachelor"?120:60);
     assert.equal(map.institutionId,institutionId);
     assert.equal(map.programId,programId);
     assert.equal(map.status,"illustrative");
     assert.equal(map.terms.flatMap(t=>t.courses).reduce((n,c)=>n+c.credits,0),map.totalCredits);
    }
   }
  });
 }
}
