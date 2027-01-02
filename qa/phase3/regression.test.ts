import {it,expect} from 'vitest'
import {analyzeJobDescriptionDeterministic as parse} from '@/features/tailoring/services/jobIntelligence'
import {analyzeTailoringOpportunity} from '@/features/tailoring/services/tailoringEngine'
import {SYNTHETIC_CANDIDATES as C} from '../ground-truth/candidates'
import {resolveDashboardCardScoreDisplay,computeResumeAnalysis} from '@/lib/resume/analysis-engine'
import type {ResumeListItem} from '@/types/resume'
export const assess=(summary:string,jobDescription:string)=>analyzeTailoringOpportunity({profile:{...C[0].profile,summary,languages:[],linkedin_url:null},careerProfileItems:[],jobDescription,useAi:false})
it('splits conjunctions but preserves alternatives',()=>{
expect(parse('Docker, SQL and Kubernetes').requirements.map(r=>r.requirement)).toEqual(['Docker','SQL','Kubernetes'])
expect(parse('Java and Spring Boot').requirements).toHaveLength(2)
expect(parse('Zendesk or Jira').requirements).toHaveLength(1)
expect(parse('Three years Java or two years Kotlin').requirements[0].alternatives?.map(a=>a.years)).toEqual([3,2])
})
it('distinguishes project transfer from professional evidence',async()=>{
const x=await assess('Built reports using Power BI. Learning Tableau.','Required: Tableau')
expect(x.strategy).toBe('transferable')
expect(x.eligibility.assessment?.eligibilityStatus).toBe('needs_confirmation')
expect(x.evidenceMatches[0].status).toBe('TRANSFERABLE')
})
it('rejects stale summary snapshots',()=>{
const snapshot=computeResumeAnalysis({content:C[0].content,templateId:'classic',spacingMode:'auto',resumeVersion:1})
const card=resolveDashboardCardScoreDisplay({kind:'manual',revision:2,analysis_snapshot:snapshot} as ResumeListItem)
expect(card.atsCompatibilityScore).toBeNull()
})
