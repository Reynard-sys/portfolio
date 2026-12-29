import { LandscapeGate } from "../turn/LandscapeGate";
import { EscapeTurn } from "../turn/EscapeTurn";

export default function EscapeLayout({ children }: { children: React.ReactNode }) {
  return <LandscapeGate scene={<EscapeTurn />}>{children}</LandscapeGate>;
}
