import { BrandLoader } from "@/components/ui/BrandLoader";

export default function AppLoading() {
  return (
    <BrandLoader
      variant="screen"
      label="Loading Resume Buddy…"
      sublabel="Preparing your workspace"
    />
  );
}
