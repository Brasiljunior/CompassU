"use client";
import { useState } from "react";
import { academicRoadmaps, validateAcademicRoadmap } from "../lib/academicRoadmaps.mjs";
import { drawCompassUBrand } from "./pdfBrand";

export default function AcademicRoadmap({institutionId, institutionName, programId, programName}) {
  const [open,setOpen] = useState(false);
  const [error,setError] = useState("");
  const maps = academicRoadmaps.filter(r => institutionId && programId &&
    String(r.institutionId) === String(institutionId) && String(r.programId) === String(programId) &&
    validateAcademicRoadmap(r).length === 0).sort((a,b)=>b.catalogYear.localeCompare(a.catalogYear));
  const map = maps[0];
  async function download() {
    if (!map) return;
    try {
      setError("");
      const { jsPDF } = await import("jspdf");
      const doc = new jsPDF();
      let y = 16;
      drawCompassUBrand(doc,{x:15,y:10,size:12});
      y=32;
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
        y+=4;line(term.name,13,true);
        for(const course of term.courses) line(course.code+" - "+course.title+" ("+course.credits+" credits)");
      }
      y+=4;line("Official catalog: "+map.sourceUrl);
      line("Review this plan with your academic advisor. Course availability and individual requirements may vary.");
      doc.save("CompassU-Academic-Roadmap-"+String(programId).replace(/[^a-zA-Z0-9_-]/g,"")+".pdf");
    } catch {setError("Unable to generate the PDF. Please try again.");}
  }
  return <div style={{marginTop:8}}>
    <button type="button" className="btn" aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{open?"Hide Academic Map":"View Academic Map"}</button>
    {" "}<button type="button" className="btn" disabled={!map} onClick={download}>Download PDF</button>
    {error && <p role="alert">{error}</p>}
    {open && <section className="card" aria-label={"Academic map for "+programName} style={{marginTop:10}}>
      <div className="small muted">CompassU | {institutionName}</div>
      <h3>{programName}</h3>
      {!map ? <p role="status">A verified academic map for this program is not yet available. Please consult your institution's academic catalog or advisor.</p> : <>
        <p>{map.degree} · {map.totalCredits} credits · Catalog {map.catalogYear}</p>
        {map.terms.map((term,i)=><div key={i} style={{marginBottom:12}}><b>{term.name}</b><ul>{term.courses.map((c,j)=><li key={j}>{c.code} — {c.title} ({c.credits} credits)</li>)}</ul></div>)}
        <a href={map.sourceUrl} target="_blank" rel="noopener noreferrer">Official academic catalog</a>
        <p className="small muted">Review this plan with your academic advisor.</p>
      </>}
    </section>}
  </div>;
}
