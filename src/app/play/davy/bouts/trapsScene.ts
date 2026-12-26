import { kit } from "./roster";
import { Traps, TrapsMind } from "./traps";
import BladesKit from "./bladesScene";
export default kit<Traps>({ make: (o) => new Traps(o), mind: (b, s, k, t, seed) => new TrapsMind(b, s, k, t, seed), Scene: BladesKit.Scene as never });
