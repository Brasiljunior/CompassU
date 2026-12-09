import {drawCompassUBrand,COMPASSU_PDF_COLORS} from "../pdfBrand";
export async function downloadExecutivePdf({institution,overview,trends,analytics}){
 const {jsPDF}=await import("jspdf");
 const doc=new jsPDF({unit:"mm",format:"a4"});
 const {navy,teal}=COMPASSU_PDF_COLORS;
 let y=0;
 function header(){doc.setFillColor(...navy);doc.rect(0,0,210,29,"F");drawCompassUBrand(doc,{x:14,y:6,size:16,onDark:true});y=40;}
 function ensure(h){if(y+h>278){doc.addPage();header();}}
 function line(value,{bold=false,size=10}={}){doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(...navy);const lines=doc.splitTextToSize(String(value),182);for(const l of lines){ensure(6);doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(...navy);doc.text(l,14,y);y+=6;}}
 function section(label){ensure(18);y+=4;doc.setDrawColor(...teal);doc.line(14,y,196,y);y+=7;line(label,{bold:true,size:13});}
 header();line("Institutional Executive Summary",{bold:true,size:17});line(institution,{bold:true,size:12});line("Generated (UTC): "+new Date().toISOString());line("Verified institutional assignments and affiliated assessments.");
 section("Participation and completion");
 for(const [label,k] of [["Assigned students","assigned_students"],["Started students","started_students"],["Completed students","completed_students"],["Outstanding assessments","outstanding_students"],["Completion rate (%)","completion_rate"]])line(label+": "+(overview[k]??"Unavailable"));
 section("Monthly first completions (UTC)");
 if(trends)for(const t of trends)line(t.month+": "+(t.suppressed?"Withheld":t.students??"Unavailable"));else line("Unavailable");
 line("Current month is partial.");
 for(const [label,rows] of [["Top stored recommended majors",analytics?.majors],["Career clusters associated with top majors",analytics?.clusters]]){section(label);if(!rows)line("Unavailable");else if(!rows.length)line("No reportable groups.");else for(const r of rows)line(r.name+": "+r.students);}
 section("Interpretation");line("Recommendations reflect top stored majors from latest authorized completed assessments, not declared majors or enrollment. Small groups are withheld.");
 for(let i=1;i<=doc.getNumberOfPages();i++){doc.setPage(i);doc.setFontSize(9);doc.setTextColor(...navy);doc.text("CompassU | Institutional use",14,289);doc.text(String(i)+" / "+doc.getNumberOfPages(),196,289,{align:"right"});}
 doc.save("compassu-institutional-executive-summary.pdf");
}
