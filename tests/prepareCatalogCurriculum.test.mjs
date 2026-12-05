import test from "node:test";
import assert from "node:assert/strict";
import {prepareCatalogCurriculum} from "../lib/prepareCatalogCurriculum.mjs";
const course=(code,prerequisites=[])=>({code,title:code,credits:3,prerequisites,corequisites:[]});
const input={institutionId:1,institutionName:"Synthetic",programId:1,programName:"Synthetic",degree:"AS",catalogYear:"2026-2027",sourceUrl:"https://example.org/catalog",verifiedAt:"2026-12-05",status:"verified",totalCredits:6,courses:[course("A")],electiveGroups:[{id:"choice",choose:1,credits:3,options:[course("B",["A"])]}],electiveSelections:{choice:["B"]}};
test("selected elective is scheduled after its prerequisite in both paces",()=>{const r=prepareCatalogCurriculum(input);for(const plan of [r.fullTime,r.partTime])assert.deepEqual(plan.terms.map(t=>t.courses.map(c=>c.code)),[["A"],["B"]]);});
test("missing selection prevents preparation",()=>assert.throws(()=>prepareCatalogCurriculum({...input,electiveSelections:{}})));
test("unreviewed catalog cannot be prepared",()=>assert.throws(()=>prepareCatalogCurriculum({...input,status:"draft"})));

const sample={institutionId:1,institutionName:"Synthetic",programId:1,programName:"Synthetic",degree:"AS",catalogYear:"2026-2027",sourceUrl:"https://example.org/catalog",verifiedAt:"2026-12-05",status:"catalog-sample",assumptions:["Course availability not confirmed"],totalCredits:3,courses:[{code:"A",title:"Synthetic course",credits:3,prerequisites:[],corequisites:[]}]};
test("catalog sample generates both paces and retains assumptions",()=>{const r=prepareCatalogCurriculum(sample);for(const plan of [r.fullTime,r.partTime]){assert.equal(plan.status,"catalog-sample");assert.deepEqual(plan.assumptions,sample.assumptions);assert.equal(plan.totalCredits,3);}});
test("sample without assumptions fails",()=>assert.throws(()=>prepareCatalogCurriculum({...sample,assumptions:[]})));

import {readFileSync} from "node:fs";
test("KCC real catalog sample schedules all 20 courses and 61 credits in both paces",()=>{const data=JSON.parse(readFileSync(new URL("../data/catalog-samples/kcc-information-technology.json",import.meta.url),"utf8"));const r=prepareCatalogCurriculum({...data,institutionId:146348,programId:2});for(const plan of [r.fullTime,r.partTime]){assert.ok(plan);const courses=plan.terms.flatMap(t=>t.courses);assert.equal(courses.length,20);assert.equal(new Set(courses.map(c=>c.code)).size,20);assert.equal(courses.reduce((n,c)=>n+c.credits,0),61);for(const t of plan.terms)assert.ok(t.courses.reduce((n,c)=>n+c.credits,0)<=plan.maxCredits);}});
