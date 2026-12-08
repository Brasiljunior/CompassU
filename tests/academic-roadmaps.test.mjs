import test from "node:test";
import assert from "node:assert/strict";
import {findAcademicRoadmap,validateAcademicRoadmap,academicRoadmaps} from "../lib/academicRoadmaps.mjs";
const fixture={institutionId:"A",institutionName:"Example institution",programId:"P",programName:"Example program",degree:"AS",catalogYear:"2026-2027",sourceUrl:"https://example.org/catalog",verifiedAt:"2026-12-05",status:"verified",totalCredits:3,terms:[{name:"Fall",courses:[{code:"EX 101",title:"Example course",credits:3}]}]};
test("matches only exact institution, program and catalog",()=>{
 assert.equal(findAcademicRoadmap([fixture],"A","P","2026-2027"),fixture);
 for(const args of [["B","P","2026-2027"],["A","Q","2026-2027"],["A","P","2025-2026"],[null,"P","2026-2027"]]) assert.equal(findAcademicRoadmap([fixture],...args),null);
});
test("rejects unverified, inconsistent or unsafe records",()=>{
 for(const patch of [{status:"draft"},{totalCredits:4},{sourceUrl:"javascript:alert(1)"},{verifiedAt:"invalid"},{terms:[]}]) assert.ok(validateAcademicRoadmap({...fixture,...patch}).length);
 assert.deepEqual(validateAcademicRoadmap(fixture),[]);
});
test("no fabricated curriculum in initial catalog",()=>assert.deepEqual(academicRoadmaps,[]));
