import { readdirSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { CertificateFiles } from "@/components/portfolio/certificateFiles";
import { HonorsPage } from "@/components/site/pages/HonorsPageClient";

export const metadata: Metadata = {
  title: "Honors",
  description: "Hackathons, community events and certificates earned by Reynard John Rabanal.",
};

/** Reads public/certificates, where each file is named after its certificate, e.g. cert-isc2-cc.pdf. */
function certificateFiles() {
  let names: string[] = [];
  try {
    names = readdirSync(path.join(process.cwd(), "public/certificates"));
  } catch {
    // Nothing added yet
  }
  return Object.fromEntries(
    names
      .filter((name) => /\.(pdf|png|jpe?g|webp|avif)$/i.test(name))
      .map((name) => [path.parse(name).name, `/certificates/${encodeURIComponent(name)}`])
  );
}

export default function Page() {
  return (
    <CertificateFiles files={certificateFiles()}>
      <HonorsPage />
    </CertificateFiles>
  );
}
