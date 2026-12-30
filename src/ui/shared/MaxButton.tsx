import type { RepeatableDef } from "../../sim/content/types";
import { maxAffordable } from "../../sim/purchases";
import { formatCost } from "../format";
import type { AppProps } from "../types";
import { CommandButton } from "./CommandButton";

// With fewer than this, the button for one does the same.
const LEAST = 2;

interface Props extends AppProps {
  def: RepeatableDef;
  verb: string;
}

// Buys as many as the player can pay for. It stays in its place when that is none or one, or the
// button for one would move around under the pointer.
export function MaxButton({ state, game, def, verb }: Props) {
  const { count, cost } = maxAffordable(state, def.id);
  const some = count >= LEAST;
  const price = formatCost(state, cost);
  return (
    <CommandButton
      state={state}
      game={game}
      // The sim refuses 0, and that is what disables the button.
      command={{ type: "buyRepeatable", id: def.id, count: some ? count : 0 }}
      class="buy buy-max"
      label={
        some
          ? `${verb} max: ${count} ${def.name}, ${price}`
          : `${verb} max: ${def.name}. You can't buy two right now.`
      }
    >
      {some ? `Max x${count}` : "Max"}
      {some && <small>{price}</small>}
    </CommandButton>
  );
}
