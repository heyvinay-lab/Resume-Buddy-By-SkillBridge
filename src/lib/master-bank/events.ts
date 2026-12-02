"use client";

import type { MasterBankItem, Profile } from "@/types/resume";

export interface MasterBankUpdatedDetail {
  profile?: Profile;
  items?: MasterBankItem[];
}

const EVENT_NAME = "rb:master-bank-updated";

export function dispatchMasterBankUpdated(detail: MasterBankUpdatedDetail): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<MasterBankUpdatedDetail>(EVENT_NAME, { detail }));
}

export function subscribeMasterBankUpdated(
  onUpdate: (detail: MasterBankUpdatedDetail) => void
): () => void {
  if (typeof window === "undefined") return () => {};
  const listener = (event: Event) => {
    const custom = event as CustomEvent<MasterBankUpdatedDetail>;
    if (custom.detail) {
      onUpdate(custom.detail);
    }
  };
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}

export function mergeUniqueMasterBankItems(
  prev: MasterBankItem[],
  added: MasterBankItem[]
): MasterBankItem[] {
  if (added.length === 0) return prev;
  const existingIds = new Set(prev.map((item) => item.id));
  const fresh = added.filter((item) => !existingIds.has(item.id));
  return fresh.length > 0 ? [...prev, ...fresh] : prev;
}
