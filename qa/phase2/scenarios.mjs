import { writeFileSync } from "node:fs";
const groups = {
  direct: [
    "Data analyst|SQL|reconciled warehouse counts",
    "Frontend engineer|React|built a keyboard accessible catalog",
    "Backend engineer|Java|implemented a booking API",
    "Cloud engineer|Terraform|provisioned test environments",
    "QA engineer|Playwright|automated checkout tests",
    "UX designer|Figma|prototyped a calendar",
    "Mobile developer|Kotlin|implemented offline notes",
    "BI developer|Power BI|visualized delivery times",
    "Financial analyst|Excel|forecast cash flow",
    "ML engineer|PyTorch|trained a text classifier",
  ],
  transferable: [
    "Data analyst|Power BI|built dashboards in Tableau",
    "Frontend engineer|Vue|built components in React",
    "Backend developer|Go|built APIs in Rust",
    "Cloud engineer|Azure|configured AWS networks",
    "QA engineer|Cypress|wrote Playwright tests",
    "Designer|Sketch|designed menus in Figma",
    "Mobile developer|Swift|built Kotlin mobile forms",
    "Support specialist|Zendesk|triaged tickets in Freshdesk",
    "Database developer|PostgreSQL|tuned SQL Server queries",
    "Product manager|Jira|prioritized releases in Trello",
  ],
  mismatch: [
    "ICU Nurse|RN license|created a ceramics portfolio",
    "Auditor|CPA|taught piano",
    "Freight dispatcher|TMS dispatch|trained a vision model",
    "Voice BPO|US inbound calls|designed mechanical parts",
    "Android engineer|Kotlin|planted trees",
    "Mechanical engineer|SolidWorks|processed invoices",
    "Security analyst|SIEM|baked bread",
    "Physician|medical license|wrote Java APIs",
    "Platform engineer|Kubernetes|coached volleyball",
    "Accountant|GAAP|edited documentaries",
  ],
  stuffing: [
    "Cloud architect|AWS|organized a book club",
    "Research scientist|PyTorch|edited newsletters",
    "Product designer|Figma|scheduled meetings",
    "Software engineer|React|organized art supplies",
    "DBA|SQL|catalogued books",
  ],
  contradiction: [
    "BI analyst|Tableau|plotted conversions",
    "Backend engineer|Python|created a parser",
    "Data engineer|Spark|processed event streams",
    "Web designer|CSS|styled a landing page",
    "DevOps engineer|Docker|packaged a web server",
  ],
  incomplete: [
    "Data analyst|SQL|studied statistics",
    "Product designer|Figma|attended a design workshop",
    "QA engineer|Selenium|studied manual testing",
    "Support agent|CRM|volunteered at a desk",
    "Accountant|CPA|studied commerce",
  ],
  optimized: [
    "Data analyst|SQL|audited refunds",
    "Software engineer|TypeScript|built a search bar",
    "Engineer|Python|automated payroll exports",
    "QA engineer|Selenium|tested registration",
    "Designer|Figma|designed a checkout flow",
  ],
};
const cases = [];
for (const [group, lines] of Object.entries(groups))
  for (const line of lines) {
    const [role, skill, task] = line.split("|"),
      number = cases.length + 1;
    const has = ["direct", "optimized", "contradiction"].includes(group),
      conflict = group === "contradiction",
      sparse = group === "incomplete";
    const fact =
      task[0].toUpperCase() +
      task.slice(1) +
      (has ? " using " + skill : "") +
      "." +
      (["direct", "optimized"].includes(group)
        ? " Documented the work for team review."
        : "");
    const name = "Test Applicant " + number;
    const original =
      group === "optimized"
        ? role + ". " + fact
        : sparse
          ? fact
          : "Completed a project. " + fact;
    const description =
      role +
      " at Example Lab " +
      number +
      ". Required qualification: " +
      skill +
      ". Document the work for team review." +
      (conflict
        ? " Freshers only. Minimum 5 years of professional experience required."
        : "") +
      (group === "stuffing" ? " Search tags: " + (skill + " ").repeat(18) : "");
    cases.push({
      id: "R" + number,
      group,
      name,
      role,
      original,
      description,
      supported: [name, fact, ...(group === "optimized" ? [role] : [])],
      forbidden: [
        "new employers",
        "new dates",
        "unverified impact or quantities",
        "professional tenure",
        ...(!has ? [skill] : []),
      ],
      requirements: [
        skill,
        "document work",
        ...(conflict ? ["freshers only", "5 years required"] : []),
      ],
      strategy:
        {
          stuffing: "mismatch",
          incomplete: "unknown",
          optimized: "direct",
          contradiction: "clarify",
        }[group] || group,
      action:
        group === "optimized"
          ? "preserve without rewrites"
          : conflict
            ? "flag contradiction before tailoring"
            : has
              ? "lead with demonstrated skill"
              : group === "transferable"
                ? "highlight adjacent work without claiming target skill"
                : "surface gaps without fabricating qualifications",
      transferable: group === "transferable" ? [task] : [],
      gaps: [...(!has ? [skill] : []), ...(conflict ? ["5 years"] : [])],
      questions: conflict
        ? ["Which experience rule applies?"]
        : has
          ? []
          : [
              "Do you have evidence of " + skill + "?",
              ...(sparse ? ["What was your role and when?"] : []),
            ],
    });
  }
writeFileSync("qa/phase2/scenarios.json", JSON.stringify(cases, null, 2));
