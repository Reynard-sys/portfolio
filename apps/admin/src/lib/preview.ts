import type { ContentRow } from "@/lib/content/types";
import type { Place } from "./forms";
import type { ItemKind } from "./shapes";

/** What the editor sends to the preview frame. */
export interface PreviewState {
  type: "portfolio-preview";
  theme: "gear5" | "blackbeard";
  kind: ItemKind;
  id: string;
  place: Place;
  /** The draft first, then whatever it points to. */
  rows: ContentRow[];
  /** Pictures that are still on this device: public address to local address. */
  held: Record<string, string>;
}
/** Sent by the frame once it can draw. */
export const PREVIEW_READY = "portfolio-preview-ready";
/** Sent by the frame when a card is opened or its modal closed. */
export interface PreviewMove {
  type: "portfolio-preview-move";
  place: Place;
}
/** Sent by the frame after a logbook page is drawn: whether it is longer than a screen. */
export interface PreviewFit {
  type: "portfolio-preview-fit";
  over: boolean;
}

const typed = (data: unknown, type: string) => typeof data === "object" && data !== null && (data as { type?: unknown }).type === type;
export const isPreviewState = (data: unknown): data is PreviewState => typed(data, "portfolio-preview");
export const isPreviewMove = (data: unknown): data is PreviewMove => typed(data, "portfolio-preview-move");
export const isPreviewFit = (data: unknown): data is PreviewFit => typed(data, "portfolio-preview-fit");
