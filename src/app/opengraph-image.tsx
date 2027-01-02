import { ImageResponse } from "next/og";

export const alt =
  "Resume Buddy by SkillBridge — Build a resume that fits the job.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SYNTHETIC_SKILLS = [
  "TypeScript",
  "React",
  "Next.js",
  "PostgreSQL",
  "System Design",
];

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          position: "relative",
          background: "#F7F6F2",
          color: "#141413",
          padding: "56px 64px",
          justifyContent: "space-between",
          alignItems: "center",
          fontFamily: "system-ui, sans-serif",
          overflow: "hidden",
        }}
      >
        {/* Subtle approved emerald ambient lighting */}
        <div
          style={{
            position: "absolute",
            top: -180,
            left: 160,
            width: 720,
            height: 720,
            borderRadius: 9999,
            background:
              "radial-gradient(circle, rgba(52, 211, 153, 0.22) 0%, rgba(52, 211, 153, 0.04) 52%, transparent 74%)",
            display: "flex",
          }}
        />

        {/* Architectural subtle drafting ring */}
        <div
          style={{
            position: "absolute",
            top: -120,
            right: -60,
            width: 680,
            height: 680,
            borderRadius: 9999,
            border: "1.5px solid rgba(4, 120, 87, 0.14)",
            display: "flex",
          }}
        />

        {/* Left column: Brand identity, value proposition, and factual product highlights */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            width: 600,
            height: "100%",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <svg
              width="44"
              height="44"
              viewBox="0 0 100 100"
              fill="#34D399"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect x="0" y="0" width="36" height="100" rx="18" />
              <path d="M52 0 H77.5 A22.5 22.5 0 0 1 77.5 45 H52 Q45 45 45 38 V7 Q45 0 52 0Z" />
              <path d="M52 55 H77.5 A22.5 22.5 0 0 1 77.5 100 H52 Q45 100 45 93 V62 Q45 55 52 55Z" />
            </svg>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  fontSize: 28,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: "#141413",
                  lineHeight: 1.1,
                }}
              >
                Resume Buddy
              </div>
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 600,
                  color: "#047857",
                  marginTop: 2,
                }}
              >
                by SkillBridge
              </div>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
            <div
              style={{
                fontSize: 54,
                fontWeight: 700,
                lineHeight: 1.06,
                letterSpacing: "-0.03em",
                color: "#141413",
              }}
            >
              Build a resume that fits the job.
            </div>
            <div
              style={{
                fontSize: 22,
                lineHeight: 1.45,
                color: "#57534E",
                maxWidth: 560,
              }}
            >
              Keep one career profile, review every proposed edit side by side,
              and export selectable A4 or US Letter PDFs.
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "#ECFDF5",
                color: "#047857",
                border: "1px solid rgba(4, 120, 87, 0.22)",
                borderRadius: 9999,
                padding: "8px 16px",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              12-section Career Profile
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                background: "#FFFFFF",
                color: "#141413",
                border: "1px solid #E4E1D8",
                borderRadius: 9999,
                padding: "8px 16px",
                fontSize: 15,
                fontWeight: 600,
              }}
            >
              Auto Fit A4 &amp; DOCX
            </div>
          </div>
        </div>

        {/* Right column: Synthetic representation of the Portfolio Classic A4 sheet (zero PII) */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            width: 420,
            height: 500,
            background: "#FFFFFF",
            borderRadius: 20,
            border: "1px solid #E4E1D8",
            boxShadow: "0 24px 60px -18px rgba(20, 20, 19, 0.16)",
            padding: 28,
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                borderBottom: "2px solid #141413",
                paddingBottom: 14,
              }}
            >
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                <div
                  style={{
                    fontSize: 22,
                    fontWeight: 700,
                    letterSpacing: "0.02em",
                    color: "#141413",
                  }}
                >
                  ALEX MORGAN
                </div>
                <div style={{ fontSize: 13, color: "#57534E" }}>
                  Product &amp; Software Designer · Sample Profile
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  background: "#ECFDF5",
                  color: "#047857",
                  borderRadius: 9999,
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: 700,
                }}
              >
                A4 · 1 Page
              </div>
            </div>

            <div style={{ display: "flex", gap: 20 }}>
              {/* Main column */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  width: 220,
                  gap: 12,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#047857",
                  }}
                >
                  EXPERIENCE &amp; IMPACT
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: 10,
                    borderRadius: 10,
                    background: "#F7F6F2",
                    border: "1px solid #E4E1D8",
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: "#141413" }}>
                    Product Engineer
                  </div>
                  <div style={{ fontSize: 11, color: "#57534E", lineHeight: 1.4 }}>
                    Built accessible UI systems and reduced document export latency.
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 6,
                    padding: 10,
                    borderRadius: 10,
                    background: "#ECFDF5",
                    border: "1px solid rgba(4, 120, 87, 0.25)",
                  }}
                >
                  <div style={{ fontSize: 11, fontWeight: 700, color: "#047857" }}>
                    Reviewed AI Diff Accepted
                  </div>
                  <div style={{ fontSize: 11, color: "#141413", lineHeight: 1.4 }}>
                    Aligned terminology directly to role requirements using existing profile evidence.
                  </div>
                </div>
              </div>

              {/* Sidebar column */}
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  flex: 1,
                  gap: 12,
                }}
              >
                <div
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color: "#047857",
                  }}
                >
                  SKILLS
                </div>
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: 6,
                  }}
                >
                  {SYNTHETIC_SKILLS.map((skill) => (
                    <div
                      key={skill}
                      style={{
                        display: "flex",
                        fontSize: 11,
                        fontWeight: 600,
                        background: "#F7F6F2",
                        border: "1px solid #E4E1D8",
                        borderRadius: 6,
                        padding: "4px 8px",
                        color: "#141413",
                      }}
                    >
                      {skill}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "1px solid #E4E1D8",
              paddingTop: 12,
              fontSize: 12,
              color: "#57534E",
            }}
          >
            <span>Portfolio Classic Template</span>
            <span style={{ color: "#047857", fontWeight: 700 }}>Selectable Text PDF</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
