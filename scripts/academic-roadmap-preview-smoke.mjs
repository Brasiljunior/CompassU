// Manual, bounded smoke load; never run against production.
import {performance} from "node:perf_hooks";
const base=new URL(process.env.ROADMAP_PREVIEW_URL||"https://invalid.invalid");
if(base.protocol!=="https:"||!/^compassu-test-[a-z0-9]+-servnexa\.vercel\.app$/.test(base.hostname)||base.port||base.username||base.password)throw Error("Only dedicated CompassU preview deployments allowed");
const concurrency=Number(process.env.ROADMAP_CONCURRENCY||10);
if(![1,5,10,25,50].includes(concurrency))throw Error("Initial smoke test limited to 50 concurrent requests");
const path="/api/account/recommendation-scope";
const headers={};if(process.env.VERCEL_AUTOMATION_BYPASS_SECRET)headers["x-vercel-protection-bypass"]=process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const results=await Promise.all(Array.from({length:concurrency},async()=>{const t=performance.now();try{const r=await fetch(new URL(path,base),{headers,redirect:"manual",signal:AbortSignal.timeout(10000)});const body=await r.json().catch(()=>null);return {ms:performance.now()-t,status:r.status,ok:r.status===401&&body?.error==="Missing authorization"};}catch{return {ms:performance.now()-t,status:0,ok:false};}}));
const times=results.map(r=>r.ms).sort((a,b)=>a-b);
console.log(JSON.stringify({concurrency,expectedStatus:401,passed:results.filter(r=>r.ok).length,statusCounts:Object.fromEntries([...new Set(results.map(r=>r.status))].map(s=>[s,results.filter(r=>r.status===s).length])),p50Ms:times[Math.ceil(times.length*.5)-1],p95Ms:times[Math.ceil(times.length*.95)-1],maxMs:times.at(-1)}));
if(results.some(r=>!r.ok))process.exitCode=1;
