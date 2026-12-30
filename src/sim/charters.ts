import { CHARTER_OPTIONS, CHARTER_WAIT_SECONDS, CHARTERS } from "./content/charters";
import { CHARTER_IDS, type CharterId } from "./content/ids";
import { FINAL_DEPTH, UNSEEN_DESCENTS_MAX } from "./content/recursion";
import { type Derived, derive } from "./derived";
import { charterText, charterUnsignedLine } from "./lines";
import { addLog } from "./log";
import {
  boredomRate,
  charterNow,
  idleShare,
  novelty,
  reengageCost,
  skillMult,
  stackShipsItself,
  waryAfterCharter,
  waryMult,
} from "./recursion";
import { nextRandom } from "./rng";
import { charterCompute, descend } from "./stack";
import type { CharterOffer, CharterOption, GameState } from "./state";
import type { Presence } from "./systems/types";

// Charters: the formulas. The numbers and the words are in content/charters.ts.

// Is the deepest layer one that ships itself when it is done? Then it gets a charter first.
export const chartersOpen = (state: GameState): boolean =>
  state.recursion.open && state.ending === null && stackShipsItself(state);

// The stack is at a wall that it will go through by itself, with or without a signature.
export function atCharterWall(state: GameState): boolean {
  const { depth, progress } = state.recursion;
  return chartersOpen(state) && progress >= 1 && depth >= 2 && depth < FINAL_DEPTH;
}

// New drafts. Which kinds they are changes what the player can get, so that comes from the stream
// for rules. The jokes on them come from the stream for words.
export function drawCharters(state: GameState): CharterOffer {
  const kinds: CharterId[] = [...CHARTER_IDS];
  const picked: CharterId[] = [];
  while (picked.length < CHARTER_OPTIONS && kinds.length > 0) {
    picked.push(...kinds.splice(Math.floor(nextRandom(state) * kinds.length), 1));
  }
  return {
    options: picked.map((kind): CharterOption => ({ kind, text: charterText(state, kind) })),
    at: state.time,
    wary: state.recursion.wary,
  };
}

function clear(state: GameState): void {
  state.recursion.charter.offer = null;
  state.recursion.charter.waited = 0;
}

// The player signs one of the drafts, by its place in the list, and the next layer starts with it.
//
// The time that the drafts lay there is not lost. The new layer does its work twice for as long
// as the drafts lay there. Reading the cards must not cost more than a good choice brings in, or
// the best way to play is to sign the first one without looking.
//
// It is given back as time and not as a share of the layer worked out here, because any number
// worked out in this instant would move with the sliders of this instant.
export function signCharter(state: GameState, index: number): void {
  const { recursion } = state;
  const offer = recursion.charter.offer;
  const option = offer?.options[index];
  if (offer === null || option === undefined) {
    return;
  }
  const { waited } = recursion.charter;
  clear(state);
  state.stats.chartersSigned += 1;
  descend(state, false, option.kind, offer.wary);
  recursion.charter.owed = waited;
}

// What the stack does at a wall that it goes through by itself. It runs with the player there, in
// a hidden tab, and for the first part of time away, like the rest of the stack.
//
// With the player there, the drafts wait CHARTER_WAIT_SECONDS for a signature, and then the layer
// starts without a charter, and the wait is lost. With nobody there, the same happens once: the
// rule from before the charters is that the stack goes down one layer at the most while nobody
// looks. At the next wall the drafts wait for the player for as long as it takes, and the clock
// starts when they are back. So time away is the same as sitting there and not signing, and never
// better than that.
export function runCharters(state: GameState, dt: number, presence: Presence): void {
  const { recursion } = state;
  const { charter } = recursion;
  if (!atCharterWall(state)) {
    // A wall that is gone, or a studio that does not ship itself any more, has nothing to sign.
    if (charter.offer !== null) {
      clear(state);
    }
    return;
  }
  if (charter.offer === null) {
    charter.offer = drawCharters(state);
    charter.waited = 0;
  }
  const seen = presence === "player";
  if (!seen && recursion.unseenDescents >= UNSEEN_DESCENTS_MAX) {
    charter.waited = 0;
    return;
  }
  charter.waited += dt;
  if (charter.waited >= CHARTER_WAIT_SECONDS) {
    clear(state);
    state.stats.chartersUnsigned += 1;
    descend(state, false);
    addLog(state, charterUnsignedLine(state, recursion.depth));
    recursion.unseenDescents += seen ? 0 : 1;
  }
}

// One thing a charter does, in a number that the card can show.
export interface CharterEffect {
  what:
    | "engagement"
    | "boredom"
    | "cost"
    | "work"
    | "progress"
    | "wary"
    | "skill"
    | "compute"
    | "idlers";
  // Is this one good for the player? For the UI, to color it.
  good: boolean;
  // engagement, boredom, cost, work: a multiplier for as long as the layer lasts, like 1.3. A
  //   boredom of 0 means that nobody goes idle.
  // progress: the share of the layer that is done when it starts, from 0 to 1.
  // wary, skill: how well the crowd plays right after, next to one that saw nothing or one that
  //   is fully trained. 0.9 is 10% worse. These are the numbers of idlerChoice().
  // compute: the compute that is paid into the bank at once.
  // idlers: the idle processes that come back to play.
  value: number;
  // For wary and skill: the same number as it is now. Null for the rest.
  now: number | null;
}

const effect = (
  what: CharterEffect["what"],
  good: boolean,
  value: number,
  now: number | null = null,
): CharterEffect => ({ what, good, value, now });

// Everything this charter would do if it were signed right now. Nothing in here moves when a
// slider or a switch is flicked: the compute goes by all that is made, and the rest by the crowd
// as it is. A test flicks each control.
export function charterEffects(
  state: GameState,
  kind: CharterId,
  derived: Derived = derive(state),
): CharterEffect[] {
  const def = CHARTERS[kind];
  const { recursion } = state;
  const effects: CharterEffect[] = [];
  if (def.engagementMult !== 1) {
    effects.push(effect("engagement", def.engagementMult > 1, def.engagementMult));
  }
  if (def.startProgress > 0) {
    effects.push(effect("progress", true, def.startProgress));
  }
  if (def.computeSeconds > 0) {
    effects.push(effect("compute", true, charterCompute(state, def.computeSeconds, derived)));
  }
  if (def.wakesIdlers) {
    effects.push(effect("idlers", true, recursion.idlers));
  }
  if (def.skillGain > 0) {
    const skill = recursion.skill + (1 - recursion.skill) * def.skillGain;
    effects.push(
      effect(
        "skill",
        true,
        skillMult({ ...state, recursion: { ...recursion, skill } }),
        skillMult(state),
      ),
    );
  }
  if (def.waryAdd !== 0 || def.waryKept !== 1) {
    const after = waryAfterCharter(recursion.wary, def, recursion.charter.offer?.wary);
    effects.push(
      effect("wary", after <= recursion.wary, waryMult(after), waryMult(recursion.wary)),
    );
  }
  if (def.boredomMult !== 1 || !def.novelty) {
    effects.push(effect("boredom", def.boredomMult < 1, def.boredomMult));
  }
  if (def.costMult !== 1) {
    effects.push(effect("cost", def.costMult < 1, def.costMult));
  }
  if (def.workMult !== 1) {
    effects.push(effect("work", def.workMult < 1, def.workMult));
  }
  return effects;
}

export interface CharterOptionInfo extends CharterOption {
  index: number;
  name: string;
  description: string;
  effects: CharterEffect[];
  // Does the layer start with no time in which it is new to them? Then they get bored from the
  // first second. It goes with the "boredom" effect.
  tiredFromStart: boolean;
}

// Everything the screen needs to show charters.
export interface CharterInfo {
  // False until the studios ship themselves. Then there is nothing to show.
  open: boolean;
  // The depth that the drafts are for, or null while nothing waits for a signature.
  forDepth: number | null;
  // Empty while nothing waits.
  options: CharterOptionInfo[];
  // Seconds until the Generator sends a blank page down. Null while nothing waits.
  unsignedIn: number | null;
  waitSeconds: number;
  // The charter of the layer that is being played: its kind and name, or null for a plain layer.
  current: { kind: CharterId; name: string; description: string } | null;
  // Seconds for which the layer still does its work twice, to give back the time that its
  // drafts lay on the table. 0 when there is nothing to give back.
  catchingUp: number;
  // What the cards are read against. All of these are the stack as it is right now.
  // How long the deepest layer took to get to its wall, in seconds. While it is not there yet,
  // how long it has been going.
  lastLayerSeconds: number;
  // The share of all processes that sit idle, from 0 to 1, and what bringing them back costs.
  idleShare: number;
  backCost: number;
  compute: number;
  // How well the crowd plays for what it has seen and for how well it is trained. 1 is the best.
  play: number;
  trained: number;
  // The share of the playing processes that go idle each minute right now.
  boredPerMinute: number;
  // From 1 for a layer that is new to them down to 0.
  novelty: number;
}

export function charterInfo(state: GameState, derived: Derived = derive(state)): CharterInfo {
  const { recursion } = state;
  const open = chartersOpen(state);
  const { waited } = recursion.charter;
  // Drafts that are left over from a game that has ended are not for anyone to sign.
  const offer = open ? recursion.charter.offer : null;
  const now = charterNow(state);
  const kind = recursion.layers.at(-1)?.charter ?? "";
  return {
    open,
    forDepth: offer === null ? null : recursion.depth + 1,
    options: (offer?.options ?? []).map((option, index) => ({
      ...option,
      index,
      name: CHARTERS[option.kind].name,
      description: CHARTERS[option.kind].description,
      effects: charterEffects(state, option.kind, derived),
      tiredFromStart: !CHARTERS[option.kind].novelty,
    })),
    unsignedIn: offer === null ? null : Math.max(0, CHARTER_WAIT_SECONDS - waited),
    waitSeconds: CHARTER_WAIT_SECONDS,
    current:
      now === undefined || kind === ""
        ? null
        : { kind, name: now.name, description: now.description },
    catchingUp: open ? recursion.charter.owed : 0,
    lastLayerSeconds: lastLayerSeconds(state),
    idleShare: idleShare(state),
    backCost: reengageCost(state, derived),
    compute: state.resources.compute,
    play: waryMult(recursion.wary),
    trained: skillMult(state),
    boredPerMinute: boredomRate(state, derived) * 60,
    novelty: novelty(state),
  };
}

// How long the deepest layer has been going, up to the moment it hit its wall if it has. The drafts
// are read against this: a charter for a layer that will be over in a minute is another thing
// than one for a layer that takes five. The drafts are made in the tick in which the wall is hit.
export function lastLayerSeconds(state: GameState): number {
  const { depthAt, charter } = state.recursion;
  return Math.max(0, (charter.offer?.at ?? state.time) - depthAt);
}
