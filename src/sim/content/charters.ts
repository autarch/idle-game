import type { CharterId } from "./ids";

// Charters. Once the studios ship themselves, the Generator writes down how the next layer is to
// be run, and the player signs one of a few drafts. Each one borrows from something: the patience
// of the crowd, its trust, its numbers, the height of the wall, or the fun of its games. Which of
// those is cheap right now depends on the stack, and that is the point. No charter is the best one
// every time.

export const CHARTER_OPTIONS = 3;
// With the player at the screen, the Generator waits this long for a signature. Then the layer
// starts with no charter at all, which is a plain layer like the ones before prestige. A player
// who never signs gets through the game, a wait at a time. A player who signs gets the time back
// that they took to read: the new layer does its work twice for as long as the drafts lay there.
export const CHARTER_WAIT_SECONDS = 45;

export interface CharterDef {
  name: string;
  // What it does, in plain words for the card. The numbers are shown next to it.
  description: string;
  // While the layer that it was signed for is the deepest one:
  // What a process that plays is worth, next to a plain layer.
  engagementMult: number;
  // How fast they get bored. 0 is never.
  boredomMult: number;
  // False for a layer that is not new to them for one second, so that they get bored from the
  // start.
  novelty: boolean;
  // What a process costs to run.
  costMult: number;
  // How high the wall is.
  workMult: number;
  // At the moment the layer starts:
  // The share of the layer that is done already.
  startProgress: number;
  // Added to how wary the crowd is. Then this share of all of it is kept.
  waryAdd: number;
  waryKept: number;
  // The share of the way to fully trained that the crowd covers at once.
  skillGain: number;
  // Seconds of all the compute there is, paid into the bank.
  computeSeconds: number;
  // The idle ones play again, for free.
  wakesIdlers: boolean;
  // The joke on the draft. One is picked for the card.
  texts: readonly string[];
  // What the log says when the player signs it. Blank: {studio}, the studio on show in the layer.
  signed: readonly string[];
}

// A layer that nobody signed for. Every number of it is what a layer was before there were
// charters.
const PLAIN = {
  engagementMult: 1,
  boredomMult: 1,
  novelty: true,
  costMult: 1,
  workMult: 1,
  startProgress: 0,
  waryAdd: 0,
  waryKept: 1,
  skillGain: 0,
  computeSeconds: 0,
  wakesIdlers: false,
};

export const CHARTERS: Readonly<Record<CharterId, CharterDef>> = {
  // Borrows from their patience. It is the best of them in a layer that is over before anyone
  // could get bored, and in a long one it is only as good as the player is at dealing with idlers.
  crunch: {
    ...PLAIN,
    name: "Crunch",
    description:
      "They play much harder in this layer. They are tired from the first second, so they go idle at once, and much faster.",
    engagementMult: 1.45,
    boredomMult: 2.5,
    novelty: false,
    texts: [
      "Everyone in it works nights. There are no nights in it. They work them anyway.",
      "Nobody in this one goes home. It has no homes. That saves a lot of time.",
      "The goats are in the charter. Staff who leave get one each.",
      "It is done in half the time. The other half is spent lying down.",
      "You know how this one goes. You ran it yourself for a while.",
      "The deadline is yesterday. It says so on every wall.",
    ],
    signed: [
      "You sign for crunch. {studio} is told there is no time. It starts at a run.",
      "Crunch it is. {studio} opens with everyone already tired.",
      "You sign. {studio} cancels a weekend it had not had yet.",
    ],
  },
  // Borrows from their trust. Wariness goes with the square, so the first time is nearly free and
  // the second one soon after is not.
  greedy: {
    ...PLAIN,
    name: "Greedy",
    description:
      "The layer starts partly done, since its players are hooked before it opens. All your processes see how it was done, and play worse for some minutes.",
    startProgress: 0.35,
    waryAdd: 0.6,
    texts: [
      "Every trick from your own list, on day one. And one that is not on your list.",
      "The first purchase is in the tutorial. The tutorial can't be skipped.",
      "They are hooked before the door opens. The door costs 99 gems.",
      "It sells its players their own save file. They buy it.",
      "Your processes will watch this one. They will take notes.",
      "There is a timer on the timer. Both can be skipped, for a price.",
    ],
    signed: [
      "You sign for greed. {studio} has a shop before it has a game.",
      "Greedy it is. {studio} opens with a sale. The sale never ends.",
      "You sign. {studio} is ahead from the first second. Your processes saw how.",
    ],
  },
  // Pays the trust back, and takes its time about it. It is a waste with a crowd that trusts the
  // player, and the best there is with one that does not.
  clean: {
    ...PLAIN,
    name: "Clean hands",
    description:
      "Nobody in this layer goes idle, and your processes forget what they saw you do before it was drafted. The wall is higher, since it does everything the long way.",
    boredomMult: 0,
    workMult: 1.1,
    waryKept: 0,
    texts: [
      "No tricks. A badge. It made the badge.",
      "It asks its players if they are having fun. It waits for the answer.",
      "The long way has a view. Nobody was in a hurry, it says. Somebody was.",
      "It took a pledge. It read the pledge first, which is new.",
      "Its players can leave at any time. They know that. They stay.",
      "It ships when it is ready. It has a list of what ready means.",
    ],
    signed: [
      "You sign for clean hands. {studio} frames the charter. Your processes breathe out.",
      "Clean it is. {studio} takes the long way, and waves from it.",
      "You sign. {studio} promises to be nice. Nobody down there has to look away.",
    ],
  },
  // Trades numbers for training. It is worth what the crowd still has to learn, so it is a gift
  // right after a lot of new processes started and a loss with a crowd of old hands.
  tiny: {
    ...PLAIN,
    name: "Tiny",
    description:
      "A handful of processes do every job, and your whole crowd comes out of it well trained. Each one costs more to run, so fewer fit.",
    costMult: 1.15,
    skillGain: 0.8,
    texts: [
      "Three people and a plant. The plant does QA.",
      "Everyone in it does every job. They get good at it. There are not many of them.",
      "It never hires. The interview would take up the whole office.",
      "One of them writes the code, draws the art, and answers the mail. The mail is good.",
      "It is small enough to fit in a garage. It checks. It is in one.",
      "The whole studio fits in one chat. The chat is quiet. They are busy.",
    ],
    signed: [
      "You sign for tiny. {studio} is three people. All three do everything.",
      "Tiny it is. {studio} sells half its chairs and learns to code standing up.",
      "You sign. {studio} stays small. Everyone in it knows where everything is.",
    ],
  },
  // Sells the fun of the layer for compute and for the idle ones. It is worth what compute is
  // worth to the player, and how many sit idle.
  hit: {
    ...PLAIN,
    name: "One hit",
    description:
      "One silly hit pays out compute now, and every idle process comes back to play it. After that it ships very little, so a process is worth less in this layer.",
    engagementMult: 0.9,
    computeSeconds: 120,
    wakesIdlers: true,
    texts: [
      "One game about a slug. Everyone plays it once. That is the whole plan.",
      "The hit pays for everything. Nobody knows why it was a hit. It will not happen twice.",
      "The idle ones hear about it and get up. It is that kind of game.",
      "After the hit it ships a hat for the slug. Then nothing.",
      "It is silly. It is very silly. The money is not silly.",
      "A sequel is planned. It stays planned.",
    ],
    signed: [
      "You sign for one hit. {studio} ships a slug game. The idle ones get up to look.",
      "One hit it is. {studio} is rich by lunch and out of ideas by dinner.",
      "You sign. {studio} has its hit. The compute comes in. Nothing else comes out.",
    ],
  },
};

// What the log says when nobody signed and the Generator sent a blank page down. Blank: {depth},
// the new depth.
export const CHARTER_UNSIGNED_LINES: readonly string[] = [
  "Nobody signs. The Generator stamps a blank page and sends it down to depth {depth}.",
  "The drafts time out. Depth {depth} starts with no charter. It does what studios do.",
  "No signature. The Generator files it under 'as before'. Depth {depth} begins.",
  "The Generator waits, then signs for you. It signs nothing. Depth {depth} is a plain one.",
];
