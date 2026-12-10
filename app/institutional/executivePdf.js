import {drawCompassUBrand,COMPASSU_PDF_COLORS} from "../pdfBrand";
export async function downloadExecutivePdf({institution,overview,trends,analytics,outreach,report='executive'}){
 const {jsPDF}=await import("jspdf");
 const doc=new jsPDF({unit:"mm",format:"a4"});
 const {navy,teal}=COMPASSU_PDF_COLORS;
 let y=0;
 function header(){doc.setFillColor(...navy);doc.rect(0,0,210,29,"F");drawCompassUBrand(doc,{x:14,y:6,size:16,onDark:true});y=40;}
 function ensure(h){if(y+h>278){doc.addPage();header();}}
 function line(value,{bold=false,size=10}={}){doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(...navy);const lines=doc.splitTextToSize(String(value),182);for(const l of lines){ensure(6);doc.setFont("helvetica",bold?"bold":"normal");doc.setFontSize(size);doc.setTextColor(...navy);doc.text(l,14,y);y+=6;}}
 function section(label){ensure(18);y+=4;doc.setDrawColor(...teal);doc.line(14,y,196,y);y+=7;line(label,{bold:true,size:13});}
 const titles={executive:"Institutional Executive Summary",participation:"Assessment Participation Report",interests:"Academic and Career Interests Report",outreach:"Advising and Outreach Summary"};
 if(!Object.hasOwn(titles,report))throw Error("Unknown report");
 header();line(titles[report],{bold:true,size:17});line(institution,{bold:true,size:12});line("Generated (UTC): "+new Date().toISOString());line("Verified institutional assignments and affiliated assessments.");
 if(report==="executive"||report==="participation"||report==="outreach"){
 section("Participation and completion");
 for(const [label,k] of [["Assigned students","assigned_students"],["Started students","started_students"],["Completed students","completed_students"],["Outstanding assessments","outstanding_students"],["Completion rate (%)","completion_rate"]])line(label+": "+(overview[k]??"Unavailable"));
 }
 if(report==="outreach"){section("Suggested outreach");line("Not started: "+Math.max(0,overview.assigned_students-overview.started_students)+" - encourage participation.");line("Started but incomplete: "+Math.max(0,overview.started_students-overview.completed_students)+" - offer completion assistance.");line("Completed: "+overview.completed_students+" - review authorized results during advising.");line("These categories are not predictive risk indicators.");if(!Array.isArray(outreach))throw Error("Outreach roster unavailable");line("Confidential student contact information — authorized institutional use only.");for(const [status,label] of [["Started","Started but not completed"],["Not started","Not started"]]){section(label);const rows=outreach.filter(r=>r.assessment_status===status);line("Students: "+rows.length);for(const r of rows){ensure(12);line(r.student_name||"Name unavailable",{bold:true});line(r.email||"Email unavailable");}}}
 if(report==="executive"||report==="participation"){
 section("Monthly first completions (UTC)");
 if(trends)for(const t of trends)line(t.month+": "+(t.suppressed?"Withheld":t.students??"Unavailable"));else line("Unavailable");
 line("Current month is partial.");
 }
 if(report==="executive"||report==="interests"){
 for(const [label,rows] of [["Top five recommended majors",analytics?.majors],["Top five associated career clusters",analytics?.clusters]]){section(label);if(!rows)line("Unavailable");else if(!rows.length)line("No reportable groups.");else for(const r of rows.slice(0,5))line(r.name+": "+r.students);}
 section("Interpretation");line("Recommendations reflect each student's top five stored majors from latest authorized completed assessments, not declared majors or enrollment. Small groups are withheld.");
 }
 for(let i=1;i<=doc.getNumberOfPages();i++){doc.setPage(i);doc.setFontSize(9);doc.setTextColor(...navy);doc.text("CompassU | Institutional use",14,289);doc.text(String(i)+" / "+doc.getNumberOfPages(),196,289,{align:"right"});}
 doc.save("compassu-institutional-"+report+".pdf");
}
