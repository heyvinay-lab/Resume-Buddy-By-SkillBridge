import { ImageResponse } from "next/og";

export const alt = "Resume Buddy by SkillBridge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <div style={{ background: "#ecfdf5", color: "#052e16", width: "100%", height: "100%", display: "flex",
      flexDirection: "column", justifyContent: "center", padding: 84 }}>
      <span style={{ display: "flex", fontSize: 34, color: "#047857", marginBottom: 26 }}>Resume Buddy by SkillBridge</span>
      <span style={{ display: "flex", fontSize: 80, fontWeight: 700, letterSpacing: -3 }}>Build a better resume.</span>
      <span style={{ display: "flex", fontSize: 48, marginTop: 16 }}>Unlock better opportunities.</span>
    </div>,
    size,
  );
}
