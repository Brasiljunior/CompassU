import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"https://www.getcompassu.com","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,"Content-Type":"application/json"}});
Deno.serve(async req=>{
 if(req.method==="OPTIONS")return new Response(null,{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed"},405);
 const url=Deno.env.get("SUPABASE_URL"),anon=Deno.env.get("SUPABASE_ANON_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"),resend=Deno.env.get("RESEND_API_KEY");
 if(!url||!anon||!service||!resend)return json({error:"Invitation service unavailable"},503);
 const auth=req.headers.get("Authorization");if(!auth)return json({error:"Login required"},401);
 const uh={apikey:anon,Authorization:auth,"Content-Type":"application/json"},sh={apikey:service,Authorization:"Bearer "+service,"Content-Type":"application/json"};
 try{
 const me=await fetch(url+"/auth/v1/user",{headers:uh});if(!me.ok)return json({error:"Login required"},401);const user=await me.json();
 const master=await fetch(url+"/rest/v1/rpc/is_compassu_master_admin",{method:"POST",headers:uh,body:"{}"});if(!master.ok||await master.json()!==true)return json({error:"Master Administrator access required"},403);
 const b=await req.json(),email=String(b.email||"").trim().toLowerCase(),tenant=String(b.tenant_id||""),first=String(b.first_name||"").trim().slice(0,100),last=String(b.last_name||"").trim().slice(0,100);
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!first||!last||!/^[0-9a-f-]{36}$/i.test(tenant))return json({error:"Valid name, email and institution required"},400);
 const list=await fetch(url+"/rest/v1/rpc/institutional_portal_access_list",{method:"POST",headers:uh,body:"{}"});if(!list.ok||!(await list.json()).some((x:any)=>x.tenant_institution_id===tenant))return json({error:"Institution unavailable"},400);
 const duplicate=await fetch(url+"/rest/v1/rpc/institution_admin_invite_account_exists",{method:"POST",headers:uh,body:JSON.stringify({p_email:email})});
 if(!duplicate.ok)return json({error:"Unable to verify existing account"},503);
 if(await duplicate.json()===true)return json({error:"Account already exists. Use Activate access for this account."},409);
 if(b.validate_only===true)return json({ok:true,validation_only:true});
 return json({error:"Invitation delivery is not enabled until account creation and recovery checks are validated."},503);
 }catch{return json({error:"Unable to process invitation"},500);}
});