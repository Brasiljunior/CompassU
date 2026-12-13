import "jsr:@supabase/functions-js/edge-runtime.d.ts";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type, x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS"};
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
 if(b.resend===true){
 const allowed=await fetch(url+"/rest/v1/rpc/institution_admin_invitation_recovery_allowed",{method:"POST",headers:uh,body:JSON.stringify({p_email:email,p_tenant_id:tenant})});
 if(!allowed.ok||await allowed.json()!==true)return json({error:"Invitation is not eligible for recovery"},409);
 if(b.validate_only===true)return json({ok:true,validation_only:true});
 return json({error:"Resend delivery is disabled pending recovery-link validation"},503);
 }
 const duplicate=await fetch(url+"/rest/v1/rpc/institution_admin_invite_account_exists",{method:"POST",headers:uh,body:JSON.stringify({p_email:email})});
 if(!duplicate.ok)return json({error:"Unable to verify existing account"},503);
 if(await duplicate.json()===true)return json({error:"Account already exists. Use Activate access for this account."},409);
 if(b.validate_only===true)return json({ok:true,validation_only:true});
 if(Deno.env.get("INSTITUTION_ADMIN_INVITATIONS_ENABLED")!=="true")return json({error:"Invitation delivery is disabled during validation"},503);
 const acceptanceUrls: Record<string, string> = {
   "https://xvvgalifibyqwebasalx.supabase.co": "https://www.getcompassu.com/accept-invite",
   "https://duzvkurlylnjixlhvwfk.supabase.co": "https://compassu-test-fkgza3nb4-servnexa.vercel.app/accept-invite",
 };
 const acceptanceUrl = acceptanceUrls[url];
 if(!acceptanceUrl)return json({error:"Invitation acceptance URL is unavailable for this environment"},503);
 const reservation=await fetch(url+"/rest/v1/institution_admin_invitation_log",{method:"POST",headers:{...sh,Prefer:"return=representation"},body:JSON.stringify({tenant_institution_id:tenant,email,invited_by:user.id,status:"pending"})});
 if(!reservation.ok)return json({error:"Invitation already recorded or reservation unavailable. Review invitation status before retrying."},409);
 const rows=await reservation.json(),id=rows[0]?.id;if(!id)return json({error:"Invitation reservation unavailable"},503);
 const mark=async(status:string,provider_id?:string)=>{const response=await fetch(url+"/rest/v1/institution_admin_invitation_log?id=eq."+id,{method:"PATCH",headers:sh,body:JSON.stringify({status,provider_id:provider_id||null})});return response.ok;};
 try{
 const generated=await fetch(url+"/auth/v1/admin/generate_link",{method:"POST",headers:sh,body:JSON.stringify({type:"invite",email,data:{first_name:first,last_name:last,compassu_account_setup_required:true},redirect_to:acceptanceUrl})});
 const g=await generated.json();const hash=g.properties?.hashed_token||g.hashed_token;
 if(!generated.ok||!hash)throw Error("Account creation failed");
 const assigned=await fetch(url+"/rest/v1/rpc/set_compassu_admin_membership",{method:"POST",headers:uh,body:JSON.stringify({p_user_email:email,p_role:"institution_admin",p_tenant_institution_id:tenant,p_active:true})});
 if(!assigned.ok)throw Error("Institution assignment failed");
 const link=acceptanceUrl+"?type=invite&token_hash="+encodeURIComponent(hash);
 const sent=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+resend,"Content-Type":"application/json","Idempotency-Key":"institution-admin-"+id},body:JSON.stringify({from:Deno.env.get("COMPASSU_FROM_EMAIL")||"CompassU <results@mail.getcompassu.com>",to:[email],subject:"Your CompassU institutional administrator invitation",html:'<h2>Welcome to CompassU</h2><p>You have been invited to manage your institution in CompassU.</p><p><a href="'+link+'">Set up your administrator account</a></p><p>After creating your password, <a href="'+new URL("/institutional",acceptanceUrl).href+'">log in to CompassU as an institutional administrator</a>.</p>'})});
 const delivery=await sent.json();if(!sent.ok)throw Error("Email delivery failed");
 if(!await mark("sent",delivery.id))return json({error:"Invitation submitted; tracking update failed. Do not resend automatically."},502);
 return json({ok:true,status:"sent"});
 }catch{await mark("failed");return json({error:"Invitation incomplete. Review account and invitation status before retrying."},502);}
 }catch{return json({error:"Unable to process invitation"},500);}
});