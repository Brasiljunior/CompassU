// Automatic fallback is a website icon, not a verified institutional wordmark.
export async function GET(request) {
 const domain=new URL(request.url).searchParams.get("domain")||"";
 if(domain.length>253||! /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(domain))return new Response(null,{status:400});
 try {
 const url=new URL("https://www.google.com/s2/favicons");url.searchParams.set("domain",domain);url.searchParams.set("sz","128");
 const response=await fetch(url,{signal:AbortSignal.timeout(5000),redirect:"manual"});
 // Google may redirect to its own fixed favicon CDN. Never follow arbitrary hosts.
 let result=response;
 if(response.status>=300&&response.status<400){const next=new URL(response.headers.get("location"),url);if(next.protocol!=="https:"||!["t0.gstatic.com","t1.gstatic.com","t2.gstatic.com","t3.gstatic.com","www.google.com"].includes(next.hostname))return new Response(null,{status:404});result=await fetch(next,{signal:AbortSignal.timeout(5000),redirect:"error"});}
 if(!result.ok||!/^image\/(png|jpeg|webp|gif|x-icon|vnd.microsoft.icon)(;|$)/i.test(result.headers.get("content-type")||""))return new Response(null,{status:404});
 const reader=result.body.getReader();let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>262144){await reader.cancel();return new Response(null,{status:413});}chunks.push(value);}
 return new Response(new Blob(chunks),{headers:{"Content-Type":result.headers.get("content-type"),"Cache-Control":"public, max-age=86400","X-Content-Type-Options":"nosniff"}});
 }catch{return new Response(null,{status:404});}
}
