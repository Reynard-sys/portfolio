/** Shared shapes of the simulation. The plane is x (east) and y (south); the view maps y to world z. */
export type Vec = { x: number; y: number };

export type SeaId = 0 | 1 | 2;
export type IsleModel =
  | "dawn" | "baratie" | "syrup" | "gaimon" | "shells"
  | "twincape" | "drum" | "alabasta" | "water7" | "enies"
  | "sabaody" | "thriller" | "marineford" | "wano";

export type Isle = Vec & {
  id: IsleModel;
  name: string;
  sea: SeaId;
  /** World units per model unit. */
  scale: number;
  /** Turn of the model around the vertical, radians. */
  turn: number;
  kind: "port" | "crew" | "fruit" | "treasure" | "fort" | "crown";
};
export type RockKind = "rock" | "spire" | "ice" | "mangrove" | "wreck" | "cliff";
/** `r` is the radius at the waterline, `h` the height above it. */
export type Rock = Vec & { r: number; h: number; kind: RockKind; sea: SeaId };
export type Gate = { id: 0 | 1 | 2; a: Vec; b: Vec };
/** A band of moving water from `a` to `b`. */
export type Current = { a: Vec; b: Vec; width: number; speed: number };
export type Whirl = Vec & { r: number };

export type FoeKind =
  | "cutter" | "brig" | "mortar" | "rammer" | "powder" | "warship" | "seaking" | "turret"
  | "axehand" | "gatekeeper" | "admiral" | "reynard";

/** How a shot looks and how it can be answered. Gold ones can be parried. */
export type ShotKind = "player" | "chaser" | "reflected" | "gold" | "red" | "ember";
export type FruitId = "rubber" | "flame" | "frost" | "thunder" | "quake";

export type TelegraphShape =
  | { shape: "circle"; r: number }
  /** From x, y towards `a`. */
  | { shape: "lane"; a: number; length: number; width: number }
  | { shape: "fan"; a: number; spread: number; length: number }
  | { shape: "ring"; r: number; inner: number }
  /** Thin aiming line. */
  | { shape: "line"; a: number; length: number };
export type Telegraph = Vec & TelegraphShape & {
  id: number;
  /** Seconds since it appeared and seconds until it lands. */
  t: number;
  life: number;
  tone: "red" | "gold";
  /** Only shows where shots will fly, so it is drawn faintly under marks that hurt by themselves. */
  soft?: boolean;
};

/** Everything the view and the sound need to know about, in the order it happened. */
export type SeaEvent = Vec &
  (
    | { type: "muzzle"; a: number; shot: ShotKind; big?: boolean }
    | { type: "splash"; size: number }
    /** A shot struck a hull. */
    | { type: "hit"; a: number; damage: number; heavy?: boolean; critical?: boolean }
    | { type: "hurt"; damage: number }
    | { type: "blast"; size: number }
    | { type: "sink"; foe: FoeKind; size: number }
    | { type: "dash"; a: number }
    | { type: "perfect" }
    | { type: "guard" }
    | { type: "parry"; count: number }
    | { type: "fruit"; fruit: FruitId; a: number; r: number }
    | { type: "coin"; value: number }
    | { type: "heal"; amount: number }
    | { type: "bump"; speed: number }
    /** Something was painted on the water. `mine` when the ship is inside it. */
    | { type: "warn"; tone: "red" | "gold"; mine: boolean }
    | { type: "charge"; foe: FoeKind }
    | { type: "phase"; foe: FoeKind; phase: number }
    | { type: "roar"; foe: FoeKind }
    | { type: "gate"; id: number }
    | { type: "capture"; isle: IsleModel }
    | { type: "dock"; isle: IsleModel }
    | { type: "chain"; to: Vec }
    | { type: "crack"; a: number; length: number }
    | { type: "bolt" }
  );

/** Anything afloat. `px`, `py`, `pa` hold the previous step so the view can blend between steps. */
export type Hull = Vec & {
  px: number;
  py: number;
  /** Heading in radians. 0 points east, positive turns clockwise on screen. */
  a: number;
  pa: number;
  vx: number;
  vy: number;
  /** Turn rate in radians a second. The view leans the hull with it. */
  turn: number;
  /** Bow to stern, in units. */
  length: number;
  /** Seconds left of the white hit flash. */
  flash: number;
};
export type ShipId = "merry" | "sunny" | "heron" | "night";
export type Hero = Hull & {
  /** Chosen on the title screen and kept for the whole voyage. */
  ship: ShipId;
  /** Fortresses taken. More guns answer the broadside, the ship itself stays the same. */
  tier: 0 | 1 | 2 | 3;
  hp: number;
  maxHp: number;
  /** Seconds left in the current dash; above 0 while dashing. */
  dash: number;
  /** Seconds left of not being hittable. */
  safe: number;
  /** Seconds left in the parry window; above 0 while Haki is up. */
  guard: number;
  /** Where the guns point. */
  aim: number;
};
export type Foe = Hull & {
  id: number;
  kind: FoeKind;
  hp: number;
  maxHp: number;
  /** 0 to 1 while winding up an attack, for glowing gun ports and raised rams. */
  windup: number;
  /** Seconds left stunned or frozen. */
  stun: number;
  frozen: number;
  burning: number;
  /** 0 surfaced, 1 under water. Only sea kings and Reynard's last phase use it. */
  dive: number;
  /** Boss phase from 1. */
  phase: number;
  /** Set for turrets: which fortress they guard. */
  isle?: IsleModel;
  dead: boolean;
};
export type Shot = Vec & {
  id: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  /** Height above the water, for the arc and the shadow. */
  z: number;
  r: number;
  kind: ShotKind;
  life: number;
};
export type PickupKind = "coin" | "ration" | "chest" | "fruit";
export type Pickup = Vec & { id: number; kind: PickupKind; t: number; fruit?: FruitId };
/** Friendly and neutral boats: the trader that sails between ports, crewmates waiting to be freed. */
export type Trader = Hull & { id: number };
/** Lasting patches on the water: fire, frost, quake cracks, burning wreckage, magma. */
export type Pool = Vec & { id: number; kind: "fire" | "frost" | "magma"; r: number; t: number; life: number };
