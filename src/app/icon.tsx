import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%",
      color: "#052e16", background: "#34d399", borderRadius: 14, fontWeight: 700, fontSize: 42 }}>R</div>,
    size,
  );
}
