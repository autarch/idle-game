import { useEffect, useId, useLayoutEffect, useRef, useState } from "preact/hooks";
import { type Factor, type TopLine, topLine } from "../../sim/breakdown";
import type { TopLineId } from "../../sim/content/topLine";
import { totalPlayers } from "../../sim/rates";
import type { GameState } from "../../sim/state";
import { formatNumber, formatRate, formatSigned } from "../format";
import type { PanelProps } from "../types";

// Long enough to move the pointer from the "?" to the card without losing it.
const LEAVE_MS = 200;
// The least room between the card and the edge of the window.
const EDGE_PX = 8;

interface OpenTip {
  id: TopLineId;
  // Pinned by a click or a tap. One that only follows the pointer or the focus leaves with it.
  pinned: boolean;
}

export interface Tips {
  open: OpenTip | null;
  show: (id: TopLineId) => void;
  toggle: (id: TopLineId) => void;
  leave: (id: TopLineId) => void;
  close: () => void;
}

// Shared by all the numbers that sit next to each other, so that only one of them is open.
export function useTips(): Tips {
  const [open, setOpen] = useState<OpenTip | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const change = (to: (old: OpenTip | null) => OpenTip | null) => {
    clearTimeout(timer.current);
    setOpen(to);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    open,
    show: (id) => change((old) => (old?.id === id ? old : { id, pinned: false })),
    toggle: (id) => change((old) => (old?.id === id && old.pinned ? null : { id, pinned: true })),
    leave: (id) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(
        () => setOpen((old) => (old?.id === id && !old.pinned ? null : old)),
        LEAVE_MS,
      );
    },
    close: () => change(() => null),
  };
}

// The same for the factors and the total, or the sum would look wrong.
const LEVEL_DIGITS = 1;

// Three digits that say something, so that a player who checks the sum gets the same answer.
function formatFactor(state: GameState, value: number): string {
  return Math.abs(value) < 100 ? value.toPrecision(3) : formatNumber(state, value);
}

// These two count heads. Everything else that is added is already so much per second.
const isHeadCount = (line: TopLine, { id }: Factor) =>
  (line.id === "cash" && id === "players") || id === "processes";

function factorLabel(state: GameState, line: TopLine, factor: Factor): string {
  // The number next to it is data and not people, and it grows more slowly than they do.
  return line.id === "data" && factor.id === "players"
    ? `From ${formatNumber(state, totalPlayers(state))} players`
    : factor.label;
}

function factorText(state: GameState, line: TopLine, factor: Factor): string {
  const { op, value } = factor;
  const unit = line.id === "cash" ? "$" : "";
  if (op === "times") {
    return `x${factor.id === "cashPerPlayer" ? unit : ""}${formatFactor(state, value)}`;
  }
  if (line.unit === "level") {
    return formatSigned(value, LEVEL_DIGITS);
  }
  return isHeadCount(line, factor) ? formatNumber(state, value) : formatRate(state, value, unit);
}

// A factor can be too close to nothing to see, and a line that says "x1.00" explains nothing. The
// cash of one player stays, since "x$1.00" is a price.
function saysSomething(state: GameState, line: TopLine, factor: Factor): boolean {
  if (factor.id === "cashPerPlayer") {
    return true;
  }
  const shown = Number(factorText(state, line, factor).replace(/[^\d.]/g, ""));
  return shown !== (factor.op === "times" ? 1 : 0);
}

function totalText(state: GameState, line: TopLine): string {
  return line.unit === "level"
    ? line.rate.toFixed(LEVEL_DIGITS)
    : formatRate(state, line.rate, line.id === "cash" ? "$" : "");
}

interface Props extends PanelProps {
  id: TopLineId;
  // The whole name, also when the page has squeezed it. The card is there to explain the number.
  name: string;
  tips: Tips;
}

// The "?" next to a number at the top of the page, and the card that it opens. The card hangs below
// the closest `.tip-below`, so it can never cover the number. The parent must be `.tip-anchor`.
export function TopLineTip({ state, derived, id, name, tips }: Props) {
  const line = topLine(state, id, derived);
  const isOpen = tips.open?.id === id;
  const wrap = useRef<HTMLSpanElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const cardId = useId();
  const { close } = tips;

  const place = () => {
    const anchor = wrap.current?.closest(".tip-anchor");
    const below = wrap.current?.closest(".tip-below");
    if (!card.current || !anchor || !below) {
      return;
    }
    const at = anchor.getBoundingClientRect();
    // Not innerWidth, which counts the scroll bar.
    const room = document.documentElement.clientWidth - EDGE_PX - card.current.offsetWidth;
    const left = Math.max(EDGE_PX, Math.min(at.left, room));
    // From the anchor and not from the window, so that it stays in place while the page scrolls.
    card.current.style.left = `${left - at.left}px`;
    card.current.style.top = `${below.getBoundingClientRect().bottom - at.top + 4}px`;
  };
  // After each draw, since a growing number can change the size of the card and of the bar.
  useLayoutEffect(place);

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    const press = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
      }
    };
    const tap = (event: PointerEvent) => {
      if (event.target instanceof Node && !wrap.current?.contains(event.target)) {
        close();
      }
    };
    document.addEventListener("keydown", press);
    document.addEventListener("pointerdown", tap);
    window.addEventListener("resize", place);
    return () => {
      document.removeEventListener("keydown", press);
      document.removeEventListener("pointerdown", tap);
      window.removeEventListener("resize", place);
    };
  }, [isOpen]);

  if (line === undefined) {
    return null;
  }
  const factors = line.factors.filter((factor) => saysSomething(state, line, factor));
  // The button does for the keyboard what the span does for the pointer.
  return (
    <span
      class="tip"
      ref={wrap}
      onPointerEnter={(event) => {
        // A finger also enters and leaves. Its tap comes as a click.
        if (event.pointerType === "mouse") {
          tips.show(id);
        }
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") {
          tips.leave(id);
        }
      }}
    >
      <button
        type="button"
        class="tip-button"
        aria-label={`About ${name}`}
        aria-expanded={isOpen}
        aria-describedby={isOpen ? cardId : undefined}
        onClick={() => tips.toggle(id)}
        onFocus={(event) => {
          // A click or a tap also gives focus, and must not count twice.
          if (event.currentTarget.matches(":focus-visible")) {
            tips.show(id);
          }
        }}
        onBlur={(event) => {
          // Without a next element it was a click on nothing or another window, which `tap` handles.
          if (event.relatedTarget !== null) {
            close();
          }
        }}
      >
        ?
      </button>
      {isOpen && (
        <div class="tip-card" id={cardId} ref={card}>
          <p class="tip-name">{name}</p>
          <p>{line.about}</p>
          {factors.length === 0 ? (
            <p class="muted">Nothing changes it right now.</p>
          ) : (
            <table>
              <tbody>
                {factors.map((factor) => (
                  <tr key={factor.id}>
                    <th scope="row">{factorLabel(state, line, factor)}</th>
                    <td>{factorText(state, line, factor)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">{line.unit === "level" ? "Heading for" : "Total"}</th>
                  <td>{totalText(state, line)}</td>
                </tr>
              </tfoot>
            </table>
          )}
        </div>
      )}
    </span>
  );
}
