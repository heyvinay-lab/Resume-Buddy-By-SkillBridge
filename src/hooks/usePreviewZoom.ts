"use client";

import { useCallback, useMemo, useState } from "react";
import { PAPER_DIMENSIONS } from "@/lib/resume/auto-fit";
import type { PaperSize } from "@/types/resume";

export type PreviewZoomMode = "fit-width" | "fit-page" | "manual";

export const MIN_PREVIEW_ZOOM_PCT = 50;
export const MAX_PREVIEW_ZOOM_PCT = 200;
const ZOOM_STEP_PCT = 10;

export function clampZoomPct(pct: number): number {
  return Math.min(
    MAX_PREVIEW_ZOOM_PCT,
    Math.max(MIN_PREVIEW_ZOOM_PCT, Math.round(pct))
  );
}

export function computeFitPageScale({
  viewportWidth,
  viewportHeight,
  paperSize,
  chromeReservePx = 250,
}: {
  viewportWidth: number;
  viewportHeight: number;
  paperSize: PaperSize;
  chromeReservePx?: number;
}): number {
  const paper = PAPER_DIMENSIONS[paperSize];
  const availWidth = Math.max(280, viewportWidth - 32);
  const availHeight = Math.max(320, viewportHeight - chromeReservePx);
  const scaleW = availWidth / paper.widthPx;
  const scaleH = availHeight / paper.heightPx;
  const raw = Math.min(1, scaleW, scaleH);
  return Math.max(0.5, Math.min(1, Math.round(raw * 100) / 100));
}

export function usePreviewZoom(paperSize: PaperSize) {
  const [zoomMode, setZoomMode] = useState<PreviewZoomMode>("fit-width");
  const [manualZoomPct, setManualZoomPct] = useState<number>(100);
  const [fitScale, setFitScale] = useState<number>(1);
  const [fitPageScale, setFitPageScale] = useState<number | null>(null);

  const zoomScale: number | null = useMemo(() => {
    if (zoomMode === "fit-width") return null;
    if (zoomMode === "fit-page") return fitPageScale ?? fitScale;
    return manualZoomPct / 100;
  }, [zoomMode, fitPageScale, fitScale, manualZoomPct]);

  const effectiveZoomPct = useMemo(() => {
    const active = zoomScale ?? fitScale;
    return Math.round(active * 100);
  }, [zoomScale, fitScale]);

  const stepFromCurrent = useCallback(
    (delta: number) => {
      const current = zoomMode === "manual" ? manualZoomPct : effectiveZoomPct;
      const snapped =
        delta > 0
          ? Math.floor((current + ZOOM_STEP_PCT) / 5) * 5
          : Math.ceil((current - ZOOM_STEP_PCT) / 5) * 5;
      setManualZoomPct(clampZoomPct(snapped));
      setZoomMode("manual");
    },
    [zoomMode, manualZoomPct, effectiveZoomPct]
  );

  const zoomIn = useCallback(() => stepFromCurrent(ZOOM_STEP_PCT), [stepFromCurrent]);
  const zoomOut = useCallback(() => stepFromCurrent(-ZOOM_STEP_PCT), [stepFromCurrent]);

  const setFitWidth = useCallback(() => {
    setFitPageScale(null);
    setZoomMode("fit-width");
  }, []);

  const setFitPage = useCallback(() => {
    const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
    const vh = typeof window !== "undefined" ? window.innerHeight : 900;
    const next = computeFitPageScale({
      viewportWidth: vw,
      viewportHeight: vh,
      paperSize,
    });
    setFitPageScale(next);
    setManualZoomPct(clampZoomPct(next * 100));
    setZoomMode("fit-page");
  }, [paperSize]);

  const resetTo100 = useCallback(() => {
    setFitPageScale(null);
    setManualZoomPct(100);
    setZoomMode("manual");
  }, []);

  const setZoomPct = useCallback((pct: number) => {
    setFitPageScale(null);
    setManualZoomPct(clampZoomPct(pct));
    setZoomMode("manual");
  }, []);

  const canZoomIn = effectiveZoomPct < MAX_PREVIEW_ZOOM_PCT;
  const canZoomOut = effectiveZoomPct > MIN_PREVIEW_ZOOM_PCT;

  return {
    zoomMode,
    zoomScale,
    effectiveZoomPct,
    canZoomIn,
    canZoomOut,
    onFitScaleChange: setFitScale,
    zoomIn,
    zoomOut,
    setFitWidth,
    setFitPage,
    resetTo100,
    setZoomPct,
  };
}
