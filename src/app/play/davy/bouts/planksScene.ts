import blades from "./bladesScene";
import { Planks, PlanksMind } from "./planks";
import { kit } from "./roster";
export default kit<Planks>({ make: (o) => new Planks(o), mind: (b, s, k, t, e) => new PlanksMind(b, s, k, t, e), Scene: blades.Scene as never });
