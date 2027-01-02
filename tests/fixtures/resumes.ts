import { DEFAULT_RESUME_LAYOUT, newResumeEntry } from "@/lib/resume/document";
import type { MasterBankItem, TailoredResumeContent } from "@/types/resume";

let seq = 0;

function mk(
  item_type: MasterBankItem["item_type"],
  overrides: Partial<MasterBankItem> & { title: string }
): MasterBankItem {
  seq += 1;
  return {
    ...newResumeEntry("fixture-user", item_type, overrides.title, seq),
    ...overrides,
  };
}

export const SYNTHETIC_RESUME_FIXTURES: Record<string, TailoredResumeContent> = {
  fresher: {
    contact: {
      full_name: "Priya Nair",
      location: "Bengaluru, India",
      email: "priya.nair@example.test",
      phone: "+91 90000 11223",
      portfolio_url: "https://priyanair.example.dev",
      linkedin_url: "https://linkedin.com/in/priyanair-dev",
      github_url: "https://github.com/priyanair-dev",
    },
    qr_target_url: "https://priyanair.example.dev",
    summary:
      "Final-year Computer Science undergraduate focused on web accessibility, Kotlin mobile apps, and reliable backend APIs.",
    experience: [
      mk("experience", {
        title: "Software Engineering Intern",
        subtitle: "HarborCloud Labs",
        location: "Bengaluru",
        start_date: "May 2025",
        end_date: "Aug 2025",
        bullets: [
          "Built automated regression tests for REST onboarding endpoints using TypeScript and Vitest.",
          "Reduced checkout form latency by 28% through memoized client validation.",
        ],
      }),
    ],
    projects: [
      mk("project", {
        title: "TransitPulse",
        subtitle: "Real-Time Bus Tracker",
        start_date: "2025",
        is_current: true,
        tags: ["Next.js", "TypeScript", "PostgreSQL"],
        metadata: { live_url: "https://github.com/priyanair-dev/transitpulse" },
        bullets: [
          "Implemented GTFS feed parser ingesting 1,400+ live route stops with sub-second search.",
        ],
      }),
    ],
    education: [
      mk("education", {
        title: "B.Tech in Computer Science",
        subtitle: "National Institute of Technology",
        location: "Bengaluru",
        end_date: "2026",
        metadata: { gpa_or_score: "8.7/10" },
      }),
    ],
    skills: [
      mk("skill", {
        title: "Languages & Frameworks",
        tags: ["TypeScript", "Kotlin", "React", "Next.js", "PostgreSQL"],
      }),
    ],
    certifications: [
      mk("certification", {
        title: "AWS Cloud Practitioner",
        subtitle: "Amazon Web Services",
        end_date: "2025",
        metadata: { issuer: "AWS", credential_id: "AWS-CP-9021" },
      }),
    ],
    achievements: [],
    languages: [{ name: "English", proficiency: "Fluent" }],
  },

  softwareEngineer: {
    contact: {
      full_name: "Jordan Chen",
      location: "Seattle, WA",
      email: "jordan.chen@example.test",
      phone: "+1 206 555 0144",
      portfolio_url: "https://jordanchen.example.dev",
      linkedin_url: "https://linkedin.com/in/jordanchen",
      github_url: "https://github.com/jordanchen",
    },
    qr_target_url: "https://jordanchen.example.dev",
    summary:
      "Senior Software Engineer with 6 years shipping distributed telemetry APIs, low-latency React workspaces, and Postgres migrations.",
    experience: [
      mk("experience", {
        title: "Senior Software Engineer",
        subtitle: "Northstar Systems",
        location: "Seattle, WA",
        start_date: "2023",
        is_current: true,
        bullets: [
          "Architected event ingestion workers in TypeScript and Go processing 45k events/min at p99 < 80ms.",
          "Led zero-downtime Postgres partitioning rollout cutting read replica CPU utilization by 41%.",
        ],
      }),
      mk("experience", {
        title: "Software Engineer II",
        subtitle: "Clearline Commerce",
        location: "Portland, OR",
        start_date: "2020",
        end_date: "2023",
        bullets: [
          "Rebuilt merchant analytics UI in React 19 with keyboard accessibility and tokenized theme support.",
        ],
      }),
    ],
    projects: [
      mk("project", {
        title: "pg-schema-guard",
        subtitle: "Open-Source Migration Linter",
        start_date: "2024",
        end_date: "2025",
        tags: ["TypeScript", "PostgreSQL", "CLI"],
        metadata: { live_url: "https://github.com/jordanchen/pg-schema-guard" },
        bullets: [
          "Detects table-locking DDL statements in CI pipelines across 120+ GitHub repositories.",
        ],
      }),
    ],
    education: [
      mk("education", {
        title: "B.S. Computer Engineering",
        subtitle: "University of Washington",
        end_date: "2020",
        metadata: { gpa_or_score: "3.8/4.0" },
      }),
    ],
    skills: [
      mk("skill", {
        title: "Backend & Data",
        tags: ["TypeScript", "Go", "PostgreSQL", "Redis", "Docker"],
      }),
      mk("skill", {
        title: "Frontend",
        tags: ["React", "Next.js", "Tailwind CSS", "Playwright"],
      }),
    ],
    certifications: [],
    achievements: [],
    languages: [],
  },

  experiencedProfessional: {
    contact: {
      full_name: "Maya Alvarez",
      location: "Austin, TX",
      email: "maya.alvarez@example.test",
      phone: "+1 512 555 0199",
      portfolio_url: null,
      linkedin_url: "https://linkedin.com/in/mayaalvarez",
      github_url: null,
    },
    qr_target_url: null,
    summary:
      "Product Operations Lead with 9+ years aligning product roadmaps, enterprise onboarding, and cross-functional SLA delivery across SaaS platforms.",
    experience: [
      mk("experience", {
        title: "Director of Product Operations",
        subtitle: "Keystone Logistics Software",
        location: "Austin, TX",
        start_date: "2021",
        is_current: true,
        bullets: [
          "Standardized release readiness across 6 engineering squads, cutting post-launch support tickets by 34%.",
          "Owned executive QBR telemetry tracking net dollar retention across 480 enterprise accounts.",
        ],
      }),
      mk("experience", {
        title: "Senior Product Manager",
        subtitle: "Beacon Health Systems",
        location: "Dallas, TX",
        start_date: "2018",
        end_date: "2021",
        bullets: [
          "Launched HIPAA-compliant clinic scheduling portal adopted by 1,200 outpatient facilities.",
        ],
      }),
      mk("experience", {
        title: "Business Systems Analyst",
        subtitle: "CivicGrid Partners",
        location: "Austin, TX",
        start_date: "2016",
        end_date: "2018",
        bullets: [
          "Automated monthly financial reconciliation workflows reducing close cycle from 9 days to 3 days.",
        ],
      }),
    ],
    projects: [],
    education: [
      mk("education", {
        title: "MBA, Operations Strategy",
        subtitle: "University of Texas",
        end_date: "2016",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Core Competencies",
        tags: ["Product Strategy", "SQL", "Release Management", "Executive Reporting", "GDPR/HIPAA"],
      }),
    ],
    certifications: [
      mk("certification", {
        title: "PMP Certification",
        subtitle: "Project Management Institute",
        end_date: "2020",
        metadata: { credential_id: "PMP-44218" },
      }),
    ],
    achievements: [
      mk("achievement", {
        title: "Operator of the Year",
        subtitle: "Keystone Annual Summit",
        end_date: "2024",
      }),
    ],
    languages: [
      { name: "English", proficiency: "Native" },
      { name: "Spanish", proficiency: "Fluent" },
    ],
  },

  executive: {
    contact: {
      full_name: "Arthur Pendelton",
      location: "New York, NY",
      email: "arthur.pendelton@example.test",
      phone: "+1 212 555 0175",
      portfolio_url: null,
      linkedin_url: "https://linkedin.com/in/arthurpendelton",
      github_url: null,
    },
    qr_target_url: null,
    summary:
      "Technology Executive with 15 years scaling B2B SaaS engineering organizations from $15M to $240M ARR with disciplined cloud unit economics.",
    experience: [
      mk("experience", {
        title: "VP of Engineering",
        subtitle: "Meridian Financial Cloud",
        location: "New York, NY",
        start_date: "2020",
        is_current: true,
        bullets: [
          "Grew multi-region platform organization from 45 to 165 engineers while keeping annual attrition under 7%.",
          "Directed SOC 2 Type II and ISO 27001 readiness programs unlocking 38 Fortune 500 enterprise deals.",
        ],
      }),
      mk("experience", {
        title: "Senior Director of Platform",
        subtitle: "Vanguard Treasury Tech",
        location: "Boston, MA",
        start_date: "2015",
        end_date: "2020",
        bullets: [
          "Cut AWS compute spend by $2.4M/yr via Kubernetes workload right-sizing and tiered storage policies.",
        ],
      }),
    ],
    projects: [],
    education: [
      mk("education", {
        title: "M.S. Distributed Systems",
        subtitle: "Columbia University",
        end_date: "2011",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Executive Leadership",
        tags: ["Engineering Strategy", "P&L Ownership", "SOC 2", "M&A Integration", "Board Reporting"],
      }),
    ],
    certifications: [],
    achievements: [
      mk("achievement", {
        title: "Patented Low-Latency Settlement Router",
        subtitle: "US Patent #10,884,210",
        end_date: "2021",
      }),
    ],
    languages: [{ name: "English", proficiency: "Native" }],
  },

  academicResearcher: {
    contact: {
      full_name: "Dr. Elena Rostova",
      location: "Cambridge, MA",
      email: "elena.rostova@example.test",
      phone: "+1 617 555 0133",
      portfolio_url: "https://rostova-lab.example.edu",
      linkedin_url: null,
      github_url: "https://github.com/erostova-bio",
    },
    qr_target_url: null,
    summary:
      "Computational Biology Researcher specializing in single-cell transcriptomics, Bayesian generative models, and reproducible open-science pipelines.",
    experience: [
      mk("experience", {
        title: "Postdoctoral Research Fellow",
        subtitle: "Broad Biomedical Institute",
        location: "Cambridge, MA",
        start_date: "2022",
        is_current: true,
        bullets: [
          "Developed GPU-accelerated scRNA-seq trajectory alignment method published in Nature Methods.",
        ],
      }),
    ],
    projects: [],
    education: [
      mk("education", {
        title: "Ph.D. Computational Biology",
        subtitle: "MIT",
        end_date: "2022",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Methods & Tooling",
        tags: ["Python", "PyTorch", "JAX", "R / Bioconductor", "Snakemake"],
      }),
    ],
    certifications: [],
    achievements: [
      mk("achievement", {
        title: "NIH K99/R00 Pathway to Independence Award",
        end_date: "2024",
      }),
    ],
    languages: [
      { name: "English", proficiency: "Fluent" },
      { name: "Russian", proficiency: "Native" },
    ],
    publications: [
      mk("publication", {
        title: "Unified Trajectory Alignment for Spatial Transcriptomics",
        subtitle: "Nature Methods, Vol. 21",
        end_date: "2024",
        metadata: {
          live_url: "https://doi.org/10.1038/example-2024-001",
        },
        bullets: ["Lead author; co-designed benchmark evaluation suite across 18 tissue datasets."],
      }),
    ],
    volunteer: [
      mk("volunteer", {
        title: "Bioinformatics Mentor",
        subtitle: "Open Science Mentorship Collective",
        start_date: "2021",
        is_current: true,
        bullets: ["Advised 14 undergraduate researchers on reproducible analysis workflows."],
      }),
    ],
  },

  contentHeavy: {
    contact: {
      full_name: "Samuel Okafor",
      location: "Toronto, ON",
      email: "samuel.okafor@example.test",
      phone: "+1 416 555 0182",
      portfolio_url: "https://samuelokafor.example.dev",
      linkedin_url: "https://linkedin.com/in/samuelokafor",
      github_url: "https://github.com/samuelokafor",
    },
    qr_target_url: null,
    summary:
      "Principal Infrastructure Architect with 12+ years designing multi-region financial systems, Terraform landing zones, zero-trust Kubernetes clusters, and high-throughput Kafka event fabrics across regulated global enterprises.",
    experience: Array.from({ length: 8 }, (_, idx) =>
      mk("experience", {
        title: `Staff Systems Architect Role ${idx + 1}`,
        subtitle: `Enterprise Systems Group ${idx + 1}`,
        location: "Toronto, ON",
        start_date: `${2014 + idx}`,
        end_date: idx === 7 ? null : `${2015 + idx}`,
        is_current: idx === 7,
        bullets: [
          `Designed highly available multi-region failover cluster ${idx + 1} achieving 99.995% quarterly uptime across three cloud availability zones.`,
          `Eliminated cross-zone egress bottlenecks using topology-aware routing and gRPC compression, saving $42k monthly.`,
          `Mentored 12 platform engineers on incident playbooks, Chaos Engineering drills, and SRE error budget policies.`,
        ],
      })
    ),
    projects: Array.from({ length: 3 }, (_, idx) =>
      mk("project", {
        title: `CloudMesh Module ${idx + 1}`,
        subtitle: "Zero-Trust Service Fabric",
        start_date: "2023",
        end_date: "2025",
        bullets: [
          `Automated mTLS workload certificate rotation and RBAC policy testing for ${idx + 5}0 microservices.`,
        ],
      })
    ),
    education: [
      mk("education", {
        title: "B.A.Sc. Computer Engineering",
        subtitle: "University of Waterloo",
        end_date: "2013",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Cloud & Platform",
        tags: ["Kubernetes", "Terraform", "AWS", "GCP", "Kafka", "Go", "Rust", "Prometheus", "OpenTelemetry"],
      }),
    ],
    certifications: [
      mk("certification", {
        title: "CKA: Certified Kubernetes Administrator",
        subtitle: "CNCF",
        end_date: "2023",
      }),
    ],
    achievements: [],
    languages: [],
  },

  minimal: {
    contact: {
      full_name: "Noah Kim",
      location: null,
      email: "noah.kim@example.test",
      phone: null,
      portfolio_url: null,
      linkedin_url: null,
      github_url: null,
    },
    qr_target_url: null,
    summary: "",
    experience: [],
    projects: [],
    education: [
      mk("education", {
        title: "B.S. Computer Science",
        subtitle: "State University",
        end_date: "2026",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Skills",
        tags: ["Python", "SQL", "Git"],
      }),
    ],
    certifications: [],
    achievements: [],
    languages: [],
  },

  missingOptional: {
    contact: {
      full_name: "Taylor Brooks",
      location: null,
      email: "taylor.brooks@example.test",
      phone: null,
      portfolio_url: null,
      linkedin_url: null,
      github_url: null,
    },
    qr_target_url: null,
    summary: "Operations specialist focused on inventory forecasting and supplier quality auditing.",
    experience: [
      mk("experience", {
        title: "Supply Chain Coordinator",
        subtitle: "Ridgeway Goods",
        start_date: "2022",
        end_date: "2025",
        bullets: ["Managed vendor lead times across 14 regional warehouses."],
      }),
    ],
    projects: [],
    education: [],
    skills: [],
    certifications: [],
    achievements: [],
    languages: [],
  },

  unicodeSpecial: {
    contact: {
      full_name: "Zoë Müller-Łukaszewski",
      location: "Zürich · São Paulo",
      email: "zoe.muller@example.test",
      phone: "+41 44 555 0190",
      portfolio_url: "https://zoe-muller.example.ch/résumé",
      linkedin_url: null,
      github_url: null,
      social_links: [
        { id: "orcid-1", label: "ORCID", url: "https://orcid.org/0000-0002-1825-0097" },
      ],
    },
    qr_target_url: null,
    summary:
      "Lead compiler & ML runtime engineer crafting C++20, F#, and naïve Bayes vectorizers — proven across 99.9% SLA systems.",
    experience: [
      mk("experience", {
        title: "Staff Compiler Engineer",
        subtitle: "ETH Robotics & Vision AG",
        location: "Zürich",
        start_date: "2021",
        end_date: "2025",
        bullets: [
          "Optimized SIMD ﬁltering kernels for real-time 3D LiDAR point clouds (< 4 ms latency).",
        ],
      }),
    ],
    projects: [],
    education: [
      mk("education", {
        title: "M.Sc. Computer Science",
        subtitle: "ETH Zürich",
        end_date: "2020",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Systems",
        tags: ["C++20", "F#", "Rust", "LLVM", "CUDA"],
      }),
    ],
    certifications: [],
    achievements: [],
    languages: [{ name: "Deutsch", proficiency: "C1" }],
  },

  longUrlsAndText: {
    contact: {
      full_name: "Alexandria-Montgomery Vance-Houghton III",
      location: "San Francisco Bay Area, California, United States",
      email: "alexandria.montgomery.vance.houghton@enterprise-platform-engineering.example.test",
      phone: "+1 (415) 555-0194 ext. 402",
      portfolio_url:
        "https://portfolio.alexandria-vance-houghton.example.dev/case-studies/distributed-multi-region-observability-architecture-2026",
      linkedin_url:
        "https://www.linkedin.com/in/alexandria-montgomery-vance-houghton-principal-architect",
      github_url:
        "https://github.com/alexandria-enterprise-systems/kubernetes-opentelemetry-pipeline-orchestrator",
    },
    qr_target_url: null,
    summary:
      "Principal reliability architect maintaining ultra-resilient distributed event buses and cross-datacenter storage replication.",
    experience: [
      mk("experience", {
        title: "Principal Distributed Systems Reliability & Observability Architect",
        subtitle: "GlobalEnterpriseCloudInfrastructureTechnologiesIncorporated",
        location: "San Francisco, CA",
        start_date: "2022",
        is_current: true,
        bullets: [
          "Maintained telemetry_ingestion_pipeline_v4_multi_region_production_cluster_endpoint verification suites across 60 availability zones.",
        ],
      }),
    ],
    projects: [
      mk("project", {
        // Intentional substring overlap test to ensure `formatProjectHeading` does not duplicate
        title: "ObservabilityMesh — Enterprise Telemetry Bus",
        subtitle: "Enterprise Telemetry Bus",
        metadata: {
          live_url:
            "https://github.com/alexandria-enterprise-systems/observability-mesh-very-long-repository-slug-name",
        },
        bullets: [
          "Streamed structured trace spans with zero dropped frames at 200k spans/sec.",
        ],
      }),
    ],
    education: [
      mk("education", {
        title: "M.Eng. Electrical Engineering & Computer Sciences",
        subtitle: "University of California, Berkeley",
        end_date: "2018",
      }),
    ],
    skills: [
      mk("skill", {
        title: "Architecture",
        tags: ["OpenTelemetry", "Kubernetes", "Rust", "Protobuf", "ClickHouse"],
      }),
    ],
    certifications: [],
    achievements: [],
    languages: [],
    layout: {
      ...DEFAULT_RESUME_LAYOUT,
      paper_size: "letter",
    },
  },
};
