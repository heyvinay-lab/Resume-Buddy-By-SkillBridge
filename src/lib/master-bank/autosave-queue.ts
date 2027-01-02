export interface CoalescedSaveOptions {
  isInFlight: () => boolean;
  setInFlight: (active: boolean) => void;
  getCurrentVersion: () => number;
  runSave: (submittedVersion: number) => Promise<boolean>;
}

/** Runs an autosave pass and automatically re-flushes if newer edits arrived in flight. */
export async function runCoalescedSave({
  isInFlight,
  setInFlight,
  getCurrentVersion,
  runSave,
}: CoalescedSaveOptions): Promise<boolean> {
  if (isInFlight()) {
    return false;
  }

  setInFlight(true);
  try {
    let lastResult = true;
    while (true) {
      const submittedVersion = getCurrentVersion();
      const ok = await runSave(submittedVersion);
      lastResult = ok;
      if (!ok || getCurrentVersion() === submittedVersion) {
        return lastResult;
      }
    }
  } finally {
    setInFlight(false);
  }
}
