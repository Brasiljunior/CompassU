"use client";
import {useState,useEffect} from "react";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const expectedUrl = process.env.NEXT_PUBLIC_VERCEL_ENV === "preview"
 ? "https://duzvkurlylnjixlhvwfk.supabase.co"
 : "https://xvvgalifibyqwebasalx.supabase.co";
const configured=url===expectedUrl&&!!key;
async function request(path,token,body){
 const r=await fetch(url+path,{signal:AbortSignal.timeout(15000),method:body===undefined?"GET":"POST",headers:{apikey:key,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json().catch(()=>null); if(!r.ok)throw Error("Request unsuccessful (HTTP "+r.status+"). "+(r.status===409?"Check whether the email already has an account.":r.status===401?"Please log in again.":r.status===403?"Master Administrator access required.":"Please try again or contact support.")); return data;
}
export default function Provision(){
 const [email,E]=useState(""),[password,P]=useState(""),[token,T]=useState(""),[institutions,I]=useState([]),[institution,S]=useState(""),[target,U]=useState(""),[message,M]=useState(""),[busy,B]=useState(false);
 const [directory,D]=useState([]),[invitations,SetInvitations]=useState([]);
 const [search,SetSearch]=useState(""),[statusFilter,SetStatusFilter]=useState("all");
 const visibleDirectory=directory.filter(d=>(!institution||d.institution_id===institution)&&(statusFilter==="all"||d.active===(statusFilter==="active"))&&[d.name,d.email,d.institution].some(v=>String(v||"").toLowerCase().includes(search.trim().toLowerCase())));
 const [first,SetFirst]=useState(""),[last,SetLast]=useState(""),[inviteEmail,SetInviteEmail]=useState("");
 const [resultsStatus,SetResultsStatus]=useState(null);
 async function checkResultsAccess() {
  if (!configured || !token || !institution || busy) return;
  B(true);
  SetResultsStatus(null);
  M("");
  try {
   const status = await request("/rest/v1/rpc/institution_admin_invitation_results_status",token,{p_tenant_id:institution});
   SetResultsStatus({institution,status});
  } catch (error) {
   M(error.message);
  } finally {
   B(false);
  }
 }
 async function submitInvitation(send) {
  if (busy) return;
  const selectedInstitution = institutions.find(item => item.id === institution);
  if (!token || !selectedInstitution) {
   M("Select an institution and verify your login.");
   return;
  }
  const recipient = inviteEmail.trim();
  if (!first.trim() || !last.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
   M("Enter a first name, last name and valid email address.");
   return;
  }
  if (send && !window.confirm("Send an institutional administrator invitation to " + recipient + " for " + selectedInstitution.name + "?")) return;

  B(true);
  M(send ? "Sending invitation…" : "Validating invitation details…");
  try {
   const result = await request("/functions/v1/invite-institution-admin", token, {
    first_name: first.trim(),
    last_name: last.trim(),
    email: recipient,
    tenant_id: selectedInstitution.id,
    validate_only: !send,
   });
   if (!send) {
    M(result?.validation_only ? "Invitation details validated." : "Validation unsuccessful.");
    return;
   }
   if (result?.status !== "sent") throw Error("Unexpected invitation status.");
   SetFirst("");
   SetLast("");
   SetInviteEmail("");
   M("Invitation sent to " + recipient + " for " + selectedInstitution.name + ".");
   const [directoryResult, invitationsResult] = await Promise.allSettled([
    request("/rest/v1/rpc/institutional_admin_directory", token, {}),
    request("/rest/v1/rpc/institution_admin_invitation_status", token, {}),
   ]);
   if (directoryResult.status === "fulfilled") D(directoryResult.value);
   if (invitationsResult.status === "fulfilled") SetInvitations(invitationsResult.value);
  } catch (error) {
   M(send
    ? "Could not confirm invitation delivery. Check invitation status and the administrator directory before retrying. " + (error.message.split(". ")[0] || "")
    : error.message);
  } finally {
   B(false);
  }
 }
 const [student,SetStudent]=useState(""),[evidence,SetEvidence]=useState("");
 const [attempt,A]=useState(""),[historicalEvidence,H]=useState("");
 async function verifyHistorical(e){e.preventDefault();if(!configured||!token||busy||!institution||!attempt.trim()||historicalEvidence.trim().length<8)return;
 if(!window.confirm("Confirm evidence establishes affiliation at the time of this assessment?"))return;
 B(true);M("");try{const result=await request("/rest/v1/rpc/verify_portal_historical_attempt",token,{p_attempt_id:attempt.trim(),p_tenant_id:institution,p_evidence:historicalEvidence.trim()});M(result);A("");H("");}catch(e){M(e.message);}finally{B(false);}}
 async function verifyStudent(e){e.preventDefault();if(!configured||!token||busy||!institution||!student.trim()||evidence.trim().length<8)return;
 if(!window.confirm("Verify this student's assignment to the selected institution?"))return;
 B(true);M("");try{const result=await request("/rest/v1/rpc/verify_portal_student_assignment",token,{p_user_email:student.trim(),p_tenant_id:institution,p_evidence:evidence.trim()});M(result);SetStudent("");SetEvidence("");}catch(e){M(e.message);}finally{B(false);}}
 async function authorize(access){if(!access||await request("/rest/v1/rpc/is_compassu_master_admin",access,{})!==true)throw Error("Master Administrator access required.");const rows=await request("/rest/v1/rpc/institutional_portal_access_list",access,{});I(rows.map(r=>({id:r.tenant_institution_id,name:r.tenant_institutions.name})));D(await request("/rest/v1/rpc/institutional_admin_directory",access,{}));SetInvitations(await request("/rest/v1/rpc/institution_admin_invitation_status",access,{}));T(access);}
 useEffect(()=>{if(!configured)return;let access;try{access=JSON.parse(localStorage.getItem("compassu_session")||"null")?.access_token;}catch{}if(!access)return;B(true);authorize(access).catch(()=>M("Please verify your Master Administrator credentials again.")).finally(()=>B(false));},[]);
 async function login(e){e.preventDefault();if(!configured||busy)return;B(true);M("");try{
 const s=await request("/auth/v1/token?grant_type=password",null,{email,password});
 await authorize(s.access_token);
 }catch(e){M(e.message);}finally{P("");B(false);}}
 async function change(active){if(!configured||!token||busy||!institution||! /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target.trim()))return;if(!window.confirm((active?"Activate":"Revoke")+" institutional administrator access for "+target+" at "+(institutions.find(i=>i.id===institution)?.name||"selected institution")+"?"))return;B(true);M("");try{
 if(await request("/rest/v1/rpc/is_compassu_master_admin",token,{})!==true)throw Error("Master Administrator access required.");
 const result=await request("/rest/v1/rpc/set_compassu_admin_membership",token,{p_user_email:target.trim(),p_role:"institution_admin",p_tenant_institution_id:institution,p_active:active});M(typeof result==="string"?result:"Request completed.");U("");D(await request("/rest/v1/rpc/institutional_admin_directory",token,{}));
 }catch(e){M(e.message);}finally{B(false);}}
 return <main style={{maxWidth:760,margin:"48px auto",padding:24}}><a href="/admin">Back to Master Administrator</a><h1>Institutional administrators</h1>{!configured?<p>Institutional configuration unavailable.</p>:!token?<form onSubmit={login} style={{display:"grid",gap:12}}><label>Master administrator email<input type="email" required value={email} onChange={e=>E(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>P(e.target.value)}/></label><button className="btn primary" disabled={busy}>Log in</button></form>:<><form onSubmit={event=>{event.preventDefault();submitInvitation(false);}} onInvalid={()=>M("Please complete all four fields and enter a valid email address.")} style={{display:"grid",gap:16,padding:24,border:"1px solid #ddd",borderRadius:12}}><h2>Invite institutional administrator</h2><label>First name<input required maxLength={100} value={first} onChange={e=>SetFirst(e.target.value)}/></label><label>Last name<input required maxLength={100} value={last} onChange={e=>SetLast(e.target.value)}/></label><label>Institution<select required value={institution} disabled={busy} onChange={e=>{S(e.target.value);SetResultsStatus(null);}}><option value="">Select institution</option>{institutions.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label><label>Email address<input type="email" required value={inviteEmail} onChange={e=>SetInviteEmail(e.target.value)}/></label><div style={{display:"flex",gap:12,flexWrap:"wrap"}}><button type="button" className="btn ghost" disabled={busy||!institution} onClick={checkResultsAccess}>Check assessment results access</button><button type="submit" className="btn ghost" disabled={busy}>Validate invitation</button><button type="button" onClick={()=>submitInvitation(true)} className="btn primary" disabled={busy}>Send invitation</button></div>{resultsStatus?.institution===institution&&<div role="status"><strong>Assessment results for the selected institution</strong><ul><li>Available to institutional administrators: {resultsStatus.status.available}</li><li>Completed attempts needing an institutional link: {resultsStatus.status.needs_affiliation}</li><li>Linked attempts awaiting results-sharing approval: {resultsStatus.status.needs_approval}</li></ul><p>Access starts when the recipient accepts the invitation and signs in. This check does not change sharing permissions.</p></div>}<p role="status" aria-live="polite" style={{minHeight:24,fontWeight:600}}>{message}</p></form><details style={{marginTop:24}}><summary>Manage existing administrators</summary><div style={{overflowX:"auto"}}><table style={{width:"100%",textAlign:"left"}}><thead><tr><th>Name</th><th>Email</th><th>Institution</th><th>Status</th><th>Action</th></tr></thead><tbody>{directory.map(d=><tr key={d.id}><td>{d.name}</td><td>{d.email}</td><td>{d.institution}</td><td>{d.active?"Active":"Inactive"}</td><td><button disabled={busy} onClick={()=>{S(d.institution_id);U(d.email);M("Selected "+d.email+" at "+d.institution);}}>Select</button></td></tr>)}</tbody></table></div><p>Selected account: {target||"None"}</p><p>Selected institution: {institutions.find(i=>i.id===institution)?.name||"None"}</p><button disabled={busy||!target||!institution} onClick={()=>change(true)}>Activate access</button> <button disabled={busy||!target||!institution} onClick={()=>change(false)}>Revoke access</button></details></>}{!token&&<p role="status">{message}</p>}</main>;
}
