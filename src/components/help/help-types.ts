export type HelpIconName =
  | "rocket"
  | "sliders"
  | "download"
  | "globe"
  | "shield";

export interface HelpActionLink {
  label: string;
  href: string;
}

export interface HelpFaqItem {
  id: string;
  question: string;
  answer: string;
  steps?: readonly string[];
  action?: HelpActionLink;
  keywords?: readonly string[];
}

export interface HelpCategory {
  id: string;
  title: string;
  navLabel: string;
  icon: HelpIconName;
  items: readonly HelpFaqItem[];
}

export interface HelpTextSegment {
  text: string;
  matched: boolean;
}
