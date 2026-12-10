import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const esc=(v:unknown)=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]||c));
function reminder(d:any){
 const started=d.assessment_status==="Started";
 const subject=started?"You're one step closer to discovering your future!":"Your future starts here — complete your CompassU assessment";
 const body=started?"We encourage you to return and finish your CompassU College and Career Assessment to unlock personalized academic and career recommendations.":"Discover academic programs and career pathways aligned with your interests, strengths and aspirations by completing your CompassU College and Career Assessment.";
 const action=started?"Continue My Assessment":"Start My Assessment";
 const html='<div style="background:#eef2f8;padding:24px;font-family:Arial,sans-serif"><div style="max-width:600px;margin:auto;background:white;padding:28px;border-radius:12px;color:#14284e"><h1>CompassU</h1><h2>'+esc(subject)+'</h2><p>Hi '+esc(d.first_name)+',</p><p>'+esc(body)+'</p><p><a style="display:inline-block;background:#174d80;color:white;padding:14px 22px;border-radius:6px;text-decoration:none" href="https://getcompassu.com/">'+action+'</a></p><p>Your '+esc(d.institution_name)+' Team</p><hr><small>Powered by CompassU</small></div></div>';
 return {subject,html};
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 try{
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),auth=req.headers.get("Authorization");
 if(url!=="https://myiusiynsdxsnwbtngad.supabase.co"||!anon||!service)return json({error:"Test configuration required"},503);
 if(!auth)return json({error:"Sign in required"},401);
 const u=await fetch(url+"/auth/v1/user",{headers:{apikey:anon,Authorization:auth}});
 if(!u.ok)return json({error:"Invalid session"},401);
 const user=await u.json();
 const {tenant_id,student_ids}=await req.json();
 if(!uuid.test(tenant_id)||!Array.isArray(student_ids)||student_ids.length<1||student_ids.length>100||!student_ids.every(x=>typeof x==="string"&&uuid.test(x)))return json({error:"Select 1–100 students"},400);
 const ids=[...new Set(student_ids)];
 const headers={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
 const r=await fetch(url+"/rest/v1/rpc/institutional_nudge_reserve_for_admin",{method:"POST",headers,body:JSON.stringify({p_admin_id:user.id,p_tenant_id:tenant_id,p_student_ids:ids})});
 if(!r.ok)return json({error:"Nudge authorization or reservation failed"},403);
 const rows=await r.json();
 // Test-only: never contact an email provider. Release reservations after simulation.
 let rendered=0;
 for(const row of rows){
 const detail=await fetch(url+"/rest/v1/rpc/institutional_nudge_delivery_details",{method:"POST",headers,body:JSON.stringify({p_nudge_id:row.nudge_id})});
 if(detail.ok){const ds=await detail.json();if(Array.isArray(ds)&&ds.length){const template=reminder(ds[0]);if(template.subject&&template.html)rendered++;}}
 const p=await fetch(url+"/rest/v1/institution_student_nudges?id=eq."+row.nudge_id,{method:"PATCH",headers,body:JSON.stringify({delivery_status:"cancelled"})});
 if(!p.ok)return json({error:"Simulation cleanup failed; no emails sent"},500);
 }
 return json({test_mode:true,sent:0,eligible:rows.length,templates_rendered:rendered,skipped:ids.length-rows.length,students:rows.map(x=>({student_id:x.student_id,status:x.assessment_status})),message:"Simulation only. No email sent."});
 }catch{return json({error:"Unable to process nudge simulation"},500);}
});