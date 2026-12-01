"use client";
import {useState} from "react";
export default function CollegePlanner({matches, loadColleges, onBack}) {
 const [major,setMajor]=useState(""), [rows,setRows]=useState([]), [state,setState]=useState("ALL"), [saved,setSaved]=useState([]), [busy,setBusy]=useState(false), [error,setError]=useState("");
 async function choose(id) {
 setMajor(id); setRows([]); setError(""); setBusy(true);
 try {if(id) setRows(await loadColleges(id));} catch(e){setError(e.message);} finally {setBusy(false);}
 }
 const states=[...new Set(rows.map(r=>r.institutions?.state).filter(Boolean))].sort();
 return <section className="card"><div className="topbar"><h1>College Planner</h1><button className="btn ghost" onClick={onBack}>Assessment Results</button></div>
 <p className="muted">From career discovery to college destination.</p>
 {!matches.length ? <p>Complete your CompassU assessment to unlock personalized college recommendations.</p> : <>
 <h2>My recommended majors</h2><select disabled={busy} value={major} onChange={e=>choose(e.target.value)}><option value="">Select a recommended major</option>{matches.map(m=><option key={m.major_id} value={m.major_id}>{m.major_name} ({Math.round(Number(m.match_score))}%)</option>)}</select>
 <h2>Explore colleges</h2><label>State <select value={state} onChange={e=>setState(e.target.value)}><option value="ALL">All states</option>{states.map(s=><option key={s}>{s}</option>)}</select></label>
 {busy && <p>Loading college matches…</p>}{error && <p role="alert">{error}</p>}
 {major && !busy && !error && <p>{rows.filter(r=>state==="ALL"||r.institutions?.state===state).length} catalog matches. Confirm current program availability with each college.</p>}
 {rows.filter(r=>r.institutions && (state==="ALL"||r.institutions.state===state)).map(r=>{const c=r.institutions;return <div className="match" key={c.id}><div><b>{c.name}</b><p>{c.city}, {c.state}</p></div><button className="btn ghost" onClick={()=>setSaved(old=>old.some(x=>x.id===c.id)?old.filter(x=>x.id!==c.id):[...old,c])}>{saved.some(x=>x.id===c.id)?"Remove":"Save"}</button></div>})}
 <h2>My saved colleges</h2><p className="muted">Prototype: saved colleges are retained only while this tab is open.</p>{saved.map(c=><p key={c.id}>{c.name} — {c.state}</p>)}
 </>}</section>;
}
