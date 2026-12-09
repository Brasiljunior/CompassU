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
  async function loadOverview(id,accessToken) {
    setOverview(null);setSelected(id);setMessage("");
    const response=await fetch(url+"/rest/v1/rpc/institutional_portal_overview",{method:"POST",headers:{apikey:key,Authorization:"Bearer "+accessToken,"Content-Type":"application/json"},body:JSON.stringify({p_tenant_id:id})});
    if(!response.ok) throw new Error("Institutional statistics unavailable. Sign in again if your access has expired.");
    setOverview(await response.json());
  }
  async function login(e) {
    e.preventDefault();
    if (!configured || busy) return;
    setBusy(true); setMessage(""); setMemberships([]);
    try {
      const response=await fetch(url+"/auth/v1/token?grant_type=password",{method:"POST",headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify({email,password})});
      const session=await response.json();
      if(!response.ok || !session.access_token || !session.user?.id) throw new Error("Unable to sign in. Check your credentials.");
      const result=await fetch(url+"/rest/v1/institution_memberships?select=tenant_institution_id,role,tenant_institutions!inner(name,active,institutions!inner(sector))&tenant_institutions.active=eq.true&tenant_institutions.institutions.sector=in.(1,2,3,4,5,6)&role=eq.institution_admin&active=eq.true&user_id=eq."+encodeURIComponent(session.user.id),{headers:{apikey:key,Authorization:"Bearer "+session.access_token}});
      if(!result.ok) throw new Error("Unable to verify institutional access.");
      const rows=await result.json();
      if(!Array.isArray(rows)||!rows.length) throw new Error("This account does not have an active college or university administrator membership.");
      setMemberships(rows);
      setToken(session.access_token);
      await loadOverview(rows[0].tenant_institution_id,session.access_token);
    } catch(error) {setMessage(error.message || "Unable to sign in.");}
    finally {setPassword("");setBusy(false);}
  }
  return <main style={{maxWidth:1120,margin:"48px auto",padding:24}}>
    <a href="/">← CompassU home</a>
    <h1>CompassU Institutional Intelligence</h1>
    <p>Secure access for authorized college and university representatives.</p>
    {!configured && <p role="alert">Institutional test environment is not configured.</p>}
    {memberships.length ? <section>
      <div style={{display:"flex",justifyContent:"space-between",gap:12,flexWrap:"wrap",alignItems:"center"}}><h2>Executive Dashboard</h2><button className="btn ghost" disabled={busy} onClick={()=>{setToken("");setMemberships([]);setOverview(null);setSelected("");setMessage("");}}>Sign out</button></div>
      <label>Home institution <select value={selected} disabled={busy} onChange={async e=>{setBusy(true);try{await loadOverview(e.target.value,token);}catch(error){setMessage(error.message);}finally{setBusy(false);}}}>{memberships.map(m=><option key={m.tenant_institution_id} value={m.tenant_institution_id}>{m.tenant_institutions?.name || "Institution"}</option>)}</select></label>
      <p>All-time participation · verified institutional assignments and assessment affiliations only</p>
      {busy?<p>Loading institutional statistics…</p>:overview?<><div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(175px,1fr))",gap:16,margin:"24px 0"}}>{[["Assigned students","assigned_students"],["Assessments started","started_students"],["Assessments completed","completed_students"],["Outstanding assessments","outstanding_students"],["Completion rate","completion_rate"]].map(([label,k])=><article key={k} style={{border:"1px solid #dce5ef",borderRadius:14,padding:20,background:"#fff",color:"#14284e"}}><div>{label}</div><strong style={{fontSize:32}}>{overview[k]==null?"—":Number(overview[k]).toLocaleString()+(k==="completion_rate"?"%":"")}</strong></article>)}</div>
      {overview.assigned_students===0?<p>No verified student assignments are available. This does not mean the institution has no CompassU users.</p>:<><h3>Assessment completion</h3><progress max={100} value={overview.completion_rate||0} style={{width:"100%"}}/><p>{overview.completed_students} of {overview.assigned_students} assigned students completed an affiliated assessment.</p></>}</>:<p>Statistics unavailable.</p>}
      <button className="btn ghost" disabled={busy} onClick={async()=>{setBusy(true);try{await loadOverview(selected,token);}catch(error){setMessage(error.message);}finally{setBusy(false);}}}>Refresh statistics</button>
      </section> :
    <form onSubmit={login} style={{display:"grid",gap:16,maxWidth:440}}>
      <label>Institutional email<input style={{display:"block",width:"100%"}} type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input style={{display:"block",width:"100%"}} type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button className="btn primary" disabled={!configured||busy}>{busy?"Verifying…":"Institutional Log In"}</button>
    </form>}
    <p role="status">{message}</p>
    <p>Access is invitation only. Contact your CompassU administrator for assistance.</p>
  </main>;
}
