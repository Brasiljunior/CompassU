// Offline operator CLI: only retrieve explicitly supplied public catalog URLs.
import {writeFile} from "node:fs/promises";
import {createHash} from "node:crypto";
const [url,output]=process.argv.slice(2);
if(!url||!output)throw Error("Usage: node scripts/fetch-catalog.mjs https://official-catalog/path output");
const u=new URL(url);
if(u.protocol!=="https:"||u.username||u.password)throw Error("HTTPS catalog URL required");
const response=await fetch(u,{redirect:"error",signal:AbortSignal.timeout(30000),headers:{"User-Agent":"CompassU-Catalog-Research/1.0","Accept":"text/html,application/pdf"}});
if(!response.ok)throw Error("Catalog HTTP "+response.status);
const type=response.headers.get("content-type")||"";
if(!/^(text\/html|application\/pdf)(;|$)/i.test(type))throw Error("Unsupported catalog format");
const chunks=[];let size=0;
for await(const chunk of response.body){size+=chunk.length;if(size>50*1024*1024)throw Error("Catalog exceeds 50 MiB");chunks.push(chunk);}
const bytes=Buffer.concat(chunks);
await writeFile(output,bytes,{flag:"wx"});
await writeFile(output+".metadata.json",JSON.stringify({sourceUrl:u.href,retrievedAt:new Date().toISOString(),contentType:type,sha256:createHash("sha256").update(bytes).digest("hex"),status:"unreviewed"},null,2),{flag:"wx"});
