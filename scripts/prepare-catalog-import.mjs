import fs from "node:fs";
import {prepareCatalogCurriculum} from "../lib/prepareCatalogCurriculum.mjs";
const file=process.argv[2];
if(!file){console.error("Usage: node scripts/prepare-catalog-import.mjs reviewed-catalog.json");process.exit(1);}
try {
 const input=JSON.parse(fs.readFileSync(file,"utf8"));
 const records=Array.isArray(input)?input:[input];
 const seen=new Set();
 const rows=records.map(record=>{
  const {curriculum,partTimeWarning}=prepareCatalogCurriculum(record);
  const institution_id=Number(curriculum.institutionId),program_id=Number(curriculum.programId);
  if(!Number.isSafeInteger(institution_id)||institution_id<=0||!Number.isSafeInteger(program_id)||program_id<=0)throw Error("Invalid institution/program ID");
  const pathway_key=curriculum.pathwayKey||"general";
  const key=JSON.stringify([institution_id,program_id,curriculum.catalogYear,pathway_key]);
  if(seen.has(key))throw Error("Duplicate catalog pathway: "+key);
  seen.add(key);
  if(partTimeWarning)console.error(key+": "+partTimeWarning);
  return {institution_id,program_id,catalog_year:curriculum.catalogYear,pathway_key,curriculum:{...curriculum,pathwayKey:pathway_key},publication_status:"draft"};
 });
 process.stdout.write(JSON.stringify(rows,null,2)+"\n");
}catch(e){console.error(e.message);process.exitCode=1;}
