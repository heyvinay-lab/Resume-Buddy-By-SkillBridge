"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiClientError, patchResumeById } from "@/lib/api/client";
import { resolveEffectiveSpacing } from "@/lib/resume/spacing-preference";
import type { TailoredResume } from "@/types/resume";

export type SaveStatus = "saved" | "pending" | "saving" | "failed" | "conflict";

export function useResumeDraft(initial: TailoredResume) {
  const [draft, setDraft] = useState(initial);
  const [status, setStatus] = useState<SaveStatus>("saved");
  const [error, setError] = useState("");
  const [history, setHistory] = useState({ canUndo: false, canRedo: false });
  const latest = useRef(initial);
  const saved = useRef(initial);
  const undoStack = useRef<TailoredResume[]>([]);
  const redoStack = useRef<TailoredResume[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const inFlight = useRef<Promise<void> | null>(null);
  const mounted = useRef(true);
  const blocked = useRef(false);

  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (inFlight.current) return inFlight.current;
    if (latest.current === saved.current || blocked.current) return;

    const job = async () => {
      setStatus("saving");
      setError("");
      while (latest.current !== saved.current && mounted.current) {
        const snapshot = latest.current;
        const before = saved.current;
        try {
          const response = await patchResumeById(snapshot.id, {
            revision: before.revision ?? 0,
            title: snapshot.title.trim() || "Untitled resume",
            template_id: snapshot.template_id,
            spacing_mode: snapshot.spacing_mode,
            ...(snapshot.tailored_content !== before.tailored_content ? { tailored_content: snapshot.tailored_content } : {}),
            ...(snapshot.diff_items !== before.diff_items ? { diff_items: snapshot.diff_items } : {}),
          });
          if (!mounted.current) return;
          const resolved = resolveEffectiveSpacing(response.resume);
          saved.current = resolved;
          if (latest.current === snapshot) {
            latest.current = resolved;
            setDraft(resolved);
          }
        } catch (failure) {
          if (!mounted.current) return;
          const conflict = failure instanceof ApiClientError && failure.status === 409;
          blocked.current = conflict;
          setStatus(conflict ? "conflict" : "failed");
          const details = failure instanceof ApiClientError && Array.isArray(failure.details) ? failure.details[0] : null;
          setError(details?.message
            ? `${details.path}: ${details.message}`
            : failure instanceof ApiClientError ? failure.message : "Connection interrupted. Your edits are still open here.");
          return;
        }
      }
      if (mounted.current) setStatus("saved");
    };

    inFlight.current = job().finally(() => { inFlight.current = null; });
    return inFlight.current;
  }, []);

  const queue = (value: TailoredResume) => {
    latest.current = value;
    setHistory({ canUndo: undoStack.current.length > 0, canRedo: redoStack.current.length > 0 });
    setDraft(value);
    if (blocked.current) return;
    setStatus("pending");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 850);
  };

  const change = (patch: Partial<TailoredResume>) => {
    undoStack.current = [...undoStack.current.slice(-49), latest.current];
    redoStack.current = [];
    queue({ ...latest.current, ...patch });
  };

  const reload = (resume: TailoredResume) => {
    latest.current = resume;
    saved.current = resume;
    setDraft(resume);
    setStatus("saved");
  };

  const undo = () => {
    const previous = undoStack.current.pop();
    if (!previous) return;
    redoStack.current.push(latest.current);
    queue(previous);
  };

  const redo = () => {
    const next = redoStack.current.pop();
    if (!next) return;
    undoStack.current.push(latest.current);
    queue(next);
  };

  useEffect(() => {
    mounted.current = true;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (latest.current === saved.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, []);

  return { draft, change, status, error, flush, reload, undo, redo, ...history };
}
