import { McqSet } from '../../types/platform';
import { buildMcqSet } from './helpers';

export const BEHAVIORAL_SETS_2_3: McqSet[] = [
  buildMcqSet({
    id: 'mcq-behavioral-02',
    setNumber: 49,
    trackId: 'behavioral',
    trackSetIndex: 2,
    title: 'Blameless SEV-1 Incident Postmortems, Cross-Team Trade-Offs & Scope Reset',
    focusSummary: 'Handling active SEV-1 data outages (mitigate first vs blame), blameless postmortem root-cause analysis ("5 Whys" systemic fixes), cross-team conflict resolution (Upstream App Team vs Data Platform), technical debt vs feature speed, and emergency scope resets.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Trains Google-caliber incident command, blameless systems thinking, and cross-functional conflict resolution when production data breaks under high pressure.',
        explanation:
          'When a 2:00 AM pipeline failure corrupts CEO revenue dashboards or drops live fraud events, interviewers don’t just check whether you can debug SQL—they evaluate **how you lead under chaos**! Strong L4/L5/L6 Data Engineers **mitigate customer impact first** (rollback/freeze before root-cause forensics), **communicate crisply upward without panic**, run **Blameless Postmortems fixing systemic guardrails** (never *"human error -> tell Bob to be careful"*), and partner across Backend, ML, and Product teams without territorial turf wars.',
        keyTerms: [
          {
            term: 'Mitigate First -> Investigate Root Cause Second',
            definition: 'In an active SEV-1, priority #1 is stopping bleeding quickly (`roll back PR`, `pause downstream BI publish`, `failover to snapshot`)—NOT spending 90 minutes debugging subtle code edge cases while corrupted numbers stay live!',
          },
          {
            term: 'Blameless Postmortem ("Human Error Is a Symptom, Not a Root Cause")',
            definition: 'Assuming well-intentioned engineers fail only when **systems lacked guardrails** (missing CI test, missing WAP gate, unsafe prod write permission). Action items must be **systemic & preventative** (`add schema contract CI gate`), NEVER *"remind engineer to check twice"*.',
          },
          {
            term: 'Disagree and Commit',
            definition: 'Voicing technical concerns forcefully with data *before* a decision locks; once leadership weighs trade-offs and selects a path, aligning 100% behind execution without passive-aggressive sabotage—plus revisiting only when new empirical metrics emerge.',
          },
          {
            term: 'Clean Scope Reset ("Red/Amber/Green Transparency")',
            definition: 'When discovering a major hidden dependency mid-project, proactively surfacing `RAG = Red` early with concrete **Drop / Defer / Add Resource** options rather than silently crunching toward a surprise cliff.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Contrasts a weak blame-driven reaction vs a Google-grade Blameless SEV-1 response after an accidental table truncation.',
        title: 'Turning an Accidental `WRITE_TRUNCATE` Production Outage Into Permanent Resilience',
        input: 'At 09:15 AM, a tired engineer runs a backfill script targeting `prod.fct_orders` instead of `dev.fct_orders`, wiping 3 years of rows right before Executive Ops review.',
        transformation:
          '1) **09:18 AM Mitigation**: Immediately pause downstream BI/ML jobs and restore `prod.fct_orders` cleanly using **BigQuery Time Travel (`FOR SYSTEM_TIME AS OF ...`)** in <4 minutes!\n2) **09:25 AM Comms**: Post crisp `#incident` update confirming zero permanent loss and exact dashboard refresh ETA.\n3) **Blameless Postmortem**: Why could *any* human laptop run `WRITE_TRUNCATE` straight against Prod?! Action items: revoke standing human Prod write IAM (CI/CD service account only!), require `--dry_run` confirmation + separate GCP Prod project isolation!',
        output: 'Outage resolved in 10 minutes, zero blame culture, and an entire class of human-typo outages eradicated forever.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives the behavioral playbook for Incidents, Cross-Team Friction, and Scope Resets.',
        steps: [
          {
            stepTitle: 'Step 1: During Active SEV-1 — Appoint Clear Comms, Stop Bleeding, Restore Safe State',
            detail: 'Separate **Debugging** from **Stakeholder Comms** (updates every 30 mins), halt downstream propagation (`pause Looker sync / revert PR`), and restore known-good snapshot/Time Travel first.',
          },
          {
            stepTitle: 'Step 2: Write Actionable "Systems-Level" Postmortem Takeaways',
            detail: 'Trace `5 Whys` until hitting a missing technical guardrail (CI gate, WAP check, IAM boundary, alerting gap) and assign every P0 preventive action item a concrete **owner + due date**.',
          },
          {
            stepTitle: 'Step 3: Resolve Cross-Team Conflicts via Shared Customer Incentives',
            detail: 'When Backend breaks schemas or Product demands rushed shortcuts, avoid pointing fingers—make shared pain visible (`how 2 AM breaks wake BOTH teams`), automate producer-side CI contracts, and negotiate pragmatic SLAs.',
          },
          {
            stepTitle: 'Step 4: Speak Candidly Early When Reality Breaks Estimates',
            detail: 'Never hide slipping timelines until demo day; bring clear options (`Cut P2 features vs Move date by 5 days`) early while stakeholders still have room to maneuver.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Sharpens your intuition for Google-style behavioral multiple-choice evaluations.',
        clarifyingChecks: [
          'Does the answer prioritize **rapid mitigation & blast-radius containment** before perfectionist debugging?',
          'Does a postmortem option fix **engineering systems/guardrails** or blame individual carelessness (*"retrain Bob"*)?',
          'Does conflict resolution seek **collaborative alignment + shared data** before hostile escalation?',
        ],
        baselineToOptimal:
          'Weak answers hide mistakes, blame junior teammates, rewrite systems alone in silence, or write vague postmortem promises (*"be more careful"*). Optimal answers own mistakes transparently, mitigate rapidly, build automated guardrails, communicate calmly on cadence, and collaborate empathetically across teams.',
        commonTraps: [
          'Writing *"Engineer didn’t read the README warning"* as root cause in a postmortem -> **classic blame anti-pattern**; if a typo wipes Prod, the **architecture** failed!',
          'Trying to fix a breaking PR live in Prod for 2 hours instead of executing a **2-minute clean rollback** first!',
          'Going straight to the VP to complain about an uncooperative peer team before meeting 1-on-1 to understand their sprint constraints and incentives!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Active SEV-1 Triage: Rollback / Restore First vs Live Forensics',
        scenarioPrompt:
          'At 08:30 AM Monday, a dbt PR merged Friday night causes `mart_executive_kpis` to display **negative $4.2M revenue**, and the CEO’s Monday 09:00 AM board call starts in 30 minutes! Two engineers start arguing inside the complex 600-line SQL diff trying to figure out which CTE join broke. What should you lead the team to do RIGHT NOW?',
        options: [
          'Keep debugging the 600-line SQL CTE in dev for 45 minutes while the CEO looks at `-4.2M`.',
          '**Mitigate customer impact first**: immediately **revert the Friday PR (or restore Friday’s pre-merge table via BigQuery Time Travel `CLONE ... FOR SYSTEM_TIME AS OF`)** so dashboards show accurate verified data BEFORE 09:00 AM, notify stakeholders crisply of the ETA, and debug Friday’s PR calmly offline in dev afterward!',
          'Hide the revenue tile from Looker without telling anyone.',
          'Multiply `revenue` by `-1` manually in Prod.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Golden rule of incident command: **Decouple Mitigation from Root-Cause Investigation**! Reverting or Time-Travel cloning restores verified CEO numbers in <5 minutes well ahead of 09:00 AM, removing panic so engineers can debug thoroughly in dev without cutting corners.',
          whyOptionsFail: [
            'Debugging live for 45 minutes guarantees the CEO walks into the 09:00 AM board call with broken `-$4.2M` numbers.',
            'Verified: Immediate rollback / Time-Travel restore protects the business first, then calm offline root-cause debugging.',
            'Stealth-deleting executive dashboard tiles breaks trust without fixing data.',
            'Hacking `* -1` in Prod corrupts underlying rows worse.',
          ],
          interviewerFollowUp:
            'Once `mart_executive_kpis` is cleanly restored via Time Travel before 09:00 AM, what **postmortem guardrail** stops a broken Friday PR from ever overwriting `mart_executive_kpis` again?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Blameless Postmortem Root Cause vs Human-Blame Action Items',
        scenarioPrompt:
          'During a Blameless Postmortem after an engineer accidentally ran `DELETE FROM prod.users` without a `WHERE` clause in BigQuery Console, a manager writes the Action Item: *"Tell the engineer to double-check every SQL query carefully and send a warning memo to the team."* Why must you push back on this Action Item, and what replaces it?',
        options: [
          'Approve the memo—reminding engineers to be careful stops all typos forever.',
          '**"Be more careful" fails 100% of the time under fatigue or stress!** Treat human error as a **symptom of missing systemic guardrails**: replace the memo with concrete **engineering controls**—remove standing `dataEditor` write permissions from humans in Prod (CI/CD service accounts only), enforce **break-glass JIT approval** for manual fixes, and add BigQuery **Table Snapshots**!',
          'Fire the engineer publicly to make an example.',
          'Ban all SQL queries by hand forever, even in `dev`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'In Google’s SRE/Engineering culture, blaming humans for lacking superhuman vigilance fixes nothing—the *next* tired engineer will hit the exact same footgun! Systemic safeguards (**least-privilege Prod IAM + CI-only mutations + Snapshots**) eliminate the entire failure class permanently.',
          whyOptionsFail: [
            'Memos and good intentions don’t prevent 2 AM console typos.',
            'Verified: Replace blame/memos with systemic IAM least-privilege, CI-only Prod writes, and Snapshots.',
            'Punitive blame drives engineers to hide mistakes rather than report incidents early!',
            'Engineers need fast `dev` exploration—tight guardrails belong specifically at Prod boundaries.',
          ],
          interviewerFollowUp:
            'What happens psychologically to **incident detection speed** across an engineering org if leadership punishes people for honest Prod mistakes?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Partnering With an Uncooperative Upstream Backend Team ("Not Our Problem")',
        scenarioPrompt:
          'Every two weeks, the Payments Backend team pushes undocumented JSON changes inside Kafka `payment_events`, breaking your BigQuery Dataflow pipeline at 3 AM. When you Slack their Tech Lead asking them to adopt Protobuf Schema Registry checks, they push back: *"We have tight product deadlines—analytics schema checks will slow our sprints down!"* How do you resolve this cross-team stalemate?',
        options: [
          'Escalate immediately to both VPs before talking live with the Backend Lead.',
          'Book a collaborative **20-minute 1-on-1** to understand their velocity pressure, show **shared business impact** (when `payment_events` breaks, *their own* executive GMV dashboard & fraud alerts go blind too!), and **offer to do the initial heavy lifting**: wire a fast **5-second non-blocking/CI Schema Compatibility hook** + clean `v2` evolution guide so Backend barely spends 10 minutes per PR while eliminating 3 AM firefights!',
          'Secretly write fragile regex hacks inside Dataflow so you never have to talk to them.',
          'Shut down all payment analytics dashboards in protest.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Cross-team resistance usually stems from **misaligned perceived effort vs benefit**! Showing shared visibility impact, lowering friction by doing the initial CI/Registry setup *for* them, and agreeing on a tiny fast PR check turns adversaries into partners cleanly without political escalation.',
          whyOptionsFail: [
            'Escalating to VPs before a direct collaborative 1-on-1 breeds lasting resentment.',
            'Verified: Align on shared outcomes, absorb initial setup friction cleanly, and build low-overhead CI schema checks together.',
            'Fragile downstream regex patches break silently on the next unannounced change and dump bad GMV numbers.',
            'Retaliatory shutdowns hurt the company and customer.',
          ],
          interviewerFollowUp:
            'If after collaborative pairing and shared-impact framing the Backend Lead STILL refuses any schema notice while breaking Tier-1 regulatory reports, *then* how do you escalate constructively?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Owning Your Own Severe Bug Transparently (High-Integrity Leadership)',
        scenarioPrompt:
          'Two weeks after shipping a marketing attribution refactor you personally wrote, you spot a subtle `LEFT JOIN` bug in your own SQL that **overstated Marketing ROAS by +22%**—and Marketing already used that number to justify doubling ad spend next week! Nobody else has noticed yet. What do you do?',
        options: [
          'Fix it quietly tonight in Git without telling anyone and hope Marketing doesn’t notice the 22% drop tomorrow.',
          '**Own it immediately and transparently**: quantify the exact impact (`+22% ROAS across last 14 days`), **notify your Manager and the Marketing Lead right away** before they lock next week’s ad budget, ship + validate the clean fix with a backfill, and add an **automated cross-layer reconciliation test** so that join bug cannot recur!',
          'Blame the upstream ad-network API subtly.',
          'Wait until next quarter’s audit.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Integrity and speed prevent a small engineering bug from turning into millions of wasted ad spend! Immediately informing Marketing *before* they commit budget—paired with exact impact quantification, rapid backfill, and a regression test—earns huge credibility rather than hurting it.',
          whyOptionsFail: [
            'Stealth-fixing lets Marketing burn double ad spend on false ROI—and creates panic when charts suddenly plunge 22% overnight with zero explanation!',
            'Verified: Surface impact immediately before budget decisions lock, backfill cleanly, and add regression guards.',
            'Shifting blame onto APIs when you caused the `LEFT JOIN` bug destroys personal credibility completely.',
            'Waiting a quarter wastes massive marketing capital.',
          ],
          interviewerFollowUp:
            'Why is adding that **regression test** right alongside your bug fix non-negotiable in engineering reviews?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Saying "No" / Resetting Scope Mid-Flight ("Red/Amber/Green" Honesty)',
        scenarioPrompt:
          'You lead a 6-week lakehouse migration. At Week 3, you discover 14 legacy Informatica workflows contain undocumented C++ external UDFs that cannot auto-translate—making the original Week 6 all-in delivery impossible at quality! Your teammate suggests *"Staying quiet and pulling 80-hour weeks hoping we catch up."* What is the senior leadership move?',
        options: [
          'Stay silent until Week 6 Day 4 and miss cutover by surprise.',
          'Raise an immediate **Week-3 Red/Amber Flag** with crisp facts + **3 concrete scope/timeline options**: e.g., Option A: deliver the core 85% high-ROI pipelines on Week 6 and shift those 14 complex C++ UDFs to Phase 2 (Week 8); Option B: add 1 specialist engineer to keep Week 6; Option C: move full cutover 2 weeks—giving leadership full control early!',
          'Quietly delete the 14 C++ UDF tables so Week 6 finishes on time.',
          'Work 80-hour weeks quietly and skip all reconciliation testing to hit Week 6.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Hiding schedule risk ("watermelon metrics: green on outside, red inside") is a classic project killer! Surfacing reality cleanly in Week 3 with phased value options preserves critical cutover safety and empowers sponsors to re-prioritize calmly.',
          whyOptionsFail: [
            'Surprising leadership at Week 6 ruins executive launch schedules.',
            'Verified: Early transparent Red/Amber escalation paired with phased scope options protects quality and trust.',
            'Silently dropping required business transforms breaks downstream compliance.',
            'Burning out teams and skipping reconciliation guarantees a catastrophic Prod outage on Week 6.',
          ],
          interviewerFollowUp:
            'How do you keep a project status update **"crisp and executive-ready"** without sounding alarmist or defensive when flipping status to Amber/Red?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Pragmatic "Disagree and Commit" vs Passive Resistance',
        scenarioPrompt:
          'Your team debates between **BigQuery + dbt** vs **Databricks + Spark** for a 3-TB analytics project. You strongly prefer BigQuery + dbt for TCO/simplicity and present solid benchmarks—yet after open debate, the Client CTO + Lead Architect pick Databricks because the client already holds a $2M committed Databricks contract and 20 Spark engineers! How do you behave starting tomorrow morning?',
        options: [
          'Keep complaining in standups and Slack (`"Well, BigQuery wouldn’t have this issue"`) whenever any minor Spark bug pops up.',
          '**Disagree and Commit**: once you’ve fairly presented your benchmarked perspective and leadership made an informed choice (committed spend + existing Spark team skills!), **put 100% energy into making the Databricks Lakehouse implementation rock-solid** (clean Delta Liquid Clustering, Unity Catalog, CI tests) without undermining morale!',
          'Quietly build a shadow BigQuery pipeline anyway without telling anyone.',
          'Refuse to pick up Databricks Jira tickets.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Notice too: the CTO actually had **valid organizational reasons** ($2M sunk commit + 20 Spark engineers!). **Disagree and Commit** means debating honestly with data *before* the call, then uniting unconditionally behind execution once decided.',
          whyOptionsFail: [
            'Constant "I told you so" sniping poisons team culture and slows delivery.',
            'Verified: Voice concerns cleanly pre-decision, then commit 100% to world-class execution once leadership decides.',
            'Shadow unauthorized pipelines split truth and double cloud costs.',
            'Refusing team work breaks collaboration completely.',
          ],
          interviewerFollowUp:
            'When SHOULD you **re-open** a "Disagree and Commit" decision months later rather than committing silently forever?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Paying Down Technical Debt vs Shipping Urgent Business Value (Strangler Fig)',
        scenarioPrompt:
          'Your team’s core Python ingestion framework is tangled legacy spaghetti (`0% tests`, brittle cron scripts) taking 40% of sprint capacity in firefighting—yet Product has an urgent Q3 launch needing 3 new revenue tables! You want to pause all product work for **3 months** to rewrite the framework from scratch. Product pushes back hard. What wins BOTH sides?',
        options: [
          'Shut down all product launches for a 3-month "Big Bang Rewrite" without Product buy-in.',
          'Propose an **Incremental Strangler-Fig Refactor tied to Product Delivery**: ship the 3 urgent Q3 tables on clean modern Dataform/Airflow patterns (`100% tested`), budget **~20% steady capacity per sprint** migrating the highest-firefighting legacy cron scripts one by one onto the clean template—cutting on-call pain monthly without freezing business features!',
          'Ignore tech debt forever until the entire system collapses.',
          'Rewrite everything secretly over weekends.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Full multi-month "freeze everything to rewrite" plans rarely survive—business needs evolve while the rewrite drags on (`Second-System Syndrome`)! **Strangler-Fig incremental modernization + dedicated ~20% engineering hygiene allocation** delivers urgent Q3 revenue *while* steadily shrinking on-call drag!',
          whyOptionsFail: [
            '3-month feature freezes almost always get cancelled halfway through, leaving two half-finished systems!',
            'Verified: Incremental Strangler-Fig modernization + bounded sprint tech-debt allocation balances velocity and reliability.',
            'Ignoring chronic 40% firefighting eventually grinds velocity to zero.',
            'Secret weekend rewrites burn people out and skip peer design reviews.',
          ],
          interviewerFollowUp:
            'How do you **quantify technical debt in business terms** (hours lost, missed SLAs, dollar compute waste) so a Product Manager gladly signs off on that 20% allocation?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Managing Stakeholder Expectations During Multi-Hour SEV-1 Recovery',
        scenarioPrompt:
          'A bad upstream Kafka schema change stalled your real-time warehouse ingestion for 2 hours. You just identified the fix (`schema mapping + Dataflow drain/redeploy + 2-hour backlog catchup`), which will take **75 minutes** to finish backfilling cleanly. Executives are pinging your Slack every 4 minutes asking *"Is it fixed yet?!"*. What communication rhythm calms chaos and keeps engineers focused?',
        options: [
          'Tell executives *"5 minutes!"* every 5 minutes for 75 minutes straight.',
          'Appoint a dedicated **Incident Communications Lead** (separate from the engineers running the Dataflow backfill!), post a single clear status thread (`#incident-updates`) stating **Known Impact, Root Cause Identified, Conservative Honest ETA (`~75–90 min` with buffer), and Exact Next Update Time (`every 20 mins`)**—shielding debugging engineers from Slack interruptions!',
          'Mute Slack completely for 2 hours until everything finishes.',
          'Let all 5 engineers reply independently with contradictory guesses in `#general`.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Over-optimistic *"5 more minutes!"* updates destroy executive credibility when they slip 6 times! Separating **Comms Commander** from **Ops Fixer**, giving an **honest buffered ETA**, and sticking to a predictable **15–20 minute heartbeat** eliminates Slack ping storms so engineers fix the job fast and accurately.',
          whyOptionsFail: [
            'Repeatedly missing optimistic "5 minute" promises makes leadership panic and micromanage.',
            'Verified: Dedicated Comms Lead + honest buffered ETA + predictable 20-min cadence protects both trust and engineering focus.',
            'Going radio silent for 2 hours fuels executive panic and escalations.',
            'Contradictory ad-hoc updates confuse stakeholders.',
          ],
          interviewerFollowUp:
            'Why is giving a **15–20% time buffer** on recovery ETAs (`75–90m` when you hope it takes `65m`) crucial during data backfills?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Resolving Code Review Friction Between Speed and Quality Standards',
        scenarioPrompt:
          'You review a teammate’s 800-line BigQuery/Python PR. It delivers an urgent feature cleanly, yet has **minor variable-naming nitpicks (`tmp1`)**, **1 missing unit test on a `NULL` division edge case**, and **an unpartitioned 10-TB full-table scan**. How do you structure your PR feedback constructively without blocking velocity over trivialities?',
        options: [
          'Write `"LGTM 👍"` and merge immediately to be nice.',
          'Use **Explicit Severity Prefixes (`[Blocking]` vs `[Nit]`)**: **approve cleanly once the two real risks are addressed** (`[Blocking]`: partition filter to stop the 10-TB scan + `NULL/0` division unit test), clearly label variable naming as **`[Nit / Optional]`** (`non-blocking`), and explain *why* briefly so the teammate learns cleanly without feeling nitpicked!',
          'Leave 35 terse passive-aggressive style comments blocking merge over whitespace.',
          'Rewrite their entire PR yourself silently and force-push onto their branch.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Google’s Code Review guidelines emphasize **distinguishing critical safety/cost issues from personal style preferences**! Marking cost (`10-TB scan`) and correctness (`NULL/0`) as `[Blocking]` while keeping style comments `[Nit / Non-blocking]` maintains high production standards AND rapid team morale.',
          whyOptionsFail: [
            'Rubber-stamping a 10-TB unpartitioned scan + `ZeroDivisionError` causes real outages and wasted budget.',
            'Verified: Prefix `[Blocking]` (cost/correctness) vs `[Nit]` (style) with clear rationale respects both quality and teammate velocity.',
            '35 blocking style nitpicks create resentment and slow critical delivery (`SQLFluff`/`Ruff` handles style automatically!).',
            'Force-pushing over a teammate’s branch strips ownership and teaches nothing.',
          ],
          interviewerFollowUp:
            'If 15 out of your 35 PR comments were about indentation and trailing commas, what **CI automation** solves that permanently?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Prioritizing Conflicting P0 Requests Across Two VPs Simultaneously',
        scenarioPrompt:
          'On Tuesday morning, **VP of Sales** asks you to build a custom commission pipeline *"URGENT this week"*, while **VP of Finance** tells you fixing the broken quarterly SEC audit pipeline is *"URGENT #1 priority this week"*. You realistically only have bandwidth for **one** this week! What is the worst thing to do vs the right move?',
        options: [
          'Say `"Yes"` to both VPs secretly, split days 50/50, and fail to finish EITHER by Friday!',
          '**Never silently drop one or overcommit both**: document realistic effort for each (`~4 days each`), bring both VPs (with your Manager/PO) together transparently (`"I can deliver 1 cleanly this week—let’s align on which is #1 vs starting Monday"`), securing explicit consensus on trade-offs!',
          'Ignore whichever VP scares you less.',
          'Let them fight in Slack while you pick randomly.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Half-finishing two P0s delivers **zero** finished outcomes by Friday! Forcing transparent cross-stakeholder prioritization (putting both requests side-by-side with clear capacity limits) solves priority collisions constructively—often revealing one task can actually wait 4 days safely.',
          whyOptionsFail: [
            'Attempting both simultaneously guarantees two half-baked, missed Friday commitments.',
            'Verified: Surface capacity limits transparently and align VPs/Manager on an explicit #1 vs #2 order.',
            'Ignoring a VP silently guarantees Friday escalation.',
            'Randomly guessing risks delaying an SEC regulatory deadline.',
          ],
          interviewerFollowUp:
            'Between an **external SEC regulatory audit fix** and an **internal sales dashboard enhancement**, which objective criterion usually breaks the tie cleanly?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling a Teammate Consistently Missing Commitments / Quality Bars',
        scenarioPrompt:
          'A peer engineer on your consulting squad has delivered broken, untested dbt PRs 3 sprints in a row, causing others to stay late fixing pipelines. How do you address this professionally BEFORE escalating formally?',
        options: [
          'Complain behind their back to other teammates in private DMs.',
          'Hold a **candid, empathetic 1-on-1 conversation anchored in specific observations** (*"In the last 3 PRs, missing `unique` tests broke staging—is something unclear in our dbt patterns, or is sprint load overwhelming?"*), offer concrete pairing on the checklist/CI workflow, and only escalate constructively to the Lead with factual patterns if issues persist!',
          'Quietly fix all their PRs forever without ever mentioning anything.',
          'Call them out sarcastically in the Monday all-hands meeting.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Direct, kind, fact-based peer feedback solves 80% of collaboration friction! Maybe they struggled with an unfamiliar BigQuery/dbt rule or personal overload—pairing once often fixes it permanently, whereas gossip or silent resentment destroys team health.',
          whyOptionsFail: [
            'Gossiping behind peers’ backs poisons psychological safety without helping them improve.',
            'Verified: Candid empathetic 1-on-1 grounded in concrete examples + pairing support comes first.',
            'Silently covering for recurring breaks burns *you* out and hides systemic skill gaps.',
            'Public humiliation destroys trust across the entire team.',
          ],
          interviewerFollowUp:
            'Why is anchoring feedback on **specific observable artifacts** (`"missing unique test in PR #412"`) infinitely better than personality labels (`"you are careless"`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Automating Manual Toil Instead of Becoming Human Middleware',
        scenarioPrompt:
          'Every Monday morning for 3 months, analysts file 15 Jira tickets asking Data Engineering to manually upload updated regional Excel target sheets into BigQuery (`takes 4 hours/week` of engineer time and still introduces copy-paste typos!). What is the SRE / Engineering response to recurring manual toil?',
        options: [
          'Hire 2 interns specifically to copy-paste Excel sheets every Monday.',
          '**Eliminate Toil via Self-Service Automation**: build a **validated self-service upload workflow** (e.g., Google Sheets -> BigQuery External/Connected Sheet or GCS landing dropzone + automated Dataform/dbt schema/range validator posting instant Slack pass/fail back to the analyst)—reclaiming 200 engineering hours/year with zero typos!',
          'Close the Jira queue and tell analysts they can’t update targets anymore.',
          'Do it faster yourself in 2 hours instead of 4.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Google SRE culture treats **repetitive manual data-ops tickets as bugs to engineer away**! Giving analysts a self-service Google Sheet / GCS upload backed by **strict automated schema/type validation** eliminates engineer bottlenecks AND prevents manual copy-paste bugs simultaneously!',
          whyOptionsFail: [
            'Hiring people to do repetitive manual toil scales linearly in cost and errors.',
            'Verified: Turn recurring manual tickets into validated self-service workflows.',
            'Blocking business target updates breaks operational reporting.',
            'Doing repetitive toil slightly faster still wastes senior engineering time indefinitely.',
          ],
          interviewerFollowUp:
            'If analysts load targets directly via a **Google Sheet connected to BigQuery**, what **validation gate** prevents a broken analyst typo (`"$100k"` string instead of `100000`) from crashing downstream marts?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Handling "Unknown Unknowns" During Legacy Data Quality Discovery',
        scenarioPrompt:
          'Midway through migrating a 10-year-old healthcare warehouse, your profiling scripts uncover that **18% of historical patient DOBs are `"1900-01-01"`** and `country` has **47 variants (`"US"`, `"U.S.A."`, `"us "`, `"United States"`)**. Clinical leadership refuses to rewrite 10 years of legacy EHR rows upstream. How do you handle dirty source history cleanly?',
        options: [
          'Silently coerce `"1900-01-01"` to `CURRENT_DATE()` so everyone looks newborn.',
          'Preserve raw history faithfully in **Bronze (`raw`)**, implement **transparent, documented normalization & sentinel-handling rules in Silver (`stg_`)** (`NULLIF(dob, "1900-01-01")` + `is_sentinel_dob` flag + canonical ISO country lookup seed!), and align with Clinical/BI owners on exact metrics impact!',
          'Drop all 18% of patients completely (`WHERE dob != "1900-01-01"`), erasing 18% of revenue and patient history!',
          'Wait 1 year for the EHR vendor to fix historical records.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Real-world enterprise data is ALWAYS messy—never silently discard 18% of customers/patients OR fabricate fake dates! Keeping raw immutable in Bronze while applying **transparent, flag-documented cleaning in Silver** (`NULL` unknown DOB + `is_unknown_dob` boolean + canonical ISO mapping) preserves 100% financial/patient counts while keeping age calculations accurate!',
          whyOptionsFail: [
            'Coercing `"1900-01-01"` to today’s date breaks pediatric vs geriatric analytics completely!',
            'Verified: Preserve Bronze immutable; normalize & flag sentinels transparently in Silver with stakeholder sign-off.',
            'Filtering out 18% of rows causes massive unexplained drops in revenue and patient totals!',
            'Waiting a year blocks the entire migration unnecessarily.',
          ],
          interviewerFollowUp:
            'Why is adding an explicit **`is_sentinel_dob` boolean flag** alongside `NULL` superior for clinical data governance?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Protecting Team From Burnout & Hero-Culture Fire Drills',
        scenarioPrompt:
          'Your Data Platform team has been paged **14 nights this month** because fragile legacy jobs fail intermittently around 3 AM, and the team proudly wears `"all-nighter heroism"` as a badge of honor—yet two strong engineers just gave notice! As Senior DE / Tech Lead, how do you break hero-culture permanently?',
        options: [
          'Praise late-night Slack heroics harder and send pizza.',
          'Reframe 3 AM pages as **systemic platform failures, never personal heroism**: enforce **Error Budgets / Pager Hygiene** (`every night page creates a mandatory root-cause/auto-heal ticket prioritized over new features next sprint!`), add idempotent retries/circuit-breakers, move non-urgent batch alerts from **PagerDuty 3 AM -> Slack 9 AM**, and protect sustainable on-call rotations!',
          'Rotate 1 junior engineer onto 24/7 permanent on-call.',
          'Turn off all PagerDuty alerts completely, including Tier-1 billing outages.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Hero culture masks failing infrastructure and burns out top talent! Treating every unactionable or non-critical 3 AM page as an engineering defect (`route non-SLA batch failures to 9 AM Slack`, fix top noisy flakers first via Error Budgets) restores sleep, retention, and true Tier-1 reliability.',
          whyOptionsFail: [
            'Rewarding sleep-deprived heroism accelerates attrition without curing flaky jobs.',
            'Verified: Fix noisy pager root causes via Error Budgets, downgrade non-urgent batch alerts out of 3 AM pages, and build idempotent recovery.',
            'Dumping 24/7 pages onto one junior engineer guarantees immediate burnout and attrition.',
            'Disabling Tier-1 billing alerts hides real customer outages.',
          ],
          interviewerFollowUp:
            'What simple heuristic distinguishes a **true 3 AM PagerDuty Wake-Up Alert** from a **9 AM Slack Ticket**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Delivering Constructive Post-Incident Feedback Across Org Boundaries',
        scenarioPrompt:
          'A junior Marketing Ops analyst accidentally scheduled a Heavy Looker Explore refresh every **60 seconds across 50 tiles**, saturating BigQuery slots and delaying Finance reporting by 2 hours. How do you handle follow-up with Marketing Ops?',
        options: [
          'Revoke all of Marketing Ops’s BigQuery access permanently without notice.',
          'Reach out kindly 1-on-1 to explain what happened (*"hourly vs 60-second refresh"*), show them how to tune Looker caching/PDT intervals cleanly, AND implement **BigQuery Workload Isolation (separate `bi_exploratory` slot reservation vs `finance_tier1` reservation)** so no ad-hoc Looker schedule can ever starve Finance again!',
          'Send a sarcastic meme mocking Marketing in `#all-hands`.',
          'Ignore it and hope they notice the slot chart.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Analysts shouldn’t have to guess platform slot limits—if one 60-second Looker schedule can starve Tier-1 Finance reporting, the **platform lacked Workload Isolation**! Coach the analyst warmly *and* isolate BI vs Finance BigQuery Reservations permanently.',
          whyOptionsFail: [
            'Revoking Marketing’s analytics access halts business operations and breeds hostility.',
            'Verified: Coach kindly on Looker caching/PDT intervals AND isolate workloads via dedicated BigQuery Reservations.',
            'Public mockery destroys cross-functional collaboration.',
            'Ignoring it guarantees another 2-hour Finance delay tomorrow.',
          ],
          interviewerFollowUp:
            'In **Looker + BigQuery**, what two native features prevent 50 dashboard tiles from re-querying raw BigQuery every 60 seconds?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Assumptions Before Diving Into 2 Weeks of Coding ("Measure Twice")',
        scenarioPrompt:
          'A PM writes a 2-line Jira ticket: *"Need `user_ltv_90d` table in BigQuery for Retention team by next sprint."* Instead of coding straight away for 5 days, what 3 quick alignment checks take 10 minutes today and save days of rework?',
        options: [
          'Code immediately using whatever LTV formula you guess first.',
          'Verify in a quick message/huddle: 1) **Exact business formula** (gross GMV vs net contribution margin after refunds/COGS?); 2) **Grain & Population** (registered users only vs all visitors, cohort anchor = signup date vs first purchase?); 3) **Freshness & Consumer** (daily BI table vs real-time ML Feature Store lookup)!',
          'Wait 5 days until sprint planning to ask.',
          'Build 6 different LTV tables guessing all combinations.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Terms like `"LTV"`, `"Churn"`, and `"Active User"` mean 5 totally different formulas across Product, Finance, and ML! Spending 10 minutes aligning on exact formula, grain, cohort anchor, and freshness SLA prevents 5 days of wasted rework.',
          whyOptionsFail: [
            'Guessing gross vs net margin almost guarantees rebuilding the table next sprint.',
            'Verified: Confirm exact formula, grain/anchor, and freshness/consumer SLA in 10 minutes upfront.',
            'Waiting 5 days wastes half the sprint.',
            'Building 6 conflicting LTV tables creates warehouse bloat and confusion.',
          ],
          interviewerFollowUp:
            'Once aligned on `user_ltv_90d`, where should that exact definition live so future engineers don’t reinvent it?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Ethical / Dark-Pattern or Unfair ML Data Requests',
        scenarioPrompt:
          'During a pricing-optimization data pipeline task, a stakeholder asks you to join granular zip-code demographic census proxies closely correlated with protected racial/ethnic attributes directly into an automated loan/insurance pricing model *"because it boosts predictive lift slightly"*! What is your responsibility as the Data Engineer?',
        options: [
          'Silently add zip-code census proxies without documenting anything.',
          '**Flag Fairness, Legal & Regulatory Redlining Risk Immediately**: pause adding protected/proxy attributes, document the compliance concern (Fair Lending / GDPR / AI Governance), raise it with **Legal/Compliance + ML Ethics Lead**, and partner on **fairness-audited compliant features** instead!',
          'Say *"I just write pipelines, ethics isn’t my job."* ',
          'Rename the columns `x1`, `x2` so regulators can’t read them.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Data Engineers are the **gatekeepers of what enters training tables**! Quietly piping protected proxy features into credit/insurance pricing violates Fair Lending / anti-discrimination laws globally and creates severe legal & reputational harm—and hiding column names (`x1`, `x2`) is an explicit compliance violation.',
          whyOptionsFail: [
            'Silently introducing discriminatory proxy redlining creates severe regulatory liability.',
            'Verified: Pause protected/proxy feature injection, escalate promptly to Compliance/Legal/Governance, and build audited alternatives.',
            'Engineers own data lineage, privacy, and responsible-AI compliance boundaries—never `"just following tickets"`.',
            'Obfuscating column names to evade audits constitutes intentional regulatory evasion!',
          ],
          interviewerFollowUp:
            'Even if `race` is NEVER in the dataset, why can **zip code + first/last name** still trigger disparate impact audits—and how do ML Governance platforms test for it?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Turning Vague Post-Incident "Better Monitoring" Into Specific Actionable SLO Alerts',
        scenarioPrompt:
          'Reviewing a postmortem draft, you see Action Item #3: *"Add better monitoring for the Dataflow job."* Based on Google SRE standards, why is that action item ineffective, and how should you rewrite it?',
        options: [
          'Leave *"Add better monitoring"* as-is; everyone knows what it means.',
          'Make it **concrete, measurable, and actionable**: *"Add Cloud Monitoring alert paging Data-OnCall (`#data-sev1`) if Pub/Sub `oldest_unacked_message_age > 600s` OR Dataflow `system_lag > 180s` for 5 consecutive mins, linked to Runbook `/runbooks/df-lag` — Owner: @alex, Due: May 22"*!',
          'Add 45 email alerts for every CPU 5% wiggle.',
          'Assign it to `"The Team"` with no due date.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Vague postmortem items (`"improve tests"`, `"add monitoring"`, `"owner: team"`) NEVER get done! Assigning an exact **symptom metric + threshold + linked runbook + single named owner + target date** turns lessons learned into real operational armor.',
          whyOptionsFail: [
            'Generic phrases get checked off prematurely or forgotten completely.',
            'Verified: Specify exact metric/threshold, linked runbook, named owner, and due date.',
            '45 noisy CPU emails create instant alert fatigue without catching pipeline lag.',
            'Unowned `"The Team"` items with no date virtually never ship.',
          ],
          interviewerFollowUp:
            'Why is alerting on **symptom metrics (`oldest_unacked_message_age > 600s`, `freshness_lag > 15m`)** far superior to alerting on **cause metrics (`CPU > 70%`)**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Leading Through Influence Without Formal Authority Across Squads',
        scenarioPrompt:
          'You notice 4 different product squads building duplicate, incompatible customer-identity resolution SQL queries in their separate schemas—causing each squad’s "Daily Active User" count to differ by 15%! You are an IC Data Engineer with **zero direct reporting authority** over those 4 squads. How do you drive adoption of one shared identity table?',
        options: [
          'Send a stern email commanding all 4 squads to stop their work immediately.',
          '**Lead via Utility, Data & Social Proof**: document the exact 15% discrepancy calmly across squads, **build one clean, fast, well-tested `dim_unified_identity` table** (solving edge cases *all 4 squads hated dealing with*!), pair with **1 friendly squad first** as a flagship success saving them maintenance hours, and share benchmarks at Data Guild so the other 3 adopt eagerly!',
          'Build a 5th duplicate identity table in secret.',
          'Do nothing since you don’t manage them.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Senior ICs influence **by removing pain and proving value**, never by issuing mandates without authority! Making the golden shared table **easier, faster, and cleaner** than each squad’s homegrown hack—starting with one lighthouse adopter—creates organic pull across the org.',
          whyOptionsFail: [
            'Top-down commands from a peer IC without authority trigger immediate territorial resistance.',
            'Verified: Solve shared pain cleanly, win 1 flagship adopter first, and scale adoption through concrete value.',
            'A 5th secret identity table adds to the chaos.',
            'Accepting 15% broken company metrics hurts every executive decision.',
          ],
          interviewerFollowUp:
            'Once all 4 squads adopt your `dim_unified_identity` table, how do you **govern changes to it** so Squad A’s tweak doesn’t break Squad C?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Writing Runbooks That Actually Work at 3:00 AM',
        scenarioPrompt:
          'During an incident, an on-call engineer opens your Airflow DAG’s linked Runbook and finds only a stale 2023 architecture overview diagram—zero commands for checking why it failed or how to safely backfill! What belongs in a **3 AM-ready Data Pipeline Runbook**?',
        options: [
          'A 15-page essay on Hadoop history.',
          'Crisp operational action blocks: **1) Business Impact / SLA**, **2) Quick Diagnostic Queries (`top 3 SQL/log checks`)**, **3) Safe Idempotent Recovery / Replay Steps (copy-pasteable CLI/UI commands)**, **4) Rollback Steps**, and **5) Upstream Owner Escalation Contacts**!',
          'Just `"Restart Airflow"` blindly.',
          'Nothing—tell on-call to read 5,000 lines of Scala code at 3 AM.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'At 3 AM, cognitive bandwidth is low and stress is high! Short, verified, copy-pasteable diagnostic queries (`check DLQ`, `check upstream freshness`), safe idempotent replay instructions, and exact upstream escalation contacts slash MTTR from hours to minutes.',
          whyOptionsFail: [
            'Background history essays don’t tell on-call how to recover a failed partition.',
            'Verified: Impact + fast diagnostic checks + safe copy-pasteable replay steps + escalation contacts make runbooks truly 3-AM-ready.',
            'Blind restarts rarely fix schema breaks or quota exhaustion and can worsen duplicate writes.',
            'Forcing cold code reading at 3 AM explodes MTTR.',
          ],
          interviewerFollowUp:
            'How do teams stop runbooks from rotting out of date over 12 months (**hint: `PR checklist` + `GameDays`**)?',
        },
      },
    ],
  }),

  buildMcqSet({
    id: 'mcq-behavioral-03',
    setNumber: 50,
    trackId: 'behavioral',
    trackSetIndex: 3,
    title: 'Googleyness, Technical Mentorship, Security/Privacy Ownership & Migration Leadership',
    focusSummary: 'Google "Googleyness & Leadership" competencies: psychological safety & inclusive mentorship, navigating ambiguity in large migrations, admitting what you don’t know honestly, championing engineering rigor, cost consciousness ("frugal cloud design"), and handling multi-timezone global collaboration.',
    briefing: {
      whatIsThisTopic: {
        sectionDefinition: 'What this section is for: Distills Google’s "Googleyness & Leadership" evaluation rubric specifically through the lens of Cloud & Data Engineering collaboration, mentorship, and large-scale migration ownership.',
        explanation:
          'Google’s **Googleyness & Leadership** loop probes how you act when nobody is watching and rules are unclear: **Comfort with Ambiguity**, **Intellectual Humility** (*saying "I don’t know yet—let’s test/measure"* instead of bluffing), **Psychological Safety & Inclusive Mentorship** (lifting teammates up cleanly), **Ownership Beyond Your Job Description**, and **Customer-First Cost & Privacy Stewardship**.',
        keyTerms: [
          {
            term: 'Intellectual Humility & Evidence Over Ego',
            definition: 'Admitting gaps transparently (*"I haven’t benchmarked BigLake vs native tables on Iceberg at 50 TB—let’s run a 1-hour test"*), changing your mind openly when new data disproves your initial proposal, and giving credit generously.',
          },
          {
            term: 'Teaching How to Fish (High-Leverage Mentorship)',
            definition: 'Rather than fixing every junior bug yourself or lecturing answers, asking guiding questions (*"What does the Spark UI Stage tab show on task skew?"*), pairing on live debugging, and writing reusable templates/patterns that level up the whole team.',
          },
          {
            term: 'Psychological Safety',
            definition: 'An environment where any engineer—especially junior or newly onboarded teammates—feels completely safe asking *"dumb"* questions, flagging early risks, or challenging a Staff Engineer’s design without ridicule.',
          },
          {
            term: 'Zero-Trust Privacy & Cloud Frugality Mindset',
            definition: 'Treating customer data privacy and client cloud dollars with the same extreme care as your own bank account—defaulting to least privilege, deleting idle test clusters, and optimizing scans proactively.',
          },
        ],
      },
      workedExample: {
        sectionDefinition: 'What this section is for: Shows how a Google-caliber engineer reacts when caught between bluffing an uncertain answer vs demonstrating intellectual humility and structured discovery.',
        title: 'Handling an Unexpected Question on an Unfamiliar Client Stack Mid-Readout',
        input: 'In a Google Cloud Consulting architecture workshop, the Client Principal Engineer suddenly asks about a niche SAP HANA CDC edge case you aren’t 100% certain of (*"Does SLT replication handle cluster table DDL deletes cleanly through Datastream?"*).',
        transformation:
          'Weak response: bluff a confident guess (and get caught wrong in Week 2!).\n**Strong Googley Response**: *"Great catch—I know SAP SLT handles standard transparent tables cleanly, whereas cluster/pool tables can behave differently depending on SAP licensing & Datastream adapter support. Rather than guess, let me verify exact SAP/Datastream docs + run a quick sandbox check with our SAP specialist and get you a verified answer by 4 PM today."*',
        output: 'Client Principal respects your integrity 10x more, avoids a risky blind design assumption, and trusts every subsequent recommendation you make.',
      },
      howToDoIt: {
        sectionDefinition: 'What this section is for: Gives concrete behavioral habits tested across Googleyness & Leadership loops.',
        steps: [
          {
            stepTitle: 'Step 1: Default to "Strong Opinions, Weakly Held" With Real Benchmarks',
            detail: 'Propose clear concrete architectures from first principles, then welcome challenges eagerly and let real profiling data settle debates—never attaching personal ego to your initial design.',
          },
          {
            stepTitle: 'Step 2: Multiply Impact Through Mentorship, Documentation & Reusable Golden Paths',
            detail: 'When asked the same Spark/BigQuery question twice, mentor the person warmly *and* turn the answer into a 1-page Golden Path doc or CI template that accelerates the next 10 engineers.',
          },
          {
            stepTitle: 'Step 3: Design Explicitly for Multi-Timezone Asynchronous Clarity',
            detail: 'Working across Bengaluru, London, and Mountain View? Write crisp **RFC / Design Docs with Decision Logs, Context, and Clear Explicit Asks**, avoiding blocking 24-hour ping-pong loops.',
          },
          {
            stepTitle: 'Step 4: Practice Active Cost & Security Ownership Even When Unasked',
            detail: 'Spot an idle 16-node Dataproc dev cluster or unencrypted staging bucket? Don’t walk past broken windows—clean up or flag with auto-TTL Terraform policies immediately.',
          },
        ],
      },
      howToApproach: {
        sectionDefinition: 'What this section is for: Guides your choices across leadership, mentorship, cross-timezone collaboration, and ethics scenarios.',
        clarifyingChecks: [
          'Does an option bluff certainty, hoard credit, or mock beginner questions (anti-Googley!)?',
          'Does mentorship **empower the mentee to learn** rather than creating dependency or impatience?',
          'In global async collaboration, does the answer optimize **written clarity & timezone empathy** over endless live meetings?',
        ],
        baselineToOptimal:
          'Weak answers bluff technical trivia, hoard heroic knowledge, dismiss junior feedback, or ignore idle cloud waste/privacy gaps outside their Jira ticket. Optimal answers pair intellectual humility with rigorous experiments, amplify teammates psychologically & technically, collaborate smoothly across global time zones, and take total ownership of quality, privacy, and cost.',
        commonTraps: [
          'Bluffing an unsure technical answer in front of a client or interviewer -> destroys trust instantly when checked!',
          'Solving a junior teammate’s bug silently yourself at midnight instead of pairing/coaching them -> fast once, zero growth for the team!',
          'Scheduling daily mandatory status meetings at 11:30 PM Bengaluru time or 5:00 AM California time when crisp **async Design Docs / RFCs + recorded walkthroughs** work 10x better!',
        ],
      },
    },
    items: [
      {
        difficulty: 'Medium',
        conceptTag: 'Intellectual Humility Under Client Technical Questioning (Never Bluffing)',
        scenarioPrompt:
          'During a live architecture workshop with a major telecom client, their Staff Engineer asks a super-specific question about whether a niche BigQuery Omni cross-region Iceberg feature supports column-level masking with their legacy AWS KMS setup—and you genuinely aren’t 100% sure of the exact current GA matrix! What builds the highest client trust?',
        options: [
          'Confidently bluff `"Yes, 100% supported out of the box!"` so you look smart in the room, hoping to figure it out next week.',
          'Practice **Intellectual Humility**: answer transparently, *"I know standard BigQuery Policy Tags work on BigLake/native tables, though I want to double-check the exact current GA matrix for BigQuery Omni + AWS KMS masking rather than guess. Let me verify with engineering and send you a documented confirmation + POC test by tomorrow morning."*',
          'Change the subject quickly without acknowledging the question.',
          'Say *"Google docs are confusing, probably not"* without checking.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Senior clients test advisors constantly for truthfulness! A single caught bluff destroys credibility across the entire $5M migration; an honest *"Let’s not guess—I’ll verify exact GA docs + test and follow up by tomorrow morning"* signals deep integrity and rigor.',
          whyOptionsFail: [
            'Bluffing technical limitations leads to broken Week-4 architectures and permanent distrust.',
            'Verified: Never bluff—be transparent about boundaries, verify empirically, and close the loop fast on deadline.',
            'Dodging questions makes clients lose confidence immediately.',
            'Dismissing platform capabilities without checking misses real supported features.',
          ],
          interviewerFollowUp:
            'After promising `"I’ll verify and follow up by tomorrow morning"`, what happens if it turns out BigQuery Omni has a genuine constraint there—how do you present the bad news cleanly?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Inclusive Mentorship That Teaches Debugging Mindset (Not Just Answers)',
        scenarioPrompt:
          'A newly hired Junior Data Engineer pings you stuck for the 3rd time on a failing PySpark job: *"My job crashed with OOM, can you fix my code please?"* You could spot and patch the missing `.filter()` or broadcast join in 90 seconds yourself—what approach creates **10x long-term leverage** for both the junior and the team?',
        options: [
          'Fix the PR yourself silently in 90 seconds without telling them what changed.',
          'Jump on a friendly **15-minute screen-share**: ask what hypotheses they’ve checked so far, walk them live through the **Spark UI `Stages / Skew / Spill` tabs** so *they* spot the oversized shuffle themselves, let them push the fix, and encourage them to write a quick `#til-spark` note for future hires!',
          'Reply `"Read the 300-page Spark docs"` and close the chat.',
          'Tell your manager the junior hire isn’t fast enough.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Fixing it yourself keeps the junior dependent forever; brushing them off kills psychological safety! Teaching *how to inspect Spark UI diagnostics* builds lasting engineering independence and confidence.',
          whyOptionsFail: [
            'Patching silently teaches zero diagnostic skill—they’ll hit the exact same OOM next week.',
            'Verified: Guided live diagnostic pairing (`Spark UI`) builds permanent problem-solving capability and psychological safety.',
            'Dismissing beginners harms team safety and wastes hours.',
            'Jumping straight to negative evaluation before coaching misses basic mentorship.',
          ],
          interviewerFollowUp:
            'How do you keep **psychological safety** high when pointing out a naive mistake during that screen-share so the junior feels empowered rather than embarrassed?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Cross-Timezone Async Collaboration (Bengaluru <-> US/EU Distributed Teams)',
        scenarioPrompt:
          'You are in **Bengaluru (`IST`)** leading a critical schema migration co-owned with a Backend squad in **San Francisco (`PST`, 12.5–13.5 hrs apart)** and QA in **London (`GMT`)**. Right now, simple questions lose **3 full days** to one-line Slack pings (`"Hey can we sync?"`) and folks get invited to midnight/6 AM status calls! What collaboration practices keep velocity fast and sustainable?',
        options: [
          'Schedule mandatory daily 1-hour live syncs at 11:30 PM IST / 11:00 AM PST.',
          'Master **High-Context Async Communication**: replace vague `"hi/can we sync?"` pings with crisp **self-contained RFCs / PR descriptions / recorded 3-minute Loom walkthroughs** listing **Context + Explicit Options + Pre-Proposed Default (`"Unless objections by Thursday 5 PM PST, proceeding with Option B"`)**, reserving rare shared-overlap windows (`~8–9 AM PST / 8:30–9:30 PM IST`) strictly for high-bandwidth design debates!',
          'Wait passively whenever SF is asleep without writing anything down.',
          'Make decisions unilaterally without informing SF or London.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Distributed Google Cloud teams thrive on **asynchronous completeness + "Default-Yes Escalation"**! Packing full context, alternatives, and a clear proposed recommendation into one written doc lets SF review cleanly during their workday and unblock Bengaluru overnight—turning 13-hour time difference into a 24-hour relay instead of a 3-day blocker!',
          whyOptionsFail: [
            'Daily 11:30 PM IST calls cause rapid burnout across global engineering teams.',
            'Verified: High-context async RFCs + proposed defaults + targeted rare overlap windows turn global time zones into high-velocity relays.',
            'Vague waiting stalls pipelines endlessly.',
            'Unilateral changes break cross-team contracts.',
          ],
          interviewerFollowUp:
            'Why is `"No Hello"` (`never sending just "Hey, quick question" before sleeping`) even more critical across a **13-hour time zone gap**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Welcoming Criticism of Your Own Design Doc ("Strong Opinions, Weakly Held")',
        scenarioPrompt:
          'You spent 4 days writing a detailed Dataflow streaming RFC you’re proud of. During review, a newer L3 teammate leaves a comment pointing out a **valid simple BigQuery Scheduled Query + Pub/Sub Load alternative** that cuts cost 80% and ships in 2 days instead of 3 weeks! How does a true Googley senior engineer respond?',
        options: [
          'Defend your complex Dataflow RFC stubbornly for 2 hours to save face.',
          'Respond **enthusiastically and gratefully in public** (*"Awesome catch—your simpler BigQuery approach saves 80% cost and 2.5 weeks! Let’s benchmark both on 1M rows today and pivot cleanly if it holds!"*), explicitly **crediting the L3 teammate** in the updated RFC & team readout!',
          'Quietly adopt their idea without mentioning them and pretend it was always in V2.',
          'Ignore their comment because they are L3 and you are Senior.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Celebrating when someone improves (or cleanly simplifies!) your architecture sets the gold standard for **intellectual humility + psychological safety**—and loudly crediting an L3 teammate shows the entire org that *best idea wins, regardless of level*!',
          whyOptionsFail: [
            'Ego-driven defense of over-engineered architectures wastes weeks and teaches junior engineers never to speak up.',
            'Verified: Celebrate better simpler ideas openly, benchmark fairly, and credit contributors generously.',
            'Taking silent credit destroys trust immediately.',
            'Rank-pulling kills innovation and psychological safety.',
          ],
          interviewerFollowUp:
            'What signal does publicly thanking an L3 who simplified your Senior RFC send to the rest of the engineering team during future design reviews?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Proactive Cloud Cost Ownership ("Broken Windows" Frugality)',
        scenarioPrompt:
          'While inspecting GCP billing labels for your migration project, you notice **unrelated idle dev infrastructure** left running by another former pilot team: **3 massive 24/7 Cloud Composer / Dataproc / Bigtable dev clusters** burning **`$9,500/month`** with zero jobs run in 60 days! Nobody assigned a ticket to you about it. What do you do?',
        options: [
          'Ignore it—it’s not inside your Jira sprint.',
          'Take **Owner Mindset Beyond Job Scope**: verify zero active queries/owners via Cloud Monitoring & labels (`60 days idle`), **contact the last owner / Cloud FinOps lead**, offer a clean **terraform-backed teardown / snapshot-and-delete + idle auto-shutdown policy**, saving the client **$114,000/year** proactively!',
          'Run `gcloud delete` blindly on another team’s clusters immediately without asking anyone.',
          'Keep quiet until someone asks during annual budget review.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Walking past $114K/year of obvious idle waste because *"not my Jira ticket"* misses massive customer impact—yet blindly deleting another team’s infra without checking risks wiping an archived audit test! Verifying idle telemetry, confirming cleanly with owners/FinOps, snapshotting if needed, and adding automated dev TTL policies delivers huge goodwill and FinOps maturity.',
          whyOptionsFail: [
            'Ignoring $114K/year in visible client cloud waste misses an easy high-impact win.',
            'Verified: Verify idle telemetry -> confirm safely with owners/FinOps -> snapshot & delete + automate future TTL.',
            'Blindly deleting another team’s resources without checking can wipe needed test fixtures.',
            'Waiting a year wastes $114K needlessly.',
          ],
          interviewerFollowUp:
            'How can Terraform/Organization governance **prevent orphaned multi-thousand-dollar POC clusters permanently** via mandatory resource labels (`ttl_expire_date`, `owner`)?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Navigating Ambiguous Client Migration Architecture ("No One Right Answer")',
        scenarioPrompt:
          'Asked in a Google Cloud interview: *"Design a customer data platform for a global retailer; you have no exact TB volume or SLA specs yet."* Weak candidates freeze waiting for numbers OR immediately recite a rigid memorized diagram! What demonstrates **comfort with ambiguity + structured engineering**?',
        options: [
          'Wait silently or say *"It depends, impossible to answer without exact specs."* ',
          'Immediately name the **3–4 high-leverage clarifying drivers** (`data volume/growth`, `freshness SLA: batch vs <1m`, `team SQL vs Spark skills`, `PII/residency constraints`), **state explicit sensible baseline assumptions**, sketch a **clean modular MVP architecture**, and explain **how specific components adapt** if volume jumps 100x (`BigQuery -> Partition/Reservations`, `Batch -> Dataflow`)!',
          'Draw 25 unrelated GCP product icons on the whiteboard (`Spanner + Kafka + GKE + Spark + Looker + Vertex`) for a hypothetical 50 GB store.',
          'Copy-paste your last company’s exact AWS Redshift diagram ignoring GCP.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Google interviewers intentionally leave prompts underspecified to watch **how you impose clarity on ambiguity**! Asking sharp driver questions, locking explicit assumptions cleanly, building an idiomatic modular design, and showing clear scale inflection points demonstrates top Staff/Consulting engineering rigor.',
          whyOptionsFail: [
            'Refusing to engage until handed a full PRD shows poor comfort with ambiguity.',
            'Verified: Surface clarifying drivers, state assumptions cleanly, build modular baseline, and articulate scale inflection thresholds.',
            'Kitchen-sink buzzword soup signals lack of cost and operational judgment.',
            'Ignoring client context and platform reality shows rigidity.',
          ],
          interviewerFollowUp:
            'Notice those 4 clarifying drivers—why is **Team Skill Profile & Operational Capacity** just as critical an architectural constraint as **TB Volume**?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Speaking Up Respectfully When Everyone Else Agrees With a Flawed Plan ("Groupthink")',
        scenarioPrompt:
          'In a 10-person architecture review led by two vocal Staff Engineers, everyone nods quickly to approve storing **raw unmasked payment card CVVs and EU user passports** inside a shared analytics GCS bucket *"to accelerate ML experiments by 2 weeks"*. Everyone is ready to close the meeting early. What does real Googley leadership look like here?',
        options: [
          'Stay silent because two Staff Engineers already nodded and everyone wants lunch.',
          '**Speak up calmly and clearly before closing**: *"Pause for 60 seconds—storing raw CVVs/passports in a shared ML bucket violates PCI-DSS/GDPR immediately and puts us at extreme breach risk. Can we spin up a Cloud DLP redacted/tokenized pipeline in 2 days instead so ML stays fast AND compliant?"*',
          'Wait until after the meeting and complain privately to 1 friend.',
          'Approve it in the meeting and report the team externally without saying a word internally.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Silence during groupthink around PCI-DSS / privacy violations makes everyone complicit in an eventual breach! Raising the concrete risk concisely **paired immediately with a fast constructive alternative** (`2-day DLP tokenization`) stops disasters respectfully without stalling momentum.',
          whyOptionsFail: [
            'PCI-DSS literally forbids storing raw CVVs anywhere post-authorization—silence enables an illegal compliance violation.',
            'Verified: Break groupthink calmly with concrete risk clarity + fast compliant alternative (`DLP tokenization`).',
            'Complaining quietly after lunch leaves the insecure bucket approved!',
            'Refusing to raise an internal technical objection first misses normal collaborative correction.',
          ],
          interviewerFollowUp:
            'What concrete **PCI-DSS rule** specifically applies to raw CVV/CVC card security codes—even encrypted?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Driving Multi-Phase Zero-Downtime Warehouse Cutover ("Dual-Run & Parity Gate")',
        scenarioPrompt:
          'You are leading the final cutover of 25 critical regulatory & billing pipelines from **Legacy Teradata** to **Google BigQuery** for a Fortune 500 bank. Leadership asks: *"Should we just flip the switch on Sunday night (`Big Bang`) and turn off Teradata Monday morning?"* What migration leadership strategy guarantees zero surprises?',
        options: [
          'Yes—flip Sunday midnight and turn off Teradata Monday 6 AM to save 2 weeks of licensing.',
          'Execute a **Controlled Parallel Dual-Run & Automated Parity Cutover**: run **Legacy Teradata + BigQuery in parallel for 2–4 weeks** (including a **Month-End Close**!), gate each domain’s BI/downstream switch strictly on **automated 100% DVT reconciliation (`count + numeric sums + row hashes` = 0 diff for 7 straight days)**, flip consumers **wave-by-wave (canary domains first)**, and hold Teradata read-only for 30 days as clean rollback insurance!',
          'Migrate tables alphabetically A–Z without testing downstream dashboards.',
          'Let users manually eyeball PDF printouts to verify cutover.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Banking/billing migrations live or die on **Parallel Dual-Run + Automated Parity Gates**! Running parallel across at least one Month-End Close catches sneaky rounding, daylight-saving, and late-adjustment bugs before a single executive dashboard points at BigQuery—and wave-by-wave cutover isolates blast radius cleanly.',
          whyOptionsFail: [
            'Big-bang weekend cutovers with immediate source shutdown leave zero fallback when regulatory numbers differ Monday morning!',
            'Verified: Parallel dual-run across month-end + automated DVT parity gates + canary domain waves + read-only rollback window.',
            'Alphabetical migration breaks DAG dependencies between fact and dimension tables!',
            'Eyeballing PDFs across millions of bank rows misses subtle rounding/truncation bugs.',
          ],
          interviewerFollowUp:
            'During the 3-week parallel dual-run, what **subtle timing bug** can create false parity differences between Teradata and BigQuery even when SQL logic is 100% identical?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Documenting Technical Decisions Cleanly (`ADR` / Design Docs)',
        scenarioPrompt:
          'Six months after an engagement wraps, a new Lead Engineer asks: *"Why on Earth did you choose `Apache Iceberg on GCS` instead of native BigQuery tables for raw landing—did someone just miss native tables?"* Nobody remembers the subtle legal cross-cloud lock-in constraint discussed verbally in February! What engineering artifact prevents institutional amnesia?',
        options: [
          'Rely on Slack search across expired 90-day chat history.',
          'Write concise **Architecture Decision Records (`ADRs`) / Design Docs stored directly in Git (`docs/adr/0004-iceberg-landing.md`)**: recording **Context, Considered Alternatives, Concrete Trade-offs, Decision Made, and Revisit Triggers** (`when would we switch?`)!',
          'Write a 90-page Word doc stored on one consultant’s private Google Drive.',
          'Leave zero documentation (`"code is self-documenting"`).',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Code tells future engineers *what* you built, NEVER *why you rejected the simpler alternative*! Lightweight Markdown **ADRs inside the Git repo** (`1 page per major decision`) survive Slack retention limits and consultant roll-offs—stopping future teams from accidentally undoing critical architectural decisions.',
          whyOptionsFail: [
            'Slack history is unsearchable noise (and often auto-purges after 90 days!).',
            'Verified: Version-controlled 1-page ADRs in Git preserve *why* + trade-offs + revisit triggers permanently.',
            'Private Word docs rot unseen outside the codebase.',
            'Code never explains regulatory/contractual constraints behind architectural trade-offs.',
          ],
          interviewerFollowUp:
            'Why is including **"Revisit Triggers"** (e.g., *"Re-evaluate native BQ tables if cross-cloud AWS requirement drops or BQ Iceberg write limitations block SLA"*) the secret superpower of a great ADR?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Receiving Tough Critical Feedback Gracefully (Growth Mindset)',
        scenarioPrompt:
          'During your mid-project feedback check-in, your Lead tells you honestly: *"Your SQL & Spark solutions are awesome, yet your technical explanations in client workshops jump too deep into executor/shuffle internals and leave non-technical Directors confused."* How do you react?',
        options: [
          'Argue defensively that Directors should learn how Spark shuffles work.',
          'Listen openly without defensiveness, **thank them for the blind-spot insight**, ask for **1 concrete recent example**, and adapt immediately—opening future client decks with a **1-slide Business Impact & Outcome TL;DR** ("What changes for Finance/Ops") before putting deep shuffle metrics cleanly into the Appendix!',
          'Stop speaking completely in all client workshops forever.',
          'Blame the client Directors for not having computer science degrees.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Great engineers tailor communication altitude to the audience! Accepting candid feedback gratefully, checking concrete examples, and adding an **Executive Business TL;DR -> Technical Deep Dive Appendix** transforms you from strong IC into an executive-ready Cloud Consultant.',
          whyOptionsFail: [
            'Expecting non-technical VPs to learn Spark internals loses client influence.',
            'Verified: Receive candid feedback openly, extract concrete examples, and structure comms Executive-First -> Technical Appendix.',
            'Going completely silent wastes your technical leadership.',
            'Blaming executives for lacking CS backgrounds misses the point of consulting communication.',
          ],
          interviewerFollowUp:
            'What simple **"Pyramid Principle / BLUF (Bottom Line Up Front)"** structure instantly improves executive technical readouts?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Handling Conflicting Data vs Intuition in Product/Executive Meetings',
        scenarioPrompt:
          'A charismatic VP insists in a launch review: *"Everyone loves our new checkout flow—revenue definitely jumped 15% this week, your BigQuery funnel report showing -8% must have a bug!"* You double-checked your pipeline and data already. How do you uphold data truth without making the VP lose face publicly?',
        options: [
          'Say *"No, you’re completely wrong, look at the chart"* dismissively in front of 20 people.',
          'Validate the intuition respectfully (*"Great sanity check—let’s verify both code & business drivers together!"*), **live-check the raw source truth cleanly** (`confirming checkout event counts match payment-gateway Stripe cash receipts 1:1`), and walk gently through **segment breakdown** showing *why* overall drop occurred (e.g., `+12%` on desktop yet `-26%` mobile Safari bug lowering total `-8%`), turning disbelief into immediate actionable insight!',
          'Silently tweak the SQL filter to hide mobile Safari so the VP sees +12%.',
          'Agree publicly with the VP even though your numbers prove -8%.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Executives distrust surprising metrics because pipelines *do* break sometimes! Proving reconciliation against an **independent ground truth (Stripe cash)** AND slicing immediately into **Desktop (+12%) vs Mobile Safari (-26% broken button!)** transforms awkward confrontation into a massive product-saving discovery!',
          whyOptionsFail: [
            'Publicly embarrassing a VP creates defensiveness so nobody investigates the real mobile outage.',
            'Verified: Respect sanity check -> prove independent Stripe reconciliation -> segment breakdown exposes the true root insight.',
            'Cooking metrics to flatter executives causes catastrophic silent revenue loss.',
            'Agreeing with false +15% impressions lets a -26% mobile Safari checkout bug bleed revenue for weeks.',
          ],
          interviewerFollowUp:
            'Notice how **corroborating against an independent source of truth (`Stripe cash settlement`)** ended the `"is your pipeline broken?"` debate instantly—why should every analytics team keep at least 1 independent external reconciliation anchor?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Elevating Engineering Rigor Across a Messy Ad-Hoc Client Team ("Golden Paths")',
        scenarioPrompt:
          'Onboarding onto a client’s Data Science & Analytics team, you see **zero version control** (`SQL scripts edited straight inside BigQuery Console tabs`), zero CI tests, and regular accidental overwrites. If you drop a 40-step rigid enterprise Git/Terraform bureaucracy on them Day 1, they will revolt and bypass it! How do you drive lasting engineering maturity organically?',
        options: [
          'Lock the BigQuery Console completely overnight without warning.',
          'Build an **ergonomic, low-friction "Golden Path"**: start with a lightweight **Git + SQLFluff + PR Preview / dbt Slim CI template** that actually saves them *time* (one-click dev sandbox, auto-docs, catching embarrassing typo bugs before Prod!), co-migrate 2 painful manual queries together, and celebrate their first smooth automated deploy!',
          'Complain that they are hopeless and adopt their no-Git habits yourself.',
          'Write a 60-page mandatory compliance policy with zero tooling.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Culture shifts when **the right path is also the easiest path**! Making Git + CI faster and less painful than hunting through 200 lost BigQuery Console browser tabs wins joyful adoption instead of passive workarounds.',
          whyOptionsFail: [
            'Locking analysts out without easy replacement tooling triggers shadow spreadsheets and fury.',
            'Verified: Make the safe Git/CI Golden Path faster and more pleasant than ad-hoc Console editing, starting with small wins.',
            'Adopting broken habits reproduces ongoing Prod incidents.',
            '60-page policies without developer tooling get ignored completely.',
          ],
          interviewerFollowUp:
            'What **1 single BigQuery / Dataform / dbt feature** convinces Console-only analysts fastest that Git workflows beat browser tabs?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Admitting & Course-Correcting When Your Own Architecture Benchmark Fails',
        scenarioPrompt:
          'You championed switching a client’s batch pipeline from **BigQuery SQL ELT** to **Apache Beam on Dataflow** predicting 3x speedup and lower cost. After building a 3-day prototype and benchmarking on 1 TB of real data, Dataflow actually runs **2x slower and costs 2.4x more** than well-partitioned BigQuery SQL for this pure relational transform! What do you tell the team & client?',
        options: [
          'Cherry-pick one tiny micro-benchmark so Dataflow looks faster and commit the team to the 2.4x costlier stack.',
          'Present the **honest empirical benchmark transparently** (`BigQuery SQL wins 2x speed & 2.4x lower cost on relational set transforms!`), recommend **pivoting back cleanly to BigQuery SQL/Dataform** (saving Dataflow strictly for unstructured/streaming/ML inference steps), and celebrate that a **3-day prototype saved months of expensive mistake**!',
          'Spend 6 weeks micro-tuning Java GC flags stubbornly just to beat BigQuery by 5%.',
          'Hide the prototype report in a private folder.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'The ENTIRE point of a 3-day spike/prototype is to **disprove weak hypotheses cheaply before committing 6 months**! Publishing honest negative benchmark results and pivoting immediately shows genuine scientific integrity and protects the client’s budget.',
          whyOptionsFail: [
            'Cherry-picking benchmarks saddles the client with an unnecessarily expensive, complex Dataflow maintenance burden.',
            'Verified: Share honest spike benchmarks openly and pivot to the simpler, faster, cheaper BigQuery SQL solution.',
            'Spending 6 weeks tuning GC just to tie native SQL ignores massive complexity TCO.',
            'Hiding negative findings wastes the learning value of the spike.',
          ],
          interviewerFollowUp:
            'In general GCP architecture selection, WHY does **BigQuery SQL** routinely beat **Spark/Dataflow** on pure structured relational joins/aggregations—and when does **Dataflow/Spark** flip back to winning?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Leading Through High-Stakes Production Data Corruption Recovery',
        scenarioPrompt:
          'An external vendor partner accidentally sent **corrupted duplicate transaction batches for 4 straight days** (`May 1–4`), which flowed silently into your **30 downstream Gold marts, ML Feature Store, and Reverse-ETL CRM syncs** before alerting caught the strange spike! Lay out the cleanest end-to-end **Incident Recovery & Restitution Playbook**.',
        options: [
          'Patch today’s rows only and leave May 1–4 poisoned across marts, ML, and CRM forever.',
          '1) **Contain upstream first**: pause vendor feed & quarantine bad raw files; 2) **Remediate from immutable Silver/Bronze truth**: deduplicate/purge corrupted batch IDs cleanly and **idempotently backfill May 1–4 partitions** (`insert_overwrite` / `WRITE_TRUNCATE`); 3) **Cascade downstream**: re-sync ML Feature Store Offline/Online snapshots + emit clean corrective Reverse-ETL updates; 4) **Notify downstream owners** with exact affected dates & add an **automated vendor-batch checksum/volume spike gate** pre-ingestion!',
          'Drop the entire 5-year warehouse and rebuild from empty.',
          'Wait 30 days hoping nobody queries May 1–4.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Downstream cascades (`Mart -> Feature Store -> CRM`) mean fixing *only* raw leaves corrupted ML weights and customer emails live! Systematic **Contain -> Idempotent Partition Replay -> Downstream Sync -> Pre-Ingestion Gate** cleans every consumer tier deterministically.',
          whyOptionsFail: [
            'Leaving 4 days of poisoned financial/ML data corrupts monthly close and model retraining.',
            'Verified: Contain -> Bronze/Silver deduplicate -> idempotent partition replay -> cascade ML/CRM syncs -> add pre-ingestion spike gate.',
            'Wiping 5 years destroys history needlessly when only May 1–4 partitions were affected.',
            'May 1–4 metrics anchor month-over-month comparisons for years.',
          ],
          interviewerFollowUp:
            'Why is maintaining **immutable `batch_id` / `source_file_uri` provenance columns** in every Bronze & Silver table an absolute lifesaver during a 4-day vendor corruption cleanup?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Onboarding & Creating Belonging for New Engineers on Complex Data Platforms',
        scenarioPrompt:
          'Two new engineers join your 8-person Data Platform team. Previous hires complained it took **6 weeks** just to run their first local test because docs were scattered across 12 stale Confluence pages and tribal Slack knowledge. What high-leverage onboarding upgrade fixes this for every future hire?',
        options: [
          'Tell new hires *"Figure it out by reading the codebase, that’s how I learned."* ',
          'Build a **Zero-to-First-PR "Day-1 Starter Kit"**: 1 curated README with **one-command dev setup (`devcontainer` / `Makefile` + sandbox permissions)**, an architecture **1-pager map (`Bronze -> Silver -> Gold`)**, and **2–3 curated `"good first issue"` starter tickets**—then ask the *new hires themselves* to update any friction they hit during Week 1!',
          'Assign them a massive multi-month Kafka architecture migration on Day 2.',
          'Make them shadow meetings passively for 4 weeks without commit access.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Fresh hires spot onboarding friction with crystal clarity—and shipping a small real PR in **Week 1** builds immediate confidence and belonging! Pairing one-command local setup + starter tickets + *"new hires fix docs as they onboard"* permanently drops ramp time from 6 weeks to days.',
          whyOptionsFail: [
            '"Sink or swim" hazing wastes months of engineering productivity and lowers retention.',
            'Verified: One-command setup + architecture 1-pager + Week-1 starter PR + live doc feedback transforms onboarding.',
            'Dumping massive ambiguous legacy migrations on Day 2 triggers paralysis and impostor syndrome.',
            '4 weeks with zero hands-on commits disconnects engineers completely.',
          ],
          interviewerFollowUp:
            'Why is asking **the newest hire** to edit the `README.md` during Week 1 way more effective than asking a 4-year veteran engineer to audit it?',
        },
      },
      {
        difficulty: 'Easy',
        conceptTag: 'Checking Accessibility & Inclusivity in Engineering Team Rituals',
        scenarioPrompt:
          'During fast-paced architecture brainstorms on your hybrid team, two vocal senior engineers talk continuously over quieter teammates (especially remote engineers on Google Meet), so great alternative ideas never surface until awkward post-meeting Slack DMs! As meeting facilitator, what lightweight structural tweak unlocks everyone’s best ideas?',
        options: [
          'Let whoever talks loudest win every design decision.',
          'Start design reviews with **5 minutes of silent shared-doc reading/commenting** (`Google Doc comment margins`), explicitly **invite remote / quieter voices first** (*"Before we wrap, Priya/Ken on Meet—any risks you spotted in Option B?"*), and accept **written async RFC feedback for 24 hours** after the call!',
          'Ban remote teammates from attending architecture calls.',
          'Cancel all design reviews completely.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Silent reading + structured turn-taking + 24-hour async comment windows dramatically improve decision quality by letting **reflective thinkers and remote folks** contribute on equal footing with fast extroverted speakers!',
          whyOptionsFail: [
            'Loudest-voice wins miss critical edge cases spotted by quieter domain experts.',
            'Verified: Silent doc reading + inviting remote voices intentionally + 24h async feedback unlocks collective team intelligence.',
            'Excluding remote engineers breaks distributed team cohesion and misses huge insight.',
            'Zero design reviews lets preventable flaws hit production.',
          ],
          interviewerFollowUp:
            'Why does **silent 5-minute doc reading at the start of a design meeting** ALSO cut meeting length in half?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Knowing When to Build a Prototype/POC vs Buying Into Premature Optimization',
        scenarioPrompt:
          'A team has spent **3 weeks debating theoretically in Jira** whether `Pub/Sub -> Cloud Run` vs `Pub/Sub -> Dataflow` hits lower p99 latency and lower cost for enriching 2,000 geospatial events/sec (`2K QPS`), with zero empirical data! How do you break "analysis paralysis" cleanly?',
        options: [
          'Schedule 4 more weeks of theoretical architecture committee debates.',
          'Time-box a **2-day Empirical Spike / Load Test**: generate realistic `2,000 events/sec` synthetic payloads in `staging`, deploy minimal thin prototypes of both paths for 2 hours, measure **actual p50/p99 latency, cold starts, autoscaling behavior, and GCP daily billing cost**, and decide with **hard numbers on Friday**!',
          'Flip a coin.',
          'Build both permanently in production side-by-side forever.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Engineers waste countless weeks arguing hypothetical benchmarks on whiteboards when a **2-day timed spike against real synthetic load** settles latency, scaling lag, and Cloud billing to the penny! Data ends opinion deadlocks cleanly.',
          whyOptionsFail: [
            'More theoretical meetings without benchmarks burn weeks without converging.',
            'Verified: Time-boxed 2-day load-test spikes break analysis paralysis with hard empirical cost/latency truth.',
            'Coin flips ignore real engineering constraints.',
            'Maintaining two redundant production pipelines permanently doubles ops cost.',
          ],
          interviewerFollowUp:
            'After your 2-day spike wraps, why must you **tag spike branches clearly as throwaway prototypes** (or delete temp infra) so rushed spike shortcuts don’t accidentally morph into production?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Giving Credit Generously & Maintaining Team Ownership Under Praise',
        scenarioPrompt:
          'After a grueling 8-week BigQuery + Vertex AI pipeline launch succeeds cleanly, the Client SVP praises **you personally** in a wide email thread (`"Amazing solo hero work by Alex!"`)—even though **two teammates built the entire CI/CD Terraform backbone and Dataflow streaming parser**! How do you respond?',
        options: [
          'Reply `"Thanks so much, really worked hard on this!"` and omit your teammates.',
          'Reply warmly on the **exact same visible thread** thanking the SVP AND **loudly spotlighting your teammates’ specific contributions by name** (`"Huge credit belongs to @Maya for zero-downtime Terraform/CI and @Rohan for Dataflow watermark resilience—truly a team win!"`)!',
          'Say nothing in public and send a private `"sorry he forgot you"` DM later.',
          'Downplay the whole project (`"Actually it’s pretty buggy still"`).',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Passing credit visibly upward in front of senior leadership—paired with naming *specific* teammate contributions—is one of the clearest markers of true Staff/Principal/Googley leadership and builds fierce team loyalty.',
          whyOptionsFail: [
            'Accepting solo praise for teammates’ critical backbone work erodes trust instantly.',
            'Verified: Redirect visible praise publicly with specific named attribution for teammates’ impact.',
            'Private apology DMs don’t give teammates the executive visibility they earned.',
            'Self-deprecatingly claiming a clean launch is `"buggy"` undermines everyone’s work needlessly.',
          ],
          interviewerFollowUp:
            'Conversely, when something **goes wrong** in a project you led, where does accountability sit—even if a teammate’s component triggered it?',
        },
      },
      {
        difficulty: 'Medium',
        conceptTag: 'Managing Technical Career Growth & Knowing When to Delegate vs Dive In',
        scenarioPrompt:
          'You moved into a Tech Lead role for a 6-person Data Engineering squad. Yet you find yourself **staying up until 11 PM writing all the tricky BigQuery/Beam PRs yourself** while teammates only get minor bugfixes, causing you to miss design reviews and burn out! What mindset shift unlocks real Tech Lead scale?',
        options: [
          'Work until 1 AM instead so you still write every tricky PR.',
          '**Shift from Individual Output to Team Multiplier**: delegate high-growth tricky PRs deliberately to teammates (`pairing on the initial design skeleton, letting them own implementation & PR!`), invest your freed hours into **unblocking cross-team dependencies, reviewing architecture early, and raising shared CI/observability leverage**!',
          'Stop writing or reading any code completely and only forward emails.',
          'Ask HR to shrink the team back to 1 person.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'A Tech Lead hoarding every interesting hard problem **starves teammates of growth** while creating a single bottleneck around themselves! Pairing upfront on design skeletons and handing tricky implementation ownership to peers multiplies total squad capacity 5x.',
          whyOptionsFail: [
            'Working until 1 AM deepens burnout and keeps teammates stuck on trivial tasks.',
            'Verified: Delegate tricky growth projects with upfront design pairing; focus Tech Lead leverage on unblocking, architecture, and platform multipliers.',
            'Becoming a pure email forwarder loses technical grounding (`stay hands-on with reviews/spikes`, just don’t hoard critical paths!).',
            'Shrinking the team reduces org capability.',
          ],
          interviewerFollowUp:
            'What is the subtle danger of delegating a tricky PR **without** a quick 15-minute upfront design alignment (`"go build X, see you in 5 days"`)?',
        },
      },
      {
        difficulty: 'Hard',
        conceptTag: 'Evaluating Open-Source / Third-Party Tools Responsibly for Enterprise Data',
        scenarioPrompt:
          'A teammate wants to adopt a shiny **2-month-old GitHub open-source ETL library (`45 GitHub stars, 1 sole maintainer, GPL-3.0 license, last commit 6 weeks ago`)** right into the core of a Tier-1 enterprise bank’s GCP billing pipeline! What 4 senior due-diligence criteria catch this before adoption?',
        options: [
          'Install it immediately—newer GitHub repos are always better.',
          'Evaluate **Production Readiness & Supply-Chain Risk**: 1) **License Compatibility** (`GPL-3.0` vs Apache-2.0/MIT corporate legal policy); 2) **Bus Factor & Maintenance Health** (1 maintainer, activity, security CVE response); 3) **Operational Maturity** (tests, observability, GCP support); 4) **Exit / Abstraction Cost** (can we swap it out if abandoned, or does native Cloud/Beam/SQL cover 95% with zero risk?)!',
          'Check only whether the README logo looks sleek.',
          'Fork it privately and ignore security patches forever.',
        ],
        correctIndex: 1,
        debrief: {
          whyCorrectWorks:
            'Pulling unvetted copyleft (`GPL`) or single-maintainer hobby libraries into core Tier-1 banking pipelines introduces severe legal, CVE, and abandonment risks! Checking **License -> Bus Factor/Maintenance -> Security/Observability -> Native Alternative TCO** saves enterprises from painful rewrites 12 months later.',
          whyOptionsFail: [
            'Blindly adopting unvetted single-author OSS in Tier-1 billing causes massive maintenance and legal risk.',
            'Verified: Vet OSS strictly on License, Bus Factor/Health, Operational Maturity, and Native Managed Alternatives.',
            'Sleek logos don’t patch CVEs or pass legal license audits.',
            'Private forks accumulate unpatched vulnerabilities unless actively maintained.',
          ],
          interviewerFollowUp:
            'Why do enterprise legal teams specifically flag **`GPL / AGPL`** dependencies differently than **`Apache-2.0 / MIT`** in cloud consulting deliverables?',
        },
      },
    ],
  }),
];
