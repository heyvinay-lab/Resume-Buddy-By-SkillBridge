import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
const source=process.env.TEST_DB
assert(/^rb-e2e-\d+-postgres$/.test(source))
const target='rb-restore-'+randomUUID()
const docker=(...a)=>execFileSync('docker',a,{timeout:45000,maxBuffer:32e6})
const query=(db,q)=>docker('exec',db,'psql','-U','postgres','-Atq','-v','ON_ERROR_STOP=1','-c',q).toString().trim()
const tables=['profiles','master_bank_items','tailored_resumes','resume_publications']
const read=db=>Object.fromEntries(tables.map(t=>[t,query(db,'select row_to_json(t) from '+t+' t order by row_to_json(t)::text').split('\n').filter(Boolean)]))
const before=read(source)
const start=Date.now()
const dump=docker('exec',source,'pg_dump','-U','postgres','-Fc','postgres')
const backupMs=Date.now()-start
docker('run','--rm','-d','--network','none','--name',target,'-e','POSTGRES_PASSWORD='+randomUUID(),'postgres:16')
try{
for(let i=0;i<30;i++){try{if(docker('exec',target,'pg_isready','-U','postgres','-h','127.0.0.1').toString().includes('accepting connections'))break}catch{} await new Promise(r=>setTimeout(r,500))}
query(target,'create role anon nologin;create role authenticated nologin;create role service_role nologin bypassrls;')
const now=Date.now()
execFileSync('docker',['exec','-i',target,'pg_restore','-U','postgres','--exit-on-error','-d','postgres'],{input:dump,timeout:45000})
const restoreMs=Date.now()-now
const after=read(target)
const results=tables.map(table=>({table,source:before[table].length,restored:after[table].length,identical:JSON.stringify(before[table])===JSON.stringify(after[table])}))
const stats=query(target,"select count(*),count(*) filter(where p.id is null),count(*) filter(where r.kind='tailored' and analysis_source is not null),count(*) filter(where tailored_content->'analysis_snapshot' is not null) from tailored_resumes r left join profiles p on r.user_id=p.id")
writeFileSync('qa/phase3/restore.json',JSON.stringify({backupMs,restoreMs,results,documentsOrphansIndependentAnalyzed:stats},null,2))
assert(results.every(x=>x.identical&&x.source>0))
assert.equal(stats.split('|')[1],'0')
}finally{docker('stop','-t','2',target)}
