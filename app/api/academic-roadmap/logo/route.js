import { catalogSources } from "../../../../lib/catalogSources.mjs";
export const runtime = "nodejs";
export async function GET(request) {
 const id=new URL(request.url).searchParams.get("institutionId");
 const source=catalogSources.find(s=>String(s.institutionId)===id);
 if(!source?.logoUrl || !source.logoUrl.startsWith("https://"))return new Response(null,{status:404});
 try {
 const response=await fetch(source.logoUrl,{signal:AbortSignal.timeout(8000),redirect:"error"});
 if(!response.ok)return new Response(null,{status:502});
 const type=(response.headers.get("content-type")||"").split(";")[0].trim();
 if(!["image/svg+xml","image/png","image/jpeg"].includes(type))return new Response(null,{status:502});
 const bytes=await response.arrayBuffer();
 if(bytes.byteLength>2000000)return new Response(null,{status:502});
 return new Response(bytes,{headers:{"Content-Type":type,"Cache-Control":"public, max-age=86400","Content-Security-Policy":"default-src 'none'; style-src 'unsafe-inline'; sandbox","X-Content-Type-Options":"nosniff"}});
 }catch{return new Response(null,{status:502});}
}
