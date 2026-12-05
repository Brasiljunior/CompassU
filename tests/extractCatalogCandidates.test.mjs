import test from "node:test";
import assert from "node:assert/strict";
import {extractCourseCandidates} from "../lib/extractCatalogCandidates.mjs";
test("deduplicates courses and retains source lines",()=>{
 const result=extractCourseCandidates("ITSM 1113 Introduction\nPrerequisite: ITSM 1113\nENGL 1613 Composition");
 assert.equal(result.status,"unreviewed");
 assert.deepEqual(result.courses.map(c=>c.code),["ITSM 1113","ENGL 1613"]);
 assert.equal(result.courses[0].evidence.length,2);
 assert.equal(result.courses[0].evidence[1].line,2);
});
test("supports common catalog code formats",()=>{
 assert.deepEqual(extractCourseCandidates("MATH-1103\nBIO\u00a0101A").courses.map(c=>c.code),["MATH 1103","BIO 101A"]);
});
test("empty text never produces verified courses",()=>{
 assert.deepEqual(extractCourseCandidates(""),{status:"unreviewed",courses:[]});
});
test("rejects invalid input",()=>assert.throws(()=>extractCourseCandidates(null),TypeError));
