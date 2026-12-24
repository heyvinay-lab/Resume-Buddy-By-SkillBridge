# Candidate and job discrepancies

Numbers refer to gt-, cand- and jd- identifiers. Score and strategy run from reproduced baseline to final. D means direct, T transferable, M mismatch. [Baseline](baseline.json) and [final](matrix.json) contain the per-requirement decisions, evidence IDs and explanations. Root causes below reflect the observed branches and label review. Proposed corrections require independent validation.

|GT|Candidate / JD|Band|Score|Expected|Strategy|Evidence, diagnosis and proposed correction|Priority|
|---|---|---|---|---|---|---|---|
|022|28 / 02|35–78|33 → 27|T|D → T|Zendesk and CRM verified, inbound tenure and four other mandatory conditions unknown. One tool used to override the majority gap. Fixed that strategy path. Score floor assumes too much about night shift and equipment. Ask separately.|P1|
|024|19 / 03|50–100|80|T|D|Hackathon React and responsive work match both technical requirements. Education partial. Junior role allows project evidence. Re-adjudicate whether employment is actually needed.|P2|
|029|11 / 20|50–100|67|D|T|Python duration verified, infrastructure compound partial. AI-to-software adjacency takes precedence. Split Docker, SQL and Kubernetes and weight required skills before adjacency.|P2|
|072|01 / 04|30–72|31|T|M|Kotlin project and Compose partial, Git unverified. Four years required triggers large experience deficit. Separate project relevance from eligibility.|P2|
|075|02 / 17|20–65|15 → 12|T|M|Both ticketing and troubleshooting unverified. General domain and zero mandatory evidence outweigh title similarity. Ask for actual support work before claiming transfer.|P2|
|079|05 / 01|40–88|43 → 48|D|M|Platform overlap partial, Java stack and Git insufficient. Staff platform falls into general domain. Recognize platform engineering as adjacent but require Java proof for direct.|P1|
|080|06 / 17|30–75|23 → 20|T|M|Zendesk present, SQL/API troubleshooting absent. “Zendesk or Jira” gets partial and support domains split. Parse alternatives and recognize support bridges separately from technical qualification.|P1|
|081|10 / 03|55–95|57|D|T|React stack and degree partial. No full mandatory match. Split compound web requirements and distinguish freelance evidence from missing education.|P2|
|084|13 / 02|20–65|11 → 14|T|M|Six of seven mandatory checks unverified, including continuity and voice. Oracle assumes Zendesk transfer despite insufficient CRM evidence. Collect employment history and avoid inferring continuous work.|P2|
|089|19 / 18|35–76|24|T|D → T|Next.js title matched but sole production-year requirement missing. Majority-gap guard now prevents direct. Keep the experience cap and report project relevance separately.|P1|
|093|23 / 09|25–65|19|T|M|SOC tooling partial, five years operating production absent. General-domain fallback and duration gap combine. Recognize cybersecurity experience without crediting platform tenure.|P2|

Six scores outside band, nine relaxed strategy failures, four overlaps (075, 080, 084, 093), eleven unique. 022 and 089 were counted as strategy passes even before correction. All other strict-only final misses below are in band and accepted by the medium-tier exception.

|GT|Candidate / JD|Band|Score|Expected / actual|Cause and proposed correction|Priority|
|---|---|---|---|---|---|---|
|071|01 / 18|40–82|47|T / D|Next.js title direct, production year partial. Require verified tenure before direct.|P1|
|074|02 / 14|25–68|49|T / D|Excel outweighs missing compliance tenure. Distinguish mandatory experience from skill count.|P1|
|078|04 / 12|35–78|63|T / D|Title match with partial stack and conflicting eligibility. Request clarification before direct.|P1|
|082|10 / 12|35–78|72|T / D|Stack matched, conflicting one and four year thresholds. Make contradictory seniority a review state.|P1|
|094|24 / 01|25–65|62|T / D|Git matches, backend qualifications partial or absent. Reduce generic tool influence.|P1|

The original high tier sometimes starts at 50 despite its 65-point description. Low and medium bands overlap. Title lines can become requirements. The oracle encodes judgment about transferable potential where the implementation often predicts immediate eligibility. Preserve the labels, collect independent second ratings for those two questions, and evaluate each separately. No band was changed.
