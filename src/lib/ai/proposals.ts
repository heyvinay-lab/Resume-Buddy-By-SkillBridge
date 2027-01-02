import {z} from 'zod'
import {Type,type Schema} from '@google/genai'
import {hasPiiPlaceholder,sanitizePiiText} from './sanitize-pii'
import type {MasterBankItem,Profile,TailorAIResponse} from '@/types/resume'

export const changeSchema=z.object({
 changeId:z.string().min(1).max(80),sectionId:z.string().min(1).max(32),
 originalText:z.string().min(1).max(2500),proposedText:z.string().trim().min(1).max(1200),
 evidenceIds:z.array(z.string().max(100)).length(1),
 transformationType:z.enum(['grammar','clarity','conciseness','reorder','relevance','remove_repetition']),
 explanation:z.string().trim().min(1).max(400)
}).strict()
export type ChangeProposal=z.infer<typeof changeSchema>
export const proposalSchema=z.object({changes:z.array(z.unknown()).max(40)})
const string={type:Type.STRING}
export const proposalGeminiSchema:Schema={type:Type.OBJECT,required:['changes'],properties:{changes:{type:Type.ARRAY,items:{type:Type.OBJECT,required:Object.keys(changeSchema.shape),properties:{changeId:string,sectionId:string,originalText:string,proposedText:string,evidenceIds:{type:Type.ARRAY,items:string},transformationType:{type:Type.STRING,enum:changeSchema.shape.transformationType.options},explanation:string}}}}}

export function evidenceLedger(profile:Profile,items:MasterBankItem[]){
 const rows=[{evidenceId:'ev-summary',sectionId:'summary',rawStatement:profile.summary??'',entryId:'',index:-1},
 ...items.flatMap(item=>item.bullets.map((rawStatement,index)=>({evidenceId:'ev-'+item.id+'#'+index,sectionId:item.item_type,rawStatement,entryId:item.id,index})))]
 return rows.filter(x=>x.rawStatement.trim()).map(x=>{
  const sanitized=sanitizePiiText(x.rawStatement,profile,{includeLocation:true})
  return {evidenceId:x.evidenceId,sectionId:x.sectionId,originalStatement:sanitized,rawOriginalStatement:x.rawStatement,entryId:x.entryId,index:x.index,verifiedFacts:[sanitized],unverifiedFacts:['unstated audience','deployment','impact','ownership','credentials','additional tools']}
 })
}

// Equivalence is intentionally narrow. Never splice fragments of a rejected sentence.
function normalized(s:string){
 return s.trim().replace(/^I /i,'').replace(/\bin order to\b/gi,'to').replace(/\butilized\b/gi,'used').replace(/\bcreated\b/gi,'built').replace(/\s+/g,' ').replace(/[.]$/,'').toLowerCase()
}
export function reviewChanges(changes:unknown[],profile:Profile,items:MasterBankItem[]){
 const ledger=evidenceLedger(profile,items)
 const used=new Set<string>()
 const ids=new Set<string>()
 const idsFor=(type:string)=>items.filter(i=>i.item_type===type).map(i=>i.id)
 const data:TailorAIResponse={
 constraints:{grounding_mode:'strict_master_bank_only',allow_fabricated_entities:false,max_page_budget:3,max_experience_items:8,max_project_items:8,max_bullets_per_item:8},
 selected_item_ids:{experience:idsFor('experience'),projects:idsFor('project'),education:idsFor('education'),skills:idsFor('skill'),certifications:idsFor('certification'),achievements:idsFor('achievement'),volunteer:idsFor('volunteer'),publications:idsFor('publication')},
 recommended_spacing_mode:'auto',tailored_summary:{original_text:profile.summary??'',suggested_text:profile.summary??'',matched_keywords:[],rationale:'Original wording retained.'},
 bullet_diffs:[],skill_order:[],ats_score_before:0,ats_score_after:0,matched_keywords:[],missing_skills:[]
 }
 const counters={malformedCount:0,noOpCount:0,needsConfirmationCount:0,unsupportedCount:0,validCount:0}
 const decisions=changes.map(raw=>{
 const result=changeSchema.safeParse(raw)
 if(!result.success){counters.malformedCount+=1;return {status:'invalid_structure',field:'proposal',proposedText:''}}
 const c=result.data
 const source=ledger.find(x=>x.evidenceId===c.evidenceIds[0])
 const detail={field:c.evidenceIds[0],proposedText:c.proposedText}
 const matchesRaw=source&&source.rawOriginalStatement===c.originalText
 const matchesRedacted=source&&source.originalStatement===c.originalText
 if(!source||source.sectionId!==c.sectionId||(!matchesRaw&&!matchesRedacted)||used.has(source.evidenceId)||ids.has(c.changeId)||c.changeId==='diff-summary'){counters.malformedCount+=1;return {...detail,status:'invalid_structure'}}
 if(hasPiiPlaceholder(c.proposedText)&&!hasPiiPlaceholder(source.rawOriginalStatement)){counters.unsupportedCount+=1;return {...detail,status:'unsupported'}}
 const comparisonAnchor=matchesRedacted?source.originalStatement:source.rawOriginalStatement
 if(comparisonAnchor.trim()===c.proposedText){counters.noOpCount+=1;return {...detail,status:'no_meaningful_change'}}
 if(normalized(comparisonAnchor)!==normalized(c.proposedText)){
 const uncertain=/\b(interactive|audience|users?|production|deployed)\b/i.test(c.proposedText)
 if(uncertain){counters.needsConfirmationCount+=1;return {...detail,status:'needs_confirmation'}}
 counters.unsupportedCount+=1
 return {...detail,status:'unsupported'}
 }
 if(c.proposedText.length>=comparisonAnchor.trim().length){counters.noOpCount+=1;return {...detail,status:'no_meaningful_change'}}
 used.add(source.evidenceId);ids.add(c.changeId);counters.validCount+=1
 const diff={original_text:source.rawOriginalStatement,suggested_text:c.proposedText,matched_keywords:[],rationale:c.explanation}
 if(source.sectionId==='summary')data.tailored_summary=diff
 else data.bullet_diffs.push({...diff,diff_id:c.changeId,section:source.sectionId as MasterBankItem['item_type'],source_item_id:source.entryId,bullet_index:source.index})
 return {...detail,status:'valid'}
 })
 return {data,decisions,counters}
}
