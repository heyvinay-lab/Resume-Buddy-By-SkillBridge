import type {CareerEvidence,JobRequirement,RequirementEvidenceMatch} from '../schemas'
import { calculateExperienceMetrics } from './experienceEngine'

const families=[
 ['React','Vue','Angular','Svelte'],['Tableau','Power BI','Looker','Qlik'],['Java','Kotlin','Scala'],
 ['PostgreSQL','MySQL','SQL Server','SQLite'],['AWS','Azure','GCP'],
 ['Zendesk','Freshdesk','Jira Service Management','ServiceNow'],['Playwright','Cypress','Selenium'],
 ['Figma','Sketch'],['Python','Go','Rust','C++','C#'],['Docker','Podman'],['Kubernetes','Nomad']
]
const aliases:Record<string,string>={'vue.js':'vue','vuejs':'vue','react.js':'react','angularjs':'angular','powerbi':'power bi','sqlserver':'sql server','c sharp':'c#',postgres:'postgresql',k8s:'kubernetes','amazon web services':'aws','microsoft azure':'azure',jsm:'jira service management'}
const vocabulary=[...families.flat(),...Object.keys(aliases),'SQL','Jira','Spring Boot','Git','Excel','JavaScript','TypeScript','Node.js','Next.js','Terraform','Redis','FastAPI','Django','HTML','CSS','Spark','PyTorch','RN license','CPA']
const canonical=(s:string)=>aliases[s.toLowerCase()]??s.toLowerCase()
const words=vocabulary.map(name=>({name,re:new RegExp('(?:^|[^a-z0-9+#])'+name.replace(/[.+]/g,'\\$&')+'(?=$|[^a-z0-9+#])','i')}))
export function relationship(source:string,target:string){
 if(source.toLowerCase()===target.toLowerCase())return 'exact'
 if(canonical(source)===canonical(target))return 'synonym'
 if(families.some(group=>[source,target].every(x=>group.some(y=>canonical(x)===canonical(y)))))return 'related'
 if(canonical(source)==='sql'&&families[3].some(x=>canonical(x)===canonical(target)))return 'prerequisite'
 if(canonical(target)==='sql'&&families[3].some(x=>canonical(x)===canonical(source)))return 'superset'
 if(['JavaScript','TypeScript'].every(x=>[source,target].some(y=>canonical(x)===canonical(y))))return 'transferable_concept'
 return 'unrelated'
}
const REQUIREMENT_PREFIX_RE=/^(?:mandatory|required|requirements?|preferred|optional|must have|nice to have|proficien(?:t|cy)\s+(?:in|with)|experience\s+(?:in|with)|hands-on(?:\s+experience)?\s+(?:in|with)|knowledge\s+of|familiarity\s+with|understanding\s+of|skills?\s+in)\s*:?\s*/i

export function expandRequirements(req:JobRequirement):JobRequirement[]{
 const line=req.requirement.replace(/[.;]$/,'').trim()
 let raw=line
 while(REQUIREMENT_PREFIX_RE.test(raw)){
  raw=raw.replace(REQUIREMENT_PREFIX_RE,'').trim()
 }
 raw=raw.replace(/\s+(?:required|preferred|optional|is a plus|strongly preferred|advantageous)$/i,'').trim()
 const groups=raw.split(/\s*,\s*(?:and\s+)?|\s+and\s+/i)
 const result:JobRequirement[]=[]
 for(const group of groups){
 const alternatives=[]
 for(const option of group.split(/\s+or\s+/i)){
 const m=/^(?:(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\+?\s+years?(?:\s+of)?(?:\s+experience)?(?:\s+in)?\s+)?(.+)$/i.exec(option.trim())
 if(!m||!vocabulary.some(x=>x.toLowerCase()===m[2].toLowerCase()))return [req]
 const years=m[1]?Number(m[1])||'zero one two three four five six seven eight nine ten'.split(' ').indexOf(m[1].toLowerCase()):undefined
 alternatives.push({skill:m[2],years})
 }
 const duration=alternatives.some(a=>a.years!==undefined)
 result.push({...req,id:groups.length===1?req.id:req.id+'-'+(result.length+1),requirement:group,alternatives,minimumYears:alternatives.length===1?alternatives[0].years:undefined,category:duration?'experience':/license|CPA/i.test(group)?'certification':'technical_skill',priority:/preferred|optional|nice to have/i.test(line)||req.priority==='preferred'?'preferred':'mandatory'})
 }
 return result
}
function supportedSkills(e:CareerEvidence){
 const clauses=[e.statement,...e.technologies,...e.responsibilities].flatMap(s=>s.split(/[;\n]|[.!?]\s+/))
 return words.filter(({re})=>clauses.some(s=>re.test(s)&&!/\b(?:no|not|never|without|learning|studying|aspire|intend|planning|want to|team used)\b/i.test(s))).map(x=>x.name)
}
export function matchGroup(req:JobRequirement,pool:CareerEvidence[]):RequirementEvidenceMatch{
 const base={requirementId:req.id,requirement:req.requirement,priority:req.priority,category:req.category}
 let best:RequirementEvidenceMatch={...base,status:'UNVERIFIED',evidenceIds:[],explanation:'No verified evidence for this requirement.'}
 const facts=pool.map(e=>({e,skills:supportedSkills(e)}))
 for(const {skill,years} of req.alternatives??[]){
 const exact=facts.filter(x=>x.skills.some(s=>canonical(s)===canonical(skill)||relationship(s,skill)==='superset')).map(x=>x.e)
 if(exact.length){
 const months=years?calculateExperienceMetrics(exact).totalProfessionalMonths:0
 const verified=years===undefined||months>=12*years
 const hit:RequirementEvidenceMatch={...base,status:verified?'DIRECT_MATCH':'PARTIAL_MATCH',evidenceIds:exact.map(x=>x.id),explanation:verified?'Verified '+skill+' from candidate evidence.':skill+' evidenced, but only '+months+' professional months documented.'}
 if(verified)return hit
 best=hit
 }
 if(best.status!=='UNVERIFIED')continue
 for(const {e,skills} of facts){
 const source=skills.find(s=>['related','transferable_concept','prerequisite'].includes(relationship(s,skill)))
 if(source){
 const explanation=source+' provides '+relationship(source,skill).replace('_',' ')+' knowledge. '+skill+' remains unverified.'
 best={...base,status:'TRANSFERABLE',explanation,transferableBridge:explanation,evidenceIds:[e.id]}
 break
 }
 }
 }
 return best
}

export function matchSkillFamilyTransfer(req:JobRequirement,pool:CareerEvidence[]):RequirementEvidenceMatch|null{
 const targetSkills=words.filter(({re})=>re.test(req.requirement)).map(w=>w.name)
 if(targetSkills.length===0)return null
 const facts=pool.map(e=>({e,skills:supportedSkills(e)}))
 for(const target of targetSkills){
  for(const {e,skills} of facts){
   if(skills.some(s=>canonical(s)===canonical(target)))continue
   const source=skills.find(s=>['related','transferable_concept','prerequisite'].includes(relationship(s,target)))
   if(source){
    const rel=relationship(source,target)
    const explanation=source+' provides '+rel.replace('_',' ')+' knowledge. '+target+' remains unverified.'
    return {
     requirementId:req.id,
     requirement:req.requirement,
     priority:req.priority,
     category:req.category,
     status:'TRANSFERABLE',
     explanation,
     transferableBridge:explanation,
     evidenceIds:[e.id],
    }
   }
  }
 }
 return null
}
