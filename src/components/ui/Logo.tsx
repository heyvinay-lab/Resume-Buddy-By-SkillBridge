import type { SVGProps } from "react";

export type LogoMotion = "none" | "entrance" | "loading";

type LogoProps = SVGProps<SVGSVGElement> & {
  size?: number;
  motion?: LogoMotion;
};

export function Logo({
  size = 24,
  motion = "none",
  className = "",
  ...props
}: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="#34D399"
      aria-hidden="true"
      data-motion={motion === "none" ? undefined : motion}
      className={`rb-logo overflow-visible ${className}`.trim()}
      {...props}
    >
      <g className="rb-logo-group-spine">
        <rect className="rb-logo-spine" x="0" y="0" width="36" height="100" rx="18" />
      </g>
      <g className="rb-logo-group-top">
        <path
          className="rb-logo-top"
          d="M52 0 H77.5 A22.5 22.5 0 0 1 77.5 45 H52 Q45 45 45 38 V7 Q45 0 52 0Z"
        />
      </g>
      <g className="rb-logo-group-bottom">
        <path
          className="rb-logo-bottom"
          d="M52 55 H77.5 A22.5 22.5 0 0 1 77.5 100 H52 Q45 100 45 93 V62 Q45 55 52 55Z"
        />
      </g>
    </svg>
  );
}
