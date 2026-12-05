"use client";
import {useState} from "react";
import {validateAcademicRoadmap,academicRoadmaps} from "../../lib/academicRoadmaps.mjs";
export default function AcademicRoadmapAdmin(){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(""),[record,setRecord]=useState(null),[errors,setErrors]=useState([]);
 function inspect(){
  try{const r=JSON.parse(draft);const issues=validateAcademicRoadmap(r);setErrors(issues);setRecord(issues.length?null:r);}
  catch{setRecord(null);setErrors(["Invalid JSON document"]);}
 }
 return <section className="adminPanel"><div className="adminPanelHead"><div><h2>Academic Roadmaps</h2><p>Test environment · curriculum and institutional branding review</p></div><button className="btn ghost" onClick={()=>setOpen(!open)}>{open?"Close":"Manage Academic Roadmaps"}</button></div>
 {open&&<><p>{academicRoadmaps.length} catalog records configured. Import preview only; publishing is not enabled.</p>
 <label>Academic map JSON<textarea rows={10} style={{width:"100%"}} value={draft} onChange={e=>{setDraft(e.target.value);setRecord(null);setErrors([]);}}/></label>
 <label>Upload JSON <input type="file" accept=".json,application/json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;setRecord(null);setErrors([]);if(f.size>2000000){setErrors(["File exceeds 2 MB"]);return;}setDraft(await f.text());}}/></label>
 <button className="btn ghost" onClick={inspect}>Validate and preview</button>
 {errors.length>0&&<ul role="alert">{errors.map((v,i)=><li key={i}>{v}</li>)}</ul>}
 {record&&<div><h3>{record.institutionName} — {record.programName}</h3><p>{record.degree} · {record.catalogYear} · {record.totalCredits} credits</p><p>Structural checks passed. Official source and logo authorization still require human review.</p><a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">Review catalog source</a>{record.terms.map((t,i)=><div key={i}><b>{t.name}</b><ul>{t.courses.map((c,j)=><li key={j}>{c.code} — {c.title} ({c.credits})</li>)}</ul></div>)}</div>}
 </>}
 </section>;
}
