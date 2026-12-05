"use client";
import {useState} from "react";
import {validateAcademicRoadmap} from "../../lib/academicRoadmaps.mjs";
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
 async function institutionBrand(write){
  if(!record||busy)return;
  const id=record.institutionId;
  setBusy(true);setErrors([]);setNotice("");
  try{
   const url=process.env.NEXT_PUBLIC_SUPABASE_URL+"/rest/v1/academic_roadmap_branding";
   if(write){
    if(!window.confirm("Apply this authorized branding to all academic maps at this institution?"))return;
    const res=await fetch(url+"?on_conflict=institution_id",{method:"POST",headers:{...headers,Prefer:"resolution=merge-duplicates,return=minimal"},body:JSON.stringify({institution_id:id,primary_color:record.branding?.primaryColor||"#07355b",logo_data:record.branding?.logoData||"",updated_at:new Date().toISOString()})});
    if(!res.ok)throw Error("Unable to save institution branding.");
    setNotice("Institution-wide branding saved.");
   }else{
    const res=await fetch(url+"?institution_id=eq."+encodeURIComponent(id)+"&select=primary_color,logo_data",{headers});
    if(!res.ok)throw Error("Unable to load institution branding.");
    const rows=await res.json();
    if(!rows.length){setNotice("No institution-wide branding saved yet.");return;}
    changeBrand({primaryColor:rows[0].primary_color,logoData:rows[0].logo_data});
    setNotice("Institution-wide branding loaded.");
   }
  }catch(e){setErrors([e.message]);}finally{setBusy(false);}
 }
 function changeBrand(patch){
  if(!record)return;
  const next={...record,branding:{...record.branding,...patch}};
  setRecord(next);setDraft(JSON.stringify(next,null,2));setNotice("");
 }
 function uploadLogo(e){
  const f=e.target.files?.[0];if(!f)return;
  if(!["image/png","image/jpeg"].includes(f.type)||f.size>500000){setErrors(["Choose a PNG or JPEG logo under 500 KB."]);return;}
  const reader=new FileReader();
  reader.onload=()=>{changeBrand({logoData:String(reader.result)});setErrors([]);};
  reader.onerror=()=>setErrors(["Unable to read logo."]);
  reader.readAsDataURL(f);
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
 {record&&<div><button className="btn ghost" disabled={busy} onClick={()=>save("draft")}>Save draft</button> <button className="btn ghost" disabled={busy} onClick={()=>save("published")}>Approve and publish</button> <button className="btn ghost" disabled={busy} onClick={()=>save("archived")}>Archive</button><h3>{record.institutionName} — {record.programName}</h3><p>{record.degree} · {record.catalogYear} · {record.totalCredits} credits</p><fieldset style={{margin:"12px 0",padding:12}}><legend>Institutional co-branding</legend><button type="button" className="btn ghost" disabled={busy} onClick={()=>institutionBrand(false)}>Load institution branding</button> <button type="button" className="btn ghost" disabled={busy} onClick={()=>institutionBrand(true)}>Save for entire institution</button>
 <p>Use only an authorized institutional logo and official colors.</p>
 <label>Primary color <input type="color" value={/^#[0-9a-f]{6}$/i.test(record.branding?.primaryColor||"")?record.branding.primaryColor:"#07355b"} onChange={e=>changeBrand({primaryColor:e.target.value})}/></label>
 <label>Institution logo <input type="file" accept="image/png,image/jpeg" onChange={uploadLogo}/></label>
 <button type="button" className="btn ghost" onClick={()=>changeBrand({logoData:""})}>Remove logo</button>
 <div style={{display:"flex",gap:16,alignItems:"center",padding:12,borderBottom:"3px solid "+(/^#[0-9a-f]{6}$/i.test(record.branding?.primaryColor||"")?record.branding.primaryColor:"#07355b")}}><b>CompassU</b>{/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(record.branding?.logoData||"")&&<img alt="Institution logo preview" src={record.branding.logoData} style={{maxWidth:120,maxHeight:52,objectFit:"contain"}}/>}<b>{record.institutionName}</b></div>
 </fieldset><p>Structural checks passed. Official source and logo authorization still require human review.</p><a href={record.sourceUrl} target="_blank" rel="noopener noreferrer">Review catalog source</a>{record.terms.map((t,i)=><div key={i}><b>{t.name}</b><ul>{t.courses.map((c,j)=><li key={j}>{c.code} — {c.title} ({c.credits})</li>)}</ul></div>)}</div>}
 </>}
 </section>;
}
