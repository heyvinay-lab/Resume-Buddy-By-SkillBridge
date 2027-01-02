import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#F7F6F2",
          borderRadius: 40,
        }}
      >
        <div
          style={{
            width: 148,
            height: 148,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: "#FFFFFF",
            borderRadius: 32,
            border: "2px solid #E4E1D8",
          }}
        >
          <svg
            width="92"
            height="92"
            viewBox="0 0 100 100"
            fill="#34D399"
            xmlns="http://www.w3.org/2000/svg"
          >
            <rect x="0" y="0" width="36" height="100" rx="18" />
            <path d="M52 0 H77.5 A22.5 22.5 0 0 1 77.5 45 H52 Q45 45 45 38 V7 Q45 0 52 0Z" />
            <path d="M52 55 H77.5 A22.5 22.5 0 0 1 77.5 100 H52 Q45 100 45 93 V62 Q45 55 52 55Z" />
          </svg>
        </div>
      </div>
    ),
    { ...size }
  );
}
