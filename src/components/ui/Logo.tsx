import type { SVGProps } from "react";

type LogoProps = SVGProps<SVGSVGElement> & {
  size?: number;
};

export function Logo({ size = 32, ...props }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      fill="#34D399"
      aria-hidden="true"
      {...props}
    >
      <rect x="0" y="0" width="36" height="100" rx="18" />
      <path d="M52 0 H77.5 A22.5 22.5 0 0 1 77.5 45 H52 Q45 45 45 38 V7 Q45 0 52 0Z" />
      <path d="M52 55 H77.5 A22.5 22.5 0 0 1 77.5 100 H52 Q45 100 45 93 V62 Q45 55 52 55Z" />
    </svg>
  );
}
