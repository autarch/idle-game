import { useRef, useState } from "preact/hooks";
import { formatNumber } from "../format";
import { reachedAt } from "../milestoneTime";
import type { AppProps } from "../types";

interface Lesson {
  // Seconds after the research.
  from: number;
  title: string;
  text: (clicks: string) => string;
  praise: string;
  dismiss: string;
}

// The joke is that it shows up about 20 minutes and a thousand clicks too late, and keeps checking
// that the player got it.
const LESSONS: readonly Lesson[] = [
  {
    from: 2,
    title: "Lesson 1: The button",
    text: (clicks) =>
      `This is a button. You have pressed it ${clicks} times. Can you press it once?`,
    praise: "You did it! That is one. You are a natural.",
    dismiss: "I know what a button is",
  },
  {
    from: 110,
    title: "Lesson 2: The button, again",
    text: () => "Remember the button? It is still here. We were worried you would forget.",
    praise: "Wonderful. Some people never get this far.",
    dismiss: "Please stop",
  },
  {
    from: 330,
    title: "Final exam",
    text: () => "Point at the button. Take your time. There is only one question.",
    praise: "Correct! You passed. Your certificate was lost in the mail.",
    dismiss: "I would like to graduate",
  },
];
const LESSON_SECONDS = 60;

export function Tutorial({ state }: AppProps) {
  const [dismissed, setDismissed] = useState<number | null>(null);
  const since = state.time - reachedAt(state, "tutorialOn");
  const index = LESSONS.findIndex(({ from }) => since >= from && since < from + LESSON_SECONDS);
  const lesson = LESSONS[index];
  const started = useRef({ index: -1, clicks: 0 });
  if (started.current.index !== index) {
    started.current = { index, clicks: state.stats.clicks };
  }
  if (lesson === undefined || dismissed === index) {
    return null;
  }
  const { clicks } = started.current;
  return (
    <div class="tutorial" role="note">
      <span class="tutorial-arrow" aria-hidden="true" />
      <b>{lesson.title}</b>
      <p>
        {state.stats.clicks > clicks ? lesson.praise : lesson.text(formatNumber(state, clicks))}
      </p>
      <button type="button" onClick={() => setDismissed(index)}>
        {lesson.dismiss}
      </button>
    </div>
  );
}
