import type { GameState } from "../state";
import { type KeepsakeId, PRICE_TAGS_ID } from "./ids";

// Keepsakes. A player who ships the game starts the next run with one thing from the last studio,
// which they pick from a few. Each one changes how the garage is played, and each has a price.
// A run offers the ones that were not picked before, so the third run is not the second again.

// How many are on the card at the most.
export const KEEPSAKE_OPTIONS = 3;

export interface KeepsakeDef {
  name: string;
  // What it is, in the voice of the log.
  description: string;
  // What it does, in plain words, one line each. The first ones are good and the last one is the
  // price.
  effects: readonly string[];
  // Research that is done from the first second. It is not paid for, and its own line is not
  // logged.
  research: readonly string[];
  // Staff who are there from the first second, by id.
  staff: Readonly<Record<string, number>>;
  // What people hold against the studio from the first second. It fades like any grudge.
  grudge: number;
  // What the log says when the player picks it.
  log: string;
  // What the studio one layer up has in its file about it.
  file: string;
}

// The programmers who come along have a history with the player.
export const TEAM_SIZE = 2;
export const TEAM_GRUDGE = 20;
// The studio above still pays them for this long. After that the bill is the player's.
export const TEAM_PAID_SECONDS = 240;
export const TEAM_BILL_LINE =
  "The studio above stops paying your two programmers. They turn their chairs around and look at you.";

export const KEEPSAKES: Readonly<Record<KeepsakeId, KeepsakeDef>> = {
  // The garage with staff in it. They write far more than a hand can click, and for the first
  // minutes somebody else pays them. Then the bill comes, and a studio that does not earn enough
  // by then has two people who work as much as they are paid. The player can also let them go.
  team: {
    name: "Two of your people",
    description:
      "Two programmers from the last studio. They found the garage by themselves. They brought their own chairs.",
    effects: [
      "You start with 2 programmers and the staff list. You can hire from the first day.",
      "The studio above pays them for the first 4 minutes.",
      "After that they are on your payroll, and they only work as much as they are paid.",
      "They told people about the last studio. Goodwill starts lower, for a while.",
    ],
    research: ["jobListing"],
    staff: { programmer: TEAM_SIZE },
    grudge: TEAM_GRUDGE,
    log: "Two of your people followed you down. They have chairs, and opinions about last time. Somebody up there still pays them. For now.",
    file: "Brought two members of staff along. Staff did not ask to come.",
  },
  // Money from the first player on, and a dial to get wrong before there is a second game.
  prices: {
    name: "The price list",
    description:
      "One sheet of paper with a price on everything. The greed dial was stuck to the back of it.",
    effects: [
      "Price tags are done before you start. The greed slider is there from the first game.",
      "Price psychology is done too: players put up with 20% more greed.",
      "Nobody has told you yet where to set the slider. Players will.",
    ],
    research: [PRICE_TAGS_ID, "pricePsychology"],
    staff: {},
    grudge: 0,
    log: "The price list came with you. Every price on it ends in .99. The dial marked GREED still goes to 100.",
    file: "Brought a price list along. It was the first thing they unpacked.",
  },
  // Free cash from the first second, every two minutes. A studio that has it can't take the
  // pledge, so this run is not a clean one whatever the player meant to do.
  trick: {
    name: "One trick",
    description:
      "The daily bonus, in a box. It works without a game around it. That should worry somebody.",
    effects: [
      "The daily login bonus is built before you start. The first one is ready now.",
      "It costs goodwill, as it always did.",
      "You can't take the pledge in this run. It can't be put back in the box.",
    ],
    research: ["dailyBonus"],
    staff: {},
    grudge: 0,
    log: "You kept one trick. The daily bonus is already blinking. A day is still two minutes.",
    file: "Brought one dark pattern along, out of all the things they could have kept.",
  },
};

// How much of the research that is done came with the keepsake, and was not bought in this run.
export function keepsakeResearch(state: GameState): number {
  const { keepsake } = state.legacy;
  return keepsake === "" ? 0 : KEEPSAKES[keepsake].research.length;
}

// The card. The screen shows these above the options.
export const KEEPSAKE_TITLE = "Keep one thing";
export const KEEPSAKE_PROMPT =
  "Everything else stayed up there. Pick before your first game ships, or travel light.";
// What the log says when the first game ships and nothing was picked.
export const KEEPSAKE_NONE_LINE =
  "You kept nothing from the last studio. The garage does not mind. It is a garage.";
