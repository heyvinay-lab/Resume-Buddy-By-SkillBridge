import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", width: "100%", height: "100%",
      color: "white", background: "#7f13ec", borderRadius: 14, fontWeight: 700, fontSize: 42 }}>R</div>,
    size,
  );
}
