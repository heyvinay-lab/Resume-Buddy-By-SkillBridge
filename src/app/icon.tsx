import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "100%",
          height: "100%",
          background: "#0B0B0F",
          borderRadius: 16,
        }}
      >
        <svg
          width="40"
          height="40"
          viewBox="0 0 100 100"
          fill="#34D399"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect x="0" y="0" width="36" height="100" rx="18" fill="#34D399" />
          <path
            d="M52 0 H77.5 A22.5 22.5 0 0 1 77.5 45 H52 Q45 45 45 38 V7 Q45 0 52 0Z"
            fill="#34D399"
          />
          <path
            d="M52 55 H77.5 A22.5 22.5 0 0 1 77.5 100 H52 Q45 100 45 93 V62 Q45 55 52 55Z"
            fill="#34D399"
          />
        </svg>
      </div>
    ),
    size
  );
}
