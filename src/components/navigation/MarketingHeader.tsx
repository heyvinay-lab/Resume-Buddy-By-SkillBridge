import { BrandIdentity } from "@/components/navigation/BrandIdentity";
import { HeaderFrame } from "@/components/navigation/HeaderFrame";
import {
  MarketingCenterNav,
  MarketingNavActions,
} from "@/components/navigation/MarketingNavClient";

export function MarketingHeader() {
  return (
    <HeaderFrame maxWidth="6xl" sticky skipToId="main-content">
      <BrandIdentity href="/" size={24} bylineVisibility="always" animateLogo="entrance" />
      <MarketingCenterNav />
      <MarketingNavActions />
    </HeaderFrame>
  );
}
