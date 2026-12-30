import { useEffect, useRef, useState } from "preact/hooks";
import type { OneOffDef } from "../../sim/content/types";
import type { GameState } from "../../sim/state";
import { formatCost } from "../format";
import { DarkTag } from "../shared/DarkTag";
import { NewTag } from "../shared/NewTag";
import { endlessProject } from "./endlessResearch";

const ROADMAP_LENGTH = 5;
const PAGE = 8;
// More than this would make the page slow, and nobody has ever been this far down.
const LONGEST = 2000;

export function Roadmap({ state, coming }: { state: GameState; coming: readonly OneOffDef[] }) {
  return (
    <div class="roadmap">
      <h3>
        <span>
          Roadmap
          <NewTag state={state} since="roadmapOn" />
        </span>
        <span class="heading-note">subject to change</span>
      </h3>
      {coming.length === 0 && <p class="muted">You have reached the end of the plan.</p>}
      <ol>
        {coming.slice(0, ROADMAP_LENGTH).map(({ id, name, cost }) => (
          <li key={id}>
            <span>
              {name}
              <DarkTag id={id} />
            </span>
            <span class="muted">{formatCost(state, cost)}</span>
          </li>
        ))}
      </ol>
      {coming.length > ROADMAP_LENGTH && (
        <p class="muted">And {coming.length - ROADMAP_LENGTH} more. Someday.</p>
      )}
    </div>
  );
}

// Grows whenever its end comes into view, which is the whole joke.
export function EndlessResearch({ state }: { state: GameState }) {
  const [length, setLength] = useState(PAGE);
  const end = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const element = end.current;
    if (element === null) {
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        setLength((old) => Math.min(LONGEST, old + PAGE));
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
    // Watching it again after each page also covers the case where one page does not fill the view.
  }, [length]);
  return (
    <div class="endless">
      <h3>
        <span>
          You may also like
          <NewTag state={state} since="infiniteScrollOn" />
        </span>
      </h3>
      <ul>
        {Array.from({ length }, (_, index) => {
          const { name, pitch } = endlessProject(index);
          return (
            <li key={index}>
              <b>{name}</b>
              <span class="muted">{pitch}</span>
            </li>
          );
        })}
      </ul>
      <p ref={end} class="muted">
        {length < LONGEST ? "Loading more..." : "Fine. This is the bottom. Tell nobody."}
      </p>
    </div>
  );
}
