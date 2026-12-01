const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export function buildReminderPreview({collegeName, deadline, daysBefore}) {
 if (![14,7,3,1].includes(daysBefore)) throw new Error("Unsupported reminder interval");
 if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) throw new Error("Invalid deadline");
 const name=String(collegeName||"Your saved college").replace(/[\r\n]/g," ");
 const subject="[TEST PREVIEW] CompassU application reminder: "+daysBefore+" day"+(daysBefore===1?"":"s")+" remaining";
 const text="TEST PREVIEW — NOT SENT\n\nYour application deadline for "+name+" is "+deadline+".\n"+daysBefore+" day(s) remaining. Review your College Planner, confirm the deadline with the institution, and complete any outstanding application tasks.";
 const html='<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#172b42"><div style="background:#153b63;color:white;padding:24px"><h1>CompassU | College Planner</h1><p>From career discovery to college destination</p></div><div style="padding:24px;border:1px solid #ddd"><p>TEST PREVIEW — NOT SENT</p><h2>'+escapeHtml(name)+'</h2><p><strong>'+daysBefore+' day(s) remaining</strong></p><p>Application deadline: '+escapeHtml(deadline)+'</p><p>Review your College Planner and confirm the deadline directly with the institution. Complete any outstanding application tasks.</p></div></div>';
 return {subject,text,html};
}
