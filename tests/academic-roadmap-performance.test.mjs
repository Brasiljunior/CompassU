import test from "node:test";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { illustrativeAcademicRoadmap } from "../lib/illustrativeAcademicRoadmap.mjs";
import { generateAcademicRoadmap } from "../lib/generateAcademicRoadmap.mjs";
import { validateAcademicRoadmap } from "../lib/academicRoadmaps.mjs";
test("10,000 synthetic accounts: five academic maps each, offline CPU benchmark",()=>{
 const names=["Business Administration","Supply Chain Management","Computer Science","Nursing","Psychology"];
 const times=[]; const start=performance.now();
 for(let i=0;i<10000;i++){
  const t=performance.now(), institutionId=100000+i%100, degreeLevel=i%2?"associate":"bachelor";
  for(let j=0;j<5;j++){
   const map=generateAcademicRoadmap(illustrativeAcademicRoadmap({institutionId,institutionName:"Synthetic institution "+institutionId,programId:j+1,programName:names[j],degreeLevel}),{targetCredits:12,maxCredits:12,maxTerms:24,yearRound:true});
   assert.deepEqual(validateAcademicRoadmap(map),[]);
   assert.equal(map.institutionId,institutionId);assert.equal(map.programId,j+1);assert.equal(map.totalCredits,degreeLevel==="bachelor"?120:60);
  }
  times.push(performance.now()-t);
 }
 const elapsed=performance.now()-start;times.sort((a,b)=>a-b);
 console.log(JSON.stringify({accounts:10000,maps:50000,elapsedMs:elapsed,mapsPerSecond:50000000/elapsed,accountP50Ms:times[4999],accountP95Ms:times[9499],accountP99Ms:times[9899],scope:"sequential in-process CPU only; no network, database, PDF or concurrent HTTP"}));
});