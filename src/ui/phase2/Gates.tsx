import { useRef, useState } from "preact/hooks";
import type { GateDef } from "../../sim/content/gates";
import type { GateInfo } from "../../sim/gates";
import { recommendedResearch } from "../../sim/purchases";
import { DONE_MS, ProjectButton } from "../phase1/ResearchPanel";
import type { PanelProps } from "../types";

// What the Generator does for people by now, or null while it does nothing for them.
export function runsText({ gates }: GateInfo): string | null {
  const jobs = gates.filter(({ built }) => built).map(({ def }) => def.job);
  const last = jobs.pop();
  if (last === undefined) {
    return null;
  }
  const list = jobs.length > 0 ? `${jobs.join(", ")} and ${last}` : last;
  return `The Generator runs ${list} now.`;
}

function Done({ def }: { def: GateDef }) {
  return (
    <div class="project project-done">
      <span class="project-name">{def.name}</span>
      <span class="project-cost">done</span>
      <span class="project-text">{def.built}</span>
    </div>
  );
}

// What holds the meter, and what the Generator would do about it. There is always something in
// here, and it is always as high, so that the page below it stands still.
export function GateSlot({ info, ...props }: PanelProps & { info: GateInfo }) {
  const { state } = props;
  // The next offer comes the moment this one is built, in the same place. So what was built stays
  // for a moment, or a second click would buy the next one too.
  const [justBuilt, setJustBuilt] = useState<string | null>(null);
  const slot = useRef<HTMLDivElement>(null);
  const finish = (id: string) => {
    setJustBuilt(id);
    // It waits a little longer under a pointer, but not for good: the next offer is the only one
    // there is, and a touch screen can say that it hovers until the next tap somewhere else.
    let waits = 3;
    const clear = () => {
      if (waits > 0 && slot.current?.matches(":hover")) {
        waits -= 1;
        setTimeout(clear, 1000);
      } else {
        setJustBuilt(null);
      }
    };
    setTimeout(clear, DONE_MS);
  };

  const { next } = info;
  const runs = runsText(info);
  const built = info.gates.findLast((gate) => gate.built)?.def;
  const offer = justBuilt === null && next?.offered ? next.def : undefined;
  return (
    <div class="gates">
      <div class="gate-slot" ref={slot}>
        <p>
          {next === null ? (
            <b>Nothing holds people back now.</b>
          ) : (
            <>
              <b>People can play up to {Math.round(info.level * 100)}%.</b> {next.def.why}
            </>
          )}
          {runs !== null && <span class="muted"> {runs}</span>}
        </p>
        {offer !== undefined ? (
          <ProjectButton
            key={offer.id}
            {...props}
            def={offer}
            hotkey={undefined}
            describedBy={undefined}
            onDone={() => finish(offer.id)}
            recommended={recommendedResearch(state) === offer.id}
          />
        ) : (
          built !== undefined && <Done def={built} />
        )}
      </div>
    </div>
  );
}
