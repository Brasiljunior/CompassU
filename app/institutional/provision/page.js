"use client";
import {useState} from "react";
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const configured=url==="https://myiusiynsdxsnwbtngad.supabase.co"&&!!key;
async function request(path,token,body){
 const r=await fetch(url+path,{method:body===undefined?"GET":"POST",headers:{apikey:key,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const data=await r.json(); if(!r.ok)throw Error("Request denied or unsuccessful."); return data;
}
export default function Provision(){
 const [email,E]=useState(""),[password,P]=useState(""),[token,T]=useState(""),[institutions,I]=useState([]),[institution,S]=useState(""),[target,U]=useState(""),[message,M]=useState(""),[busy,B]=useState(false);
 const [student,SetStudent]=useState(""),[evidence,SetEvidence]=useState("");
 async function verifyStudent(e){e.preventDefault();if(!configured||!token||busy||!institution||!student.trim()||evidence.trim().length<8)return;
 if(!window.confirm("Verify this student's assignment to the selected institution?"))return;
 B(true);M("");try{const result=await request("/rest/v1/rpc/verify_portal_student_assignment",token,{p_user_email:student.trim(),p_tenant_id:institution,p_evidence:evidence.trim()});M(result);SetStudent("");SetEvidence("");}catch(e){M(e.message);}finally{B(false);}}
 async function login(e){e.preventDefault();if(!configured||busy)return;B(true);M("");try{
 const s=await request("/auth/v1/token?grant_type=password",null,{email,password});
 if(!s.access_token||await request("/rest/v1/rpc/is_compassu_master_admin",s.access_token,{})!==true)throw Error("Master Administrator access required.");
 const rows=await request("/rest/v1/tenant_institutions?select=id,name,institutions!inner(sector)&active=eq.true&institutions.sector=in.(1,2,3,4,5,6)&order=name",s.access_token);
 I(rows);T(s.access_token);
 }catch(e){M(e.message);}finally{P("");B(false);}}
 async function change(active){if(!configured||!token||busy||!institution||!target.trim())return;if(!window.confirm((active?"Activate":"Revoke")+" institutional administrator access for "+target+"?"))return;B(true);M("");try{
 if(await request("/rest/v1/rpc/is_compassu_master_admin",token,{})!==true)throw Error("Master Administrator access required.");
 const result=await request("/rest/v1/rpc/set_compassu_admin_membership",token,{p_user_email:target.trim(),p_role:"institution_admin",p_tenant_institution_id:institution,p_active:active});M(typeof result==="string"?result:"Request completed.");
 }catch(e){M(e.message);}finally{B(false);}}
 return <main style={{maxWidth:760,margin:"48px auto",padding:24}}><a href="/institutional">Institutional portal</a><h1>Institutional access management</h1><p>Test environment only. Existing CompassU accounts only.</p>{!configured?<p>Test configuration unavailable.</p>:!token?<form onSubmit={login} style={{display:"grid",gap:12}}><label>Master administrator email<input type="email" required value={email} onChange={e=>E(e.target.value)}/></label><label>Password<input type="password" required value={password} onChange={e=>P(e.target.value)}/></label><button className="btn primary" disabled={busy}>Verify master administrator</button></form>:<section style={{display:"grid",gap:12}}><label>Institution<select value={institution} onChange={e=>S(e.target.value)}><option value="">Select institution</option>{institutions.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label><h2>Administrator access</h2><label>Existing account email<input type="email" value={target} onChange={e=>U(e.target.value)}/></label><div><button className="btn primary" disabled={busy||!institution||!target} onClick={()=>change(true)}>Activate access</button> <button className="btn ghost" disabled={busy||!institution||!target} onClick={()=>change(false)}>Revoke access</button></div><form onSubmit={verifyStudent} style={{display:"grid",gap:12,borderTop:"1px solid #ddd",paddingTop:16}}><h2>Verify student affiliation</h2><p>Use the selected institution above. Confirm enrollment against an authorized institutional record. Enter a reference identifier, not confidential documents or student details.</p><label>Student account email<input type="email" required value={student} onChange={e=>SetStudent(e.target.value)}/></label><label>Verification reference<input required minLength={8} maxLength={200} value={evidence} onChange={e=>SetEvidence(e.target.value)}/></label><button className="btn primary" disabled={busy||!institution||!student||evidence.trim().length<8}>Verify student assignment</button></form><button className="btn ghost" disabled={busy} onClick={()=>{T("");I([]);S("");U("");SetStudent("");SetEvidence("");M("");}}>End session</button></section>}<p role="status">{message}</p></main>;
}
