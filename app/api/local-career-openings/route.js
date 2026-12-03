import {NextResponse} from 'next/server';

import {resolveCareerLocation} from '../../../lib/careerLocation.mjs';

const normalize=s=>String(s||'').toLowerCase().replace(/\(soc[^)]*\)/g,'').replace(/[^a-z0-9]+/g,' ').trim();

export async function GET(request){
  const {searchParams}=new URL(request.url);
  const occupation=(searchParams.get('occupation')||'').trim();
  const location=(searchParams.get('location')||'').trim();
  if(!occupation||!location)return NextResponse.json({error:'Occupation and location are required.'},{status:400});
  try{
    const state=await resolveCareerLocation(location);
    if(state.error)return NextResponse.json({occupation,location,available:false,error:state.error},{status:422});
    const url=`https://public.projectionscentral.org/Projections/LongTermRestJson/${state.fips}?items_per_page=1000`;
    const response=await fetch(url,{headers:{Accept:'application/json'},next:{revalidate:86400}});
    if(!response.ok)return NextResponse.json({error:'State projection data could not be retrieved.'},{status:502});
    const data=await response.json();
    const rows=Array.isArray(data?.rows)?data.rows:[];
    const target=normalize(occupation);
    let row=rows.find(x=>normalize(x.Title)===target);
    if(!row){
      row=rows.find(x=>{const t=normalize(x.Title);return t&&target&&(t.includes(target)||target.includes(t));});
    }
    if(!row)return NextResponse.json({occupation,location,available:false,area:state.area,source:'Projections Central'});
    const rawOpenings=String(row.AvgAnnualOpenings??'').trim().replace(/,/g,'');
    const openings=rawOpenings ? Number(rawOpenings) : NaN;
    return NextResponse.json({occupation,location,available:Number.isFinite(openings),annualOpenings:Number.isFinite(openings)?openings:null,area:row.Area||state.area,estimatedYear:row.BaseYear||null,projectedYear:row.ProjYear||null,occupationCode:row.OccCode||null,source:'Projections Central / state employment projections'});
  }catch{
    return NextResponse.json({error:'Local labor-market data request failed.'},{status:500});
  }
}
