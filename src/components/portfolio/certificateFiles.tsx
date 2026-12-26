"use client";

import { createContext, useContext, type ReactNode } from "react";

const Files = createContext<Record<string, string>>({});

/** Certificate id to the URL of its scan, for whichever ones are in public/certificates. */
export function CertificateFiles({ files, children }: { files: Record<string, string>; children: ReactNode }) {
  return <Files.Provider value={files}>{children}</Files.Provider>;
}

export const useCertificateFile = (id: string): string | undefined => useContext(Files)[id];
