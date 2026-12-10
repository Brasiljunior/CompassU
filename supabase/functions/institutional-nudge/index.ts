import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(b:unknown,s=200)=>new Response(JSON.stringify(b),{status:s,headers:{...cors,"Content-Type":"application/json"}});
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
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
 for(const row of rows){
 const p=await fetch(url+"/rest/v1/institution_student_nudges?id=eq."+row.nudge_id,{method:"PATCH",headers,body:JSON.stringify({delivery_status:"cancelled"})});
 if(!p.ok)return json({error:"Simulation cleanup failed; no emails sent"},500);
 }
 return json({test_mode:true,sent:0,eligible:rows.length,skipped:ids.length-rows.length,students:rows.map(x=>({student_id:x.student_id,status:x.assessment_status})),message:"Simulation only. No email sent."});
 }catch{return json({error:"Unable to process nudge simulation"},500);}
});