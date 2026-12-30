import { DARK_PATTERN_IDS, PLATFORM_DARK_PATTERN_IDS } from "../../sim/content/ids";

const DARK_IDS: ReadonlySet<string> = new Set([...DARK_PATTERN_IDS, ...PLATFORM_DARK_PATTERN_IDS]);

export const isDarkPattern = (id: string) => DARK_IDS.has(id);

export const DARK_MEANING =
  "Dark patterns earn more, but players like you less, and the same thing will be done to your " +
  "own screen. Buying one rules out the Fair play pledge.";

// Marks research that is a dark pattern, and draws nothing for any other. It is words in a box, since
// it has to work before the player has invented color.
export function DarkTag({ id }: { id: string }) {
  return isDarkPattern(id) ? (
    <>
      {" "}
      <span class="dark-tag" title={DARK_MEANING}>
        dark pattern
      </span>
    </>
  ) : null;
}
