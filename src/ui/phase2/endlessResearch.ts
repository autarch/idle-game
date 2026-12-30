// Projects that are not in the game. They fill the research list after the infinite scroll research,
// and there is always another one.
const ADJECTIVES = ["Faster", "Second", "Quiet", "Seasonal", "Reverse", "Deluxe", "Mandatory"];
const THINGS = [
  "buttons",
  "tabs",
  "scrolling",
  "numbers",
  "slugs",
  "bars",
  "loading screens",
  "menus",
  "meetings",
  "settings",
  "clouds",
];
const PITCHES = [
  "You were going to stop here. There is one more.",
  "Like the last one, but further down.",
  "Studies show that you are still scrolling.",
  "Does nothing yet. Keep going.",
  "This one is only here to hold up the next one.",
  "Your thumb is doing very well.",
  "There was a bottom once. People did not like it.",
  "Remember what you came here for? No? Good.",
];

export interface EndlessProject {
  name: string;
  pitch: string;
}

// The lengths of the lists share no factor, so it takes 616 projects before one comes back.
export function endlessProject(index: number): EndlessProject {
  const pick = (list: readonly string[]) => list[index % list.length] ?? "";
  return { name: `${pick(ADJECTIVES)} ${pick(THINGS)}`, pitch: pick(PITCHES) };
}
