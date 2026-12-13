"use client";
import {useState} from "react";
export default function OnboardingPreview(){
 const [step,S]=useState(0);
 const panel={border:"1px solid #dbe3ec",borderRadius:16,padding:24,background:"white",color:"#17324d",display:"grid",gap:16};
 return <main style={{maxWidth:640,margin:"48px auto",padding:24}}>
 <p><strong>Design preview only — no real accounts, credentials or emails.</strong></p>
 <div style={panel}><img src="/compassu-logo-v2.svg" alt="CompassU" style={{width:240,maxWidth:"100%"}}/>
 {step===0?<><h1>Your CompassU institutional administrator invitation</h1><p>You have been invited to manage Example Community College.</p><p>Monitor student participation, assessment completion and institutional analytics.</p><button className="btn primary" onClick={()=>S(1)}>Preview account setup</button><small>If you were not expecting this invitation, disregard it.</small></>:step===1?<><h1>Complete your administrator account</h1><p>Example Community College · administrator@example.invalid</p>{["First name","Last name","Password","Confirm password"].map((label,i)=><label key={label} style={{display:"grid",gap:6}}>{label}<input disabled value={["Alex","Example","••••••••••","••••••••••"][i]} readOnly style={{padding:12,border:"1px solid #ccd5df",borderRadius:8}}/></label>)}<button className="btn primary" onClick={()=>S(2)}>Preview completion</button></>:<><h1>Account setup complete — simulation</h1><p>In the intended workflow, the recipient would now sign in to their institutional dashboard.</p><p>No account or access was created by this preview.</p><button className="btn primary" onClick={()=>S(0)}>Restart preview</button></>}
 </div><p>Navigate today. Brighter tomorrows.</p></main>;
}
