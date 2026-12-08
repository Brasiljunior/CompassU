import test from "node:test";
import assert from "node:assert/strict";
import {generateAcademicRoadmap} from "../lib/generateAcademicRoadmap.mjs";
const course=(code,prerequisites=[],corequisites=[])=>({code,title:code,credits:3,prerequisites,corequisites});
const catalog=(courses)=>({institutionId:1,institutionName:"Synthetic test institution",programId:1,programName:"Synthetic program",degree:"AS",catalogYear:"2026-2027",sourceUrl:"https://example.org/catalog",verifiedAt:"2026-12-05",status:"verified",totalCredits:courses.reduce((n,c)=>n+c.credits,0),courses});
test("prerequisites precede dependent courses",()=>{const r=generateAcademicRoadmap(catalog([course("A"),course("B",["A"])]));assert.equal(r.terms.length,2);assert.equal(r.terms[0].courses[0].code,"A");});
test("corequisites stay together",()=>{const r=generateAcademicRoadmap(catalog([course("A",[],["B"]),course("B")]),{targetCredits:3,maxCredits:6});assert.equal(r.terms[0].courses.length,2);});
test("missing prerequisites fail closed",()=>assert.throws(()=>generateAcademicRoadmap(catalog([course("A",["B"])])),/Unresolved/));
test("cycles fail closed",()=>assert.throws(()=>generateAcademicRoadmap(catalog([course("A",["B"]),course("B",["A"])])),/No feasible/));
test("credit load is configurable",()=>{const r=generateAcademicRoadmap(catalog([course("A"),course("B"),course("C")]),{targetCredits:6,maxCredits:6});assert.deepEqual(r.terms.map(t=>t.courses.length),[2,1]);});
test("incorrect degree totals fail closed",()=>assert.throws(()=>generateAcademicRoadmap({...catalog([course("A")]),totalCredits:60}),/credits/));

test("year-round 60-credit plan uses 12/12/6 over two years",()=>{const r=generateAcademicRoadmap(catalog(Array.from({length:20},(_,i)=>course("C"+String(i).padStart(2,"0")))),{targetCredits:12,maxCredits:12,maxTerms:24,yearRound:true});assert.deepEqual(r.terms.map(t=>t.courses.reduce((n,c)=>n+c.credits,0)),[12,12,6,12,12,6]);assert.deepEqual(r.terms.map(t=>t.name),["Year 1 — Fall","Year 1 — Spring","Year 1 — Summer","Year 2 — Fall","Year 2 — Spring","Year 2 — Summer"]);});
test("summer skips a course that exceeds six credits",()=>{const courses=[{...course("A"),credits:12},{...course("B",["A"]),credits:12},{...course("C",["B"]),credits:7}];const r=generateAcademicRoadmap(catalog(courses),{targetCredits:12,maxCredits:12,maxTerms:24,yearRound:true});assert.equal(r.terms[2].name,"Year 2 — Fall");});
