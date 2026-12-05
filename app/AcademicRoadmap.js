"use client";
import { useEffect, useState } from "react";
import { validateAcademicRoadmap } from "../lib/academicRoadmaps.mjs";
import { generateAcademicRoadmap } from "../lib/generateAcademicRoadmap.mjs";
import { drawCompassUBrand } from "./pdfBrand";

export default function AcademicRoadmap({institutionId, institutionName, programId, programName, token}) {
  const [open,setOpen] = useState(false);
  const [error,setError] = useState("");
  const [records,setRecords]=useState([]);
  const [institutionBrand,setInstitutionBrand]=useState(null);
  const [loading,setLoading]=useState(false);
  useEffect(()=>{
    setRecords([]);setInstitutionBrand(null);setError("");
    if(!token||!institutionId||!programId)return;
    const controller=new AbortController();setLoading(true);
    const query=new URLSearchParams({select:"curriculum",institution_id:"eq."+institutionId,program_id:"eq."+programId,publication_status:"eq.published",order:"catalog_year.desc"});
    fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/rest/v1/academic_roadmaps?"+query,{signal:controller.signal,headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+token}}).then(async r=>{if(!r.ok)throw Error("Unable to load academic map.");return r.json();}).then(rows=>{if(!controller.signal.aborted)setRecords(rows.map(r=>r.curriculum));}).catch(e=>{if(!controller.signal.aborted)setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+"/rest/v1/academic_roadmap_branding?institution_id=eq."+encodeURIComponent(institutionId)+"&select=primary_color,logo_data",{signal:controller.signal,headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,Authorization:"Bearer "+token}}).then(r=>r.ok?r.json():[]).then(rows=>{if(!controller.signal.aborted&&rows[0])setInstitutionBrand({primaryColor:rows[0].primary_color,logoData:rows[0].logo_data});}).catch(()=>{});
    return ()=>controller.abort();
  },[token,institutionId,programId]);
  const [pace,setPace]=useState("full");
  const preparedRecords=records.flatMap(record=>{
    if(!record || !Array.isArray(record.courses)) return record?[record]:[];
    try { return [generateAcademicRoadmap(record,pace==="part"?{targetCredits:9,maxCredits:11,maxTerms:24}:{targetCredits:15,maxCredits:18,maxTerms:12})]; }
    catch { return []; }
  });
  const maps = preparedRecords.filter(r => institutionId && programId &&
    String(r.institutionId) === String(institutionId) && String(r.programId) === String(programId) &&
    validateAcademicRoadmap(r).length === 0).sort((a,b)=>b.catalogYear.localeCompare(a.catalogYear));
  const [selectedPath,setSelectedPath]=useState("");
  const map = maps.find(r=>r.catalogYear+":"+(r.pathwayKey||"general")===selectedPath)||maps[0];
  const [completed,setCompleted]=useState({});
  const progressKey=map ? [institutionId,programId,map.catalogYear,map.pathwayKey||"general",pace].join(":") : "";
  const done=completed[progressKey]||{};
  const earned=map?map.terms.reduce((sum,t,i)=>sum+t.courses.reduce((n,c,j)=>n+(done[i+":"+j]?c.credits:0),0),0):0;
  const branding = institutionBrand || map?.branding || {};
  const color = /^#[0-9a-f]{6}$/i.test(branding.primaryColor || "") ? branding.primaryColor : "#07355b";
  const logo = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(branding.logoData || "") ? branding.logoData : null;
  async function download() {
    if (!map) return;
    try {
      setError("");
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      let y = 16;
      drawCompassUBrand(doc,{x:15,y:10,size:12});
      if (logo) {
        const info = doc.getImageProperties(logo);
        const scale = Math.min(42/info.width,18/info.height);
        doc.addImage(logo,info.fileType,150,10,info.width*scale,info.height*scale);
      }
      y=35;
      doc.setFillColor(color); doc.rect(15,y,180,2,"F"); y+=8;
      function line(value,size=11,bold=false) {
        doc.setFont("helvetica",bold?"bold":"normal");
        doc.setFontSize(size); doc.setTextColor(25,45,65);
        for (const part of doc.splitTextToSize(String(value),180)) {
          if(y>275){doc.addPage();y=18;}
          doc.text(part,15,y);y+=size*.45+2;
        }
      }
      line(map.institutionName,14,true);
      line("Academic Roadmap",20,true);
      line(map.programName+" | "+map.degree,14,true);
      line("Catalog: "+map.catalogYear+" | Credits: "+map.totalCredits);
      for(const term of map.terms){
        if(y>245){doc.addPage();y=18;}
        y+=4;line(term.name+" | "+term.courses.reduce((n,c)=>n+c.credits,0)+" credits",13,true);
        for(const course of term.courses) {
          line(course.code+" - "+course.title+" ("+course.credits+" credits)");
          if(course.prerequisites && (!Array.isArray(course.prerequisites) || course.prerequisites.length)) line("Prerequisites: "+(Array.isArray(course.prerequisites)?course.prerequisites.join(", "):String(course.prerequisites)),9);
        }
      }
      y+=4;line("Official catalog: "+map.sourceUrl);
      if(map.planningStatus==="generated") line("Developed by CompassU from the institutional academic catalog. Suggested planning sequence, not an official institutional degree audit.");
      line("Review this plan with your academic advisor. Course availability and individual requirements may vary.");
      doc.save("CompassU-Academic-Roadmap-"+String(programId).replace(/[^a-zA-Z0-9_-]/g,"")+"-"+(map.pathwayKey||"general")+".pdf");
    } catch {setError("Unable to generate the PDF. Please try again.");}
  }
  return <div style={{marginTop:8}}>
    <button type="button" className="btn" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Hide Academic Map":"View Academic Map"}</button>
    {" "}<button type="button" className="btn" disabled={!map} onClick={download}>Download PDF</button>
    {error && <p role="alert">{error}</p>}
    {open && <section className="card" aria-label={"Academic map for "+programName} style={{marginTop:10}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,flexWrap:"wrap",borderBottom:"3px solid "+color,paddingBottom:10}}>
        <b style={{color:"#07355b"}}>CompassU</b>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          {logo && <img src={logo} alt={institutionName+" logo"} style={{maxWidth:120,maxHeight:52,objectFit:"contain"}} />}
          <b>{institutionName}</b>
        </div>
      </div>
      <h3>{programName}</h3>
      {records.some(r=>Array.isArray(r?.courses))&&<label>Study pace <select value={pace} onChange={e=>setPace(e.target.value)}><option value="full">Full-time</option><option value="part">Part-time</option></select></label>}
      {loading ? <p role="status">Loading academic map…</p> : !map ? <p role="status">A verified academic map for this program is not yet available. Please consult your institution's academic catalog or advisor.</p> : <>
        {maps.length>1&&<label>Choose academic pathway <select value={map.catalogYear+":"+(map.pathwayKey||"general")} onChange={e=>setSelectedPath(e.target.value)}>{maps.map(r=><option key={r.catalogYear+":"+(r.pathwayKey||"general")} value={r.catalogYear+":"+(r.pathwayKey||"general")}>{r.programName} — {r.degree} ({r.catalogYear})</option>)}</select></label>}
        <p>{map.degree} · {map.totalCredits} credits · Catalog {map.catalogYear}</p>
        <div style={{margin:"12px 0"}}><b>My planning progress</b><p>{earned} of {map.totalCredits} credits marked complete</p><progress max={map.totalCredits} value={earned} style={{width:"100%"}}/><p className="small muted">Self-reported for this session only. Not an official transcript or degree audit.</p></div>
        {map.terms.map((term,i)=><div key={i} style={{marginBottom:12}}><b>{term.name} · {term.courses.reduce((n,c)=>n+c.credits,0)} credits</b><ul>{term.courses.map((c,j)=><li key={j}><label><input type="checkbox" checked={!!done[i+":"+j]} onChange={e=>{const checked=e.target.checked;setCompleted(prev=>({...prev,[progressKey]:{...prev[progressKey],[i+":"+j]:checked}}));}}/> {c.code} — {c.title} ({c.credits} credits)</label>{c.prerequisites&&<div className="small muted">Prerequisites: {Array.isArray(c.prerequisites)?c.prerequisites.join(", "):String(c.prerequisites)}</div>}</li>)}</ul></div>)}
        <a href={map.sourceUrl} target="_blank" rel="noopener noreferrer">Official academic catalog</a>
        <p className="small muted">Review this plan with your academic advisor.</p>
      </>}
    </section>}
  </div>;
}
