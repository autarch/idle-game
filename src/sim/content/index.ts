import { CODERS } from "./coders";
import { GATES } from "./gates";
import { MACHINES } from "./generator";
import { PLATFORM_RESEARCH } from "./platform";
import { EXPANSIONS, RECURSION_RESEARCH } from "./recursion";
import { RESEARCH } from "./research";
import { STAFF } from "./staff";
import type { OneOffDef, RepeatableDef } from "./types";

// Every purchase table must be listed here. The buy commands and derive() only know about these.
export const ONE_OFFS: readonly OneOffDef[] = [
  ...RESEARCH,
  ...PLATFORM_RESEARCH,
  ...GATES,
  ...RECURSION_RESEARCH,
  ...EXPANSIONS,
];
export const REPEATABLES: readonly RepeatableDef[] = [...CODERS, ...STAFF, ...MACHINES];

export const ONE_OFFS_BY_ID: ReadonlyMap<string, OneOffDef> = new Map(
  ONE_OFFS.map((def) => [def.id, def]),
);
export const REPEATABLES_BY_ID: ReadonlyMap<string, RepeatableDef> = new Map(
  REPEATABLES.map((def) => [def.id, def]),
);
