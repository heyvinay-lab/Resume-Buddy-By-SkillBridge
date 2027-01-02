import {writeFileSync} from 'node:fs'
const pairs=['React|Vue','Angular|React','Looker|Tableau','Kotlin|Java','MySQL|PostgreSQL','Azure|AWS','Jira Service Management|Zendesk','Cypress|Playwright','Figma|Sketch','Power BI|Looker']
const roles=['Student','New graduate','Professional','Career switcher','Returning worker','Developer','Designer','BPO professional','Freelancer','No documented experience']
const jobs=pairs.flatMap((pair,i)=>[...pair.split('|'),'RN license'].map((skill,k)=>({id:i*3+k,skill,text:'Position '+(i*3+k)+'\nRequired: '+skill})))
const people=Array.from({length:50},(_,id)=>{
const skill=pairs[id%10].split('|')[0],role=roles[Math.floor(id/5)]
return {id,role,skill,summary:id>=45?'':role+' — '+(role==='BPO professional'?'Handled inbound calls. ':'')+'Used '+skill+' for '+(id+2)+' reports.'}})
const labels=people.flatMap(p=>[0,1,2].map(k=>({candidate:p.id,job:p.id%10*3+k,strategy:p.id>=45?'insufficient_information':['direct','transferable','mismatch'][k],eligibility:p.id<45&&!k?'supported':'needs_confirmation'})))
const holdout=Array.from({length:100},(_,i)=>{
const [need,related]=pairs[i%10].split('|')
const group=i<20?'direct':i<50?'transferable':i<70?'mismatch':i<80?'conflict':i<90?'empty':'compound'
const fact=group==='empty'?'':group==='transferable'?related:group==='mismatch'?'ceramics':need
const text=fact?'Built '+(i+3)+' samples using '+fact+'.'+(i>=30&&i<40?' Learning '+need+'.':i>=60&&i<70?' No experience with '+need+'.':''):''
const extra=group==='conflict'?'\nFreshers only. Minimum 4 years required.':group==='compound'?(i%2?' or Docker':' and Docker'):''
return {id:i,group,text,jd:'Vacancy '+i+'\nRequired: '+need+extra,mandatory:[need,...(group==='compound'?(i%2?[]:['Docker']):[])],strategy:group==='empty'?'insufficient_information':group==='conflict'||group==='compound'?'direct':group,eligibility:group==='conflict'?'conflicting_requirements':group==='compound'&&!(i%2)?'partially_supported':fact===need?'supported':'needs_confirmation'}})
const reviewed=Object.entries({22:'t n',24:'d p',29:'d p',72:'t p',75:'m n',79:'t p',80:'t p',81:'d p',84:'t n',89:'t n',93:'t p',71:'t p',74:'t p',78:'t c',82:'t c',94:'t p'}).map(([id,s])=>({id:'gt-'+id.padStart(3,'0'),strategy:({t:'transferable',d:'direct',m:'mismatch'})[s[0]],eligibility:({n:'needs_confirmation',p:'partially_supported',c:'conflicting_requirements'})[s[2]]}))
writeFileSync('qa/phase3/frozen.json',JSON.stringify({people,jobs,labels,holdout,reviewed},null,2),{flag:'wx'})
