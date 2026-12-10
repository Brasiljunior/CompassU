import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const functions=['overview','students_filtered','student_detail','major_results','recommendation_analytics','monthly_trends'];
for(const name of functions)test(name+' requires active tenant administrator and restricted execution',()=>{
 const sql=read('sql/institutional_portal_'+name+'.sql').toLowerCase();
 assert.match(sql,/auth\.uid\(\)/);
 assert.match(sql,/m\.tenant_institution_id\s*=\s*p_tenant_id/);
 assert.match(sql,/m\.active/);
 assert.match(sql,/m\.role\s*=\s*'institution_admin'/);
 assert.match(sql,/security definer/);
 assert.match(sql,/set search_path\s*=\s*''/);
 assert.match(sql,/revoke all[\s\S]*from public\s*,\s*anon/);
 assert.match(sql,/grant execute[\s\S]*to authenticated/);
});
test('recommendation aggregates require unrevoked approval and suppress small groups',()=>{
 const sql=read('sql/institutional_portal_recommendation_analytics.sql');
 assert.match(sql,/z\.revoked_at is null/);
 assert.match(sql,/z\.approved_at<=now\(\)/);
 assert.match(sql,/distinct on \(a\.user_id\)/);
 assert.match(sql,/having count\(\*\)>=5/);
});
test('monthly trends count first completion and suppress small nonzero groups',()=>{
 const sql=read('sql/institutional_portal_monthly_trends.sql');
 assert.match(sql,/min\(a\.completed_at\)/);
 assert.match(sql,/group by a\.user_id/);
 assert.match(sql,/when n between 1 and 4 then null/);
});
