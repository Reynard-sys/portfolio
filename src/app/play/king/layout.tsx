import { LandscapeGate } from "../turn/LandscapeGate";
import { KingTurn } from "../turn/KingTurn";

export default function KingLayout({ children }: { children: React.ReactNode }) {
  return <LandscapeGate scene={<KingTurn />}>{children}</LandscapeGate>;
}
