"use client";
import {useState} from "react";
import {validateAcademicRoadmap,academicRoadmaps} from "../../lib/academicRoadmaps.mjs";
export default function AcademicRoadmapAdmin({token}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(""),[record,setRecord]=useState(null),[errors,setErrors]=useState([]);
 const [saved,setSaved]=useState([]),[notice,setNotice]=useState(""),[busy,setBusy]=useState(false);
 const endpoint=process.env.NEXT_PUBLIC_SUPABASE_URL+"/rest/v1/academic_roadmaps";
 const headers={apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+token,"Content-Type":"application/json"};
 async function refresh(){
  setBusy(true);setErrors([]);
  try{const res=await fetch(endpoint+"?select=*&order=updated_at.desc&limit=100",{headers});if(!res.ok)throw Error("Unable to load authorized roadmaps.");setSaved(await res.json());}catch(e){setErrors([e.message]);}finally{setBusy(false);}
 }
 async function save(status){
  if(!record||busy||validateAcademicRoadmap(record).length)return;
  if(status==="published"&&!window.confirm("Confirm that you reviewed the official curriculum and have authorization to use any institutional branding."))return;
  setBusy(true);setErrors([]);setNotice("");
  try{
   const res=await fetch(endpoint+"?on_conflict=institution_id,program_id,catalog_year,pathway_key",{method:"POST",headers:{...headers,Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({institution_id:record.institutionId,program_id:record.programId,catalog_year:record.catalogYear,pathway_key:record.pathwayKey||'general',curriculum:record,publication_status:status,updated_at:new Date().toISOString()})});
   if(!res.ok)throw Error("Unable to save academic roadmap. Verify institution and program IDs and administrator access.");
   setNotice("Roadmap saved as "+status+".");await refresh();
  }catch(e){setErrors([e.message]);}finally{setBusy(false);}
 }
 function inspect(){
  try{const r=JSON.parse(draft);const issues=validateAcademicRoadmap(r);setErrors(issues);setRecord(issues.length?null:r);}
  catch{setRecord(null);setErrors(["Invalid JSON document"]);}
 }
 return <section className="adminPanel"><div className="adminPanelHead"><div><h2>Academic Roadmaps</h2><p>Test environment · curriculum and institutional branding review</p></div><button className="btn ghost" onClick={()=>{setOpen(!open);if(!open)refresh();}}>{open?"Close":"Manage Academic Roadmaps"}</button></div>
 {open&&<><p>Saved academic roadmaps (up to 100 most recently updated).</p><button className="btn ghost" disabled={busy} onClick={refresh}>Refresh</button>{notice&&<p role="status">{notice}</p>}{saved.map(r=><div key={r.institution_id+":"+r.program_id+":"+r.catalog_year+":"+r.pathway_key}><b>{r.curriculum.institutionName} — {r.curriculum.programName} — {r.curriculum.degree}</b> · {r.catalog_year} · {r.publication_status} <button className="btn ghost" onClick={()=>{setDraft(JSON.stringify(r.curriculum,null,2));setRecord(null);setErrors([]);}}>Edit</button></div>)}
 <label>Academic map JSON<textarea rows={10} style={{width:"100%"}} value={draft} onChange={e=>{setDraft(e.target.value);setRecord(null);setErrors([]);}}/></label>
 <label>Upload JSON <input type="file" accept=".json,application/json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setRecord(null);setErrors([]);if(f.size>2000000){setErrors(["File exceeds 2 MB"]);return;}setDraft(await f.text());}}/></label>
 <button className="btn ghost" onClick={inspect}>Validate and preview</button>
 {errors.length>0&&<ul role="alert">{errors.map((v,i)=><li key={i}>{v}</li>)}</ul>}
 {record&&<div><button className="btn ghost" disabled={busy} onClick={()=>save("draft")}>Save draft</button> <button className="btn ghost" disabled={busy} onClick={()=>save("published")}>Approve and publish</button> <button className="btn ghost" disabled={busy} onClick={()=>save("archived")}>Archive</button><h3>{record.institutionName} — {record.programName}</h3><p>{record.degree} · {record.catalogYear} · {record.totalCredits} credits</p><p>Structural checks passed. Official source and logo authorization still require human review.</p><a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">Review catalog source</a>{record.terms.map((t,i)=><div key={i}><b>{t.name}</b><ul>{t.courses.map((c,j)=><li key={j}>{c.code} — {c.title} ({c.credits})</li>)}</ul></div>)}</div>}
 </>}
 </section>;
}
