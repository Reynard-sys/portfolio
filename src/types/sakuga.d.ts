import type { DetailedHTMLProps, HTMLAttributes } from "react";

export interface SakugaButtonElement extends HTMLElement {
  disabled: boolean;
  done: (hold?: number) => void;
  impact: () => void;
}

export interface SakugaToggleElement extends HTMLElement {
  checked: boolean;
}

export interface SakugaTabsElement extends HTMLElement {
  selected: number;
}

export interface SakugaInputElement extends HTMLElement {
  value: string;
}

export interface SakugaToastElement extends HTMLElement {
  show: (message: string) => void;
  hide: () => void;
}

export interface SakugaProgressElement extends HTMLElement {
  value: number;
  done: boolean;
  set: (n: number, instant?: boolean) => void;
  reset: () => void;
  setDetached?: (detached: boolean) => void;
}

export interface SakugaFXGlobal {
  P: {
    fill: string;
    shade: string;
    line: string;
    accent: string;
    ink: string;
    sfx: [string, string];
  };
  calm?: boolean;
  at?: (el: Element, fx?: number, fy?: number) => { x: number; y: number; w: number; h: number };
  rnd?: (a?: number, b?: number) => number;
  puff?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  burst?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  shards?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  ring?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  splash?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  slash?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  lines?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  ticks?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  donut?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  wob?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  kira?: (x: number, y: number, opts?: Record<string, unknown>) => void;
  sfx?: (word: string, x: number, y: number, opts?: Record<string, unknown>) => void;
  hollow?: () => Record<string, unknown>;
  dotted?: () => Record<string, unknown>;
  later?: (ms: number, fn: () => void) => void;
}

declare global {
  interface Window {
    SakugaFX?: SakugaFXGlobal;
  }

  namespace React {
    namespace JSX {
      interface IntrinsicElements {
        "sakuga-button": DetailedHTMLProps<
          HTMLAttributes<SakugaButtonElement> & {
            variant?: "primary" | "secondary";
            type?: "button" | "submit" | "reset";
            disabled?: boolean;
          },
          SakugaButtonElement
        >;
        "sakuga-toggle": DetailedHTMLProps<
          HTMLAttributes<SakugaToggleElement> & {
            label?: string;
            checked?: boolean;
            name?: string;
          },
          SakugaToggleElement
        >;
        "sakuga-tabs": DetailedHTMLProps<
          HTMLAttributes<SakugaTabsElement> & {
            label?: string;
          },
          SakugaTabsElement
        >;
        "sakuga-input": DetailedHTMLProps<
          HTMLAttributes<SakugaInputElement> & {
            label?: string;
            placeholder?: string;
            type?: string;
            name?: string;
            value?: string;
          },
          SakugaInputElement
        >;
        "sakuga-toast": DetailedHTMLProps<
          HTMLAttributes<SakugaToastElement> & {
            duration?: number;
          },
          SakugaToastElement
        >;
        "sakuga-tooltip": DetailedHTMLProps<
          HTMLAttributes<HTMLElement> & {
            text?: string;
            label?: string;
            wrap?: boolean | string;
            placement?: "top" | "bottom";
          },
          HTMLElement
        >;
        "sakuga-progress": DetailedHTMLProps<
          HTMLAttributes<SakugaProgressElement> & {
            value?: number | string;
            label?: string;
            "done-label"?: string;
            "no-check"?: boolean | string;
            "hide-pct"?: boolean | string;
            demo?: boolean | string;
          },
          SakugaProgressElement
        >;
      }
    }
  }
}

export {};
