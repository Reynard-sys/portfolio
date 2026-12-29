import { LandscapeGate } from "../turn/LandscapeGate";
import { DavyTurn } from "../turn/DavyTurn";

export default function DavyLayout({ children }: { children: React.ReactNode }) {
  return <LandscapeGate scene={<DavyTurn />}>{children}</LandscapeGate>;
}
