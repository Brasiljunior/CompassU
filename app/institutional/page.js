"use client";
import { useState } from "react";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const configured = url === "https://myiusiynsdxsnwbtngad.supabase.co" && !!key;

export default function InstitutionalPortal() {
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [memberships,setMemberships]=useState([]);
  const [token,setToken]=useState("");
  const [selected,setSelected]=useState("");
  const [overview,setOverview]=useState(null);
  const [trends,setTrends]=useState(null),[trendError,setTrendError]=useState("");
  const [analytics,setAnalytics]=useState(null),[analyticsError,setAnalyticsError]=useState("");
  const [students,setStudents]=useState(null);
  const [offset,setOffset]=useState(0);
  const [rosterError,setRosterError]=useState("");
  const [search,setSearch]=useState(""),[status,setStatus]=useState("");
  const [appliedSearch,setAppliedSearch]=useState(""),[appliedStatus,setAppliedStatus]=useState("");
  const [detail,setDetail]=useState(null);
  const [majorResults,setMajorResults]=useState(null),[majorError,setMajorError]=useState("");
  async function downloadPdf(report='executive'){
    if(busy||!overview||!selected)return;
    setBusy(true);setMessage("");
    try{const {downloadExecutivePdf}=await import("./executivePdf");await downloadExecutivePdf({institution:memberships.find(m=>m.tenant_institution_id===selected)?.tenant_institutions?.name||"Institution",overview,trends,analytics,report});}catch(e){setMessage("Unable to generate executive PDF.");}finally{setBusy(false);}
  }
  function downloadSummary(){
    if(busy||!overview||!selected)return;
    const institution=memberships.find(m=>m.tenant_institution_id===selected)?.tenant_institutions?.name||"Institution";
    const rows=[["CompassU institutional executive summary"],["Institution",institution],["Generated UTC",new Date().toISOString()],["Scope","Verified institutional assignments and affiliated assessments"],["Metric","Value"],...([["Assigned students","assigned_students"],["Started students","started_students"],["Completed students","completed_students"],["Outstanding assessments","outstanding_students"],["Completion rate (%)","completion_rate"]].map(([label,k])=>[label,overview[k]??"Unavailable"])),[],["Monthly first completions (UTC)","Students"],...(trends?trends.map(t=>[t.month,t.suppressed?"Withheld":t.students??"Unavailable"]):[["Unavailable"]]),[],["Top stored recommended majors","Students"],...(analytics?analytics.majors.map(m=>[m.name,m.students]):[["Unavailable"]]),[],["Career clusters associated with top majors","Students"],...(analytics?analytics.clusters.map(m=>[m.name,m.students]):[["Unavailable"]]),["Recommendations are not declared majors or enrollment. Small groups are withheld. Current month is partial."]];
    const cell=value=>{let v=String(value??"");if(/^[\s]*[=+@-]/.test(v)||/^[\t\r\n]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
    const blob=new Blob(["\uFEFF"+rows.map(row=>row.map(cell).join(",")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const objectUrl=URL.createObjectURL(blob);const link=document.createElement("a");link.href=objectUrl;link.download="compassu-institutional-summary.csv";document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),1000);
  }
  async function openMajors(attempt){
    setBusy(true);setMajorResults(null);setMajorError("");setMessage("");
    try{const response=await fetch(url+"/rest/v1/rpc/institutional_portal_major_results",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:selected,p_attempt_id:attempt})});if(!response.ok)throw Error(response.status===403?"Assessment results are not authorized for this institution.":"Academic recommendations unavailable.");const rows=await response.json();if(!Array.isArray(rows))throw Error("Academic recommendations unavailable.");setMajorResults(rows);}catch(e){setMajorError(e.message);}finally{setBusy(false);}
  }
  async function openStudent(id){
    setBusy(true);setDetail(null);setMajorResults(null);setMajorError("");setMessage("");
    try{const response=await fetch(url+"/rest/v1/rpc/institutional_portal_student_detail",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:selected,p_student_id:id})});if(!response.ok)throw Error("Student details unavailable.");setDetail(await response.json());}catch(e){setMessage(e.message);}finally{setBusy(false);}
  }
  async function loadStudents(id,accessToken,start=0,query=appliedSearch,filter=appliedStatus){
    setDetail(null);setMajorResults(null);setMajorError("");setStudents(null);setRosterError("");setOffset(start);
    try{
      const response=await fetch(url+"/rest/v1/rpc/institutional_portal_students_filtered",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:id,p_limit:50,p_offset:start,p_search:query,p_status:filter})});
      if(!response.ok)throw Error("Student roster unavailable.");
      const rows=await response.json();if(!Array.isArray(rows))throw Error("Student roster unavailable.");
      setStudents(rows);
    }catch(error){setRosterError(error.message);}
  }
  async function loadOverview(id,accessToken) {
    setDetail(null);setMajorResults(null);setMajorError("");setOverview(null);setAnalytics(null);setAnalyticsError("");setTrends(null);setTrendError("");setStudents(null);setRosterError("");setOffset(0);setSelected(id);setMessage("");
    const response=await fetch(url+"/rest/v1/rpc/institutional_portal_overview",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:id})});
    if(!response.ok) throw new Error("Institutional statistics unavailable. Sign in again if your access has expired.");
    setOverview(await response.json());setSearch("");setStatus("");setAppliedSearch("");setAppliedStatus("");await loadStudents(id,accessToken,0,"","");
    try { const res=await fetch(url+"/rest/v1/rpc/institutional_portal_recommendation_analytics",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:id})}); if(!res.ok) throw Error("Recommendation analytics unavailable."); const data=await res.json(); if(!Array.isArray(data.majors)||!Array.isArray(data.clusters)) throw Error("Recommendation analytics unavailable."); setAnalytics(data); } catch(e){setAnalyticsError(e.message);}
    try {const res=await fetch(url+"/rest/v1/rpc/institutional_portal_monthly_trends",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:id})});if(!res.ok)throw Error("Monthly trends unavailable.");const rows=await res.json();if(!Array.isArray(rows))throw Error("Monthly trends unavailable.");setTrends(rows);}catch(e){setTrendError(e.message);}
  }
  async function login(e) {
    e.preventDefault();
    if (!configured || busy) return;
    const form=e.currentTarget;
    const fields=new FormData(form);
    const loginEmail=String(fields.get("email")||email).trim();
    const loginPassword=String(fields.get("password")||password);
    if(!loginEmail||!loginPassword){setMessage("Enter your institutional email and password.");return;}
    setBusy(true); setMessage("Verifying institutional credentials…"); setMemberships([]);setToken("");setDetail(null);setMajorResults(null);setMajorError("");
    try {
      const response=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},signal:AbortSignal.timeout(20000),body:JSON.stringify({email:loginEmail,password:loginPassword})});
      const session=await response.json();
      if(!response.ok || !session.access_token || !session.user?.id) throw new Error("Unable to sign in. Check your credentials.");
      const result=await fetch(url+"/rest/v1/institution_memberships?select=tenant_institution_id,role,tenant_institutions!inner(name,active,institutions!inner(sector))&tenant_institutions.active=eq.true&tenant_institutions.institutions.sector=in.(1,2,3,4,5,6)&role=eq.institution_admin&active=eq.true&user_id=eq."+encodeURIComponent(session.user.id),{signal:AbortSignal.timeout(20000),headers:{apikey:key,Authorization:"Bearer "+session.access_token}});
      if(!result.ok) throw new Error("Unable to verify institutional access.");
      const rows=await result.json();
      if(!Array.isArray(rows)||!rows.length) throw new Error("This account does not have an active college or university administrator membership.");
      setMemberships(rows);
      setToken(session.access_token);
      await loadOverview(rows[0].tenant_institution_id,session.access_token);
    } catch(error) {setMessage(error.name==="TimeoutError"?"The login request timed out. Please try again.":error.message || "Unable to sign in.");}
    finally {setPassword("");setBusy(false);}
  }
  return <main style={{maxWidth:1120,margin:"48px auto",padding:24}}>
    <a href="/">← CompassU home</a>
    <h1>CompassU Institutional Intelligence</h1>
    <p>Secure access for authorized college and university representatives.</p>
    {!configured && <p role="alert">Institutional test environment is not configured.</p>}
    {memberships.length ? <section>
      <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}><h2>Executive Dashboard</h2><button className="btn ghost" disabled={busy||!overview} onClick={downloadSummary}>Download executive summary (CSV)</button><button className="btn ghost" disabled={busy||!overview} onClick={()=>downloadPdf()}>Download executive summary (PDF)</button><button className="btn ghost" disabled={busy} onClick={()=>{setToken("");setMemberships([]);setDetail(null);setMajorResults(null);setMajorError("");setOverview(null);setAnalytics(null);setAnalyticsError("");setTrends(null);setTrendError("");setStudents(null);setRosterError("");setOffset(0);setSearch("");setStatus("");setAppliedSearch("");setAppliedStatus("");setSelected("");setMessage("");}}>Sign out</button></div>
      <label>Home institution <select value={selected} disabled={busy} onChange={async e=>{setBusy(true);try{await loadOverview(e.target.value,token);}catch(error){setMessage(error.message);}finally{setBusy(false);}}}>{memberships.map(m=><option key={m.tenant_institution_id} value={m.tenant_institution_id}>{m.tenant_institutions?.name || "Institution"}</option>)}</select></label>
      <p>All-time participation · verified institutional assignments and assessment affiliations only</p>
      {busy?<p>Loading institutional statistics…</p>:overview?<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))",gap:16,margin:"24px 0"}}>{[["Assigned students","assigned_students"],["Assessments started","started_students"],["Assessments completed","completed_students"],["Outstanding assessments","outstanding_students"],["Completion rate","completion_rate"]].map(([label,k])=><article key={k} style={{border:"1px solid #dce5ef",borderRadius:14,padding:20,background:"#fff",color:"#14284e"}}><div>{label}</div><strong style={{fontSize:32}}>{overview[k]==null?"—":Number(overview[k]).toLocaleString()+(k==="completion_rate"?"%":"")}</strong></article>)}</div>
      {overview.assigned_students===0?<p>No verified student assignments are available. This does not mean the institution has no CompassU users.</p>:<><h3>Assessment completion</h3><progress max={100} value={overview.completion_rate||0} style={{width:"100%"}}/><p>{overview.completed_students} of {overview.assigned_students} assigned students completed an affiliated assessment.</p></>}</>:<p>Statistics unavailable.</p>}
      <button className="btn ghost" disabled={busy} onClick={async()=>{setBusy(true);try{await loadOverview(selected,token);}catch(error){setMessage(error.message);}finally{setBusy(false);}}}>Refresh statistics</button>
      {overview&&!busy&&<section style={{marginTop:32}}><h2>Advising and Outreach Priorities</h2><p>Suggested actions based on verified assessment participation, not predictions of student risk.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:16}}>{[["Not started",Math.max(0,Number(overview.assigned_students)-Number(overview.started_students)),"Invite students to begin their assessment."],["Started",Math.max(0,Number(overview.started_students)-Number(overview.completed_students)),"Offer assistance to students with unfinished assessments."],["Completed",Number(overview.completed_students),"Review authorized results during academic advising."]].map(([filter,count,description])=><article key={filter} style={{border:"1px solid #dce5ef",borderRadius:14,padding:20}}><h3>{filter}</h3><strong style={{fontSize:30}}>{Number.isFinite(count)?count.toLocaleString():"—"}</strong><p>{description}</p><button className="btn ghost" disabled={busy||!Number.isFinite(count)||count===0} onClick={async()=>{setSearch("");setAppliedSearch("");setStatus(filter);setAppliedStatus(filter);setBusy(true);try{await loadStudents(selected,token,0,"",filter);}finally{setBusy(false);document.getElementById("institutional-student-management")?.scrollIntoView({block:"start"});}}}>View students</button></article>)}</div></section>}<section style={{marginTop:32}}><h2>Institutional Reporting Center</h2><p>Download aggregate reports for institutional planning. Reports exclude individual student records.</p><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:16}}>{[["participation","Assessment Participation","Completion statistics and monthly first completions."],["interests","Academic and Career Interests","Top stored majors and associated career clusters."],["outreach","Advising and Outreach","Participation-based outreach priorities."]].map(([id,title,description])=><article key={id} style={{border:"1px solid #dce5ef",borderRadius:14,padding:20}}><h3>{title}</h3><p>{description}</p><button className="btn ghost" disabled={busy||!overview||(id==="interests"&&!analytics)||(id==="participation"&&!trends)} onClick={()=>downloadPdf(id)}>Download PDF</button></article>)}</div></section><section style={{marginTop:32}}><h2>Monthly Assessment Trends</h2><p>First completed assessment per verified student, by UTC calendar month. Current month is partial. Small nonzero counts are withheld.</p>{trendError?<p role="alert">{trendError}</p>:trends?<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Month</th><th>First completions</th></tr></thead><tbody>{trends.map(row=><tr key={row.month}><td>{row.month}</td><td>{row.suppressed?"Withheld":row.students??"Unavailable"}{!row.suppressed&&Number.isFinite(row.students)&&<progress aria-label={row.month+" first completions"} style={{marginLeft:12,width:"50%"}} max={Math.max(1,...trends.map(t=>t.students||0))} value={row.students}/>}</td></tr>)}</tbody></table></div>:<p>Monthly trends not available yet.</p>}</section><section style={{marginTop:32}}><h2>Academic and Career Insights</h2><p>Top stored major from each student’s latest authorized completed assessment. Recommendations are not enrollment or declared majors. Groups with fewer than five students are omitted.</p>{analyticsError?<p role="alert">{analyticsError}</p>:analytics?<div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:20}}>{[["Top recommended majors",analytics.majors],["Career clusters associated with top majors",analytics.clusters]].map(([label,rows])=><article key={label} style={{border:"1px solid #dce5ef",borderRadius:14,padding:20}}><h3>{label}</h3>{rows.length?<table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Recommendation</th><th>Students</th></tr></thead><tbody>{rows.map(row=><tr key={row.name}><td>{row.name}</td><td>{row.students}</td></tr>)}</tbody></table>:<p>No reportable groups.</p>}</article>)}</div>:<p>Recommendation analytics not available yet.</p>}</section><section id="institutional-student-management" style={{marginTop:32}}><h2>Student Management</h2><p>Verified students and affiliated assessment activity only.</p><form style={{display:"flex",gap:12,flexWrap:"wrap",alignItems:"end"}} onSubmit={async e=>{e.preventDefault();setBusy(true);setAppliedSearch(search);setAppliedStatus(status);try{await loadStudents(selected,token,0,search,status);}finally{setBusy(false);}}}><label>Search student name<input value={search} maxLength={120} onChange={e=>setSearch(e.target.value)}/></label><label>Assessment status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="">All statuses</option><option>Completed</option><option>Started</option><option>Not started</option></select></label><button className="btn primary" disabled={busy}>Apply filters</button><button type="button" className="btn ghost" disabled={busy} onClick={async()=>{setSearch("");setStatus("");setAppliedSearch("");setAppliedStatus("");setBusy(true);try{await loadStudents(selected,token,0,"","");}finally{setBusy(false);}}}>Clear filters</button></form>
      {rosterError?<p role="alert">{rosterError}</p>:busy||students===null?<p>Student roster loading or unavailable.</p>:students.length===0?<p>No verified students on this page.</p>:<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left",borderCollapse:"collapse"}}><thead><tr><th>Student</th><th>Assessment status</th><th>Last activity</th><th>Actions</th></tr></thead><tbody>{students.map(s=><tr key={s.student_id}><td style={{padding:"12px 8px"}}>{[s.first_name,s.last_name].filter(Boolean).join(" ")||"Name unavailable"}</td><td>{s.assessment_status}</td><td>{s.last_activity?new Date(s.last_activity).toLocaleDateString():"—"}</td><td><button className="btn ghost" disabled={busy} onClick={()=>openStudent(s.student_id)}>View history</button></td></tr>)}</tbody></table></div>}
      <div style={{display:"flex",gap:12,alignItems:"center",marginTop:16}}><button className="btn ghost" disabled={busy||offset===0} onClick={async()=>{setBusy(true);try{await loadStudents(selected,token,Math.max(0,offset-50));}finally{setBusy(false);}}}>Previous</button><span>Page {Math.floor(offset/50)+1}</span><button className="btn ghost" disabled={busy||!students||students.length<50} onClick={async()=>{setBusy(true);try{await loadStudents(selected,token,offset+50);}finally{setBusy(false);}}}>Next</button></div>{detail&&<article style={{marginTop:24,border:"1px solid #dce5ef",borderRadius:14,padding:20}}><button className="btn ghost" disabled={busy} onClick={()=>{setDetail(null);setMajorResults(null);setMajorError("");}}>Close details</button><h3>{[detail.first_name,detail.last_name].filter(Boolean).join(" ")||"Student"} — Assessment history</h3><p>Verified institutional assessments only. Showing up to 100 most recent attempts.</p>{detail.attempts?.length?<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Status</th><th>Started</th><th>Completed</th><th>Recommendations</th></tr></thead><tbody>{detail.attempts.map(a=><tr key={a.id}><td>{a.status}</td><td>{a.started_at?new Date(a.started_at).toLocaleDateString():"—"}</td><td>{a.completed_at?new Date(a.completed_at).toLocaleDateString():"—"}</td><td>{a.status==="completed"?<button className="btn ghost" disabled={busy} onClick={()=>openMajors(a.id)}>View majors</button>:"—"}</td></tr>)}</tbody></table></div>:<p>No affiliated assessment history.</p>}{majorError&&<p role="alert">{majorError}</p>}{majorResults!==null&&<section><h3>Academic recommendations — selected assessment</h3><p>Stored assessment matches; not necessarily programs offered by the home institution.</p>{majorResults.length?<div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Rank</th><th>Major</th><th>Stored alignment score</th><th>CIP</th><th>Career cluster</th></tr></thead><tbody>{majorResults.map((m,i)=><tr key={i}><td>{m.rank}</td><td>{m.name}</td><td>{m.match_score??"—"}</td><td>{m.cip_code||"—"}</td><td>{m.career_cluster||"—"}</td></tr>)}</tbody></table></div>:<p>No stored major recommendations for this assessment.</p>}</section>}</article>}</section>
      </section> :
    <form onSubmit={login} style={{display:"grid",gap:16,maxWidth:440}}>
      <label>Institutional email<input style={{display:"block",width:"100%"}} name="email" type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input style={{display:"block",width:"100%"}} name="password" type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button type="submit" className="btn primary" disabled={!configured||busy}>{busy?"Verifying…":"Institutional Log In"}</button>
    <p role="status" aria-live="polite">{message}</p></form>}
    {memberships.length>0&&<p role="status">{message}</p>}
    <p>Access is invitation only. Contact your CompassU administrator for assistance.</p>
  </main>;
}
