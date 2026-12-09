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
      setMessage("Institutional membership verified. Dashboard access is not yet enabled.");
    } catch(error) {setMessage(error.message || "Unable to sign in.");}
    finally {setPassword("");setBusy(false);}
  }
  return <main style={{maxWidth:720,margin:"48px auto",padding:24}}>
    <a href="/">← CompassU home</a>
    <h1>CompassU Institutional Intelligence</h1>
    <p>Secure access for authorized college and university representatives.</p>
    {!configured && <p role="alert">Institutional test environment is not configured.</p>}
    {memberships.length ? <section><h2>Membership verified</h2><p>{memberships.length} active institutional administrator membership(s).</p><ul>{memberships.map(m=><li key={m.tenant_institution_id}>{m.tenant_institutions?.name || "Institution"}</li>)}</ul><button className="btn ghost" onClick={()=>{setMemberships([]);setMessage("");}}>Return to sign in</button></section> :
    <form onSubmit={login} style={{display:"grid",gap:16,maxWidth:440}}>
      <label>Institutional email<input style={{display:"block",width:"100%"}} type="email" autoComplete="username" required value={email} onChange={e=>setEmail(e.target.value)}/></label>
      <label>Password<input style={{display:"block",width:"100%"}} type="password" autoComplete="current-password" required value={password} onChange={e=>setPassword(e.target.value)}/></label>
      <button className="btn primary" disabled={!configured||busy}>{busy?"Verifying…":"Institutional Log In"}</button>
    </form>}
    <p role="status">{message}</p>
    <p>Access is invitation only. Contact your CompassU administrator for assistance.</p>
  </main>;
}
