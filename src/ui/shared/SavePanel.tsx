import { useRef, useState } from "preact/hooks";
import type { PanelProps } from "../types";

export function SavePanel({ game }: PanelProps) {
  const [text, setText] = useState("");
  const [message, setMessage] = useState("");
  const status = useRef<HTMLParagraphElement>(null);
  const brokenSave = game.brokenSave();

  const exportSave = () => {
    setText(game.exportSave());
    setMessage("Copy the text and keep it somewhere safe.");
  };
  const importSave = () => {
    if (window.confirm("Replace your game with this save? This can't be undone.")) {
      // If it works, this whole panel is drawn again for the new game.
      setMessage(game.importSave(text.trim()) ?? "");
    }
  };
  const hardReset = () => {
    if (window.confirm("Delete your save and start again? This can't be undone.")) {
      game.hardReset();
    }
  };

  const discardBroken = () => {
    if (window.confirm("Throw away the save that would not load? This can't be undone.")) {
      game.discardBrokenSave();
      setMessage("The save that would not load is gone.");
      // The button that had the focus is about to go away.
      status.current?.focus();
    }
  };

  return (
    <details class="panel save-panel">
      <summary>Save</summary>
      <p>The game saves itself every 30 seconds and when you leave the page.</p>
      <textarea
        aria-label="Save text"
        rows={4}
        spellcheck={false}
        value={text}
        onInput={(event) => setText(event.currentTarget.value)}
      />
      <div class="buttons">
        <button type="button" onClick={exportSave}>
          Export
        </button>
        <button type="button" disabled={text.trim() === ""} onClick={importSave}>
          Import
        </button>
        <button type="button" onClick={hardReset}>
          Start again
        </button>
        {brokenSave !== null && (
          <>
            <button
              type="button"
              onClick={() => {
                setText(brokenSave);
                setMessage(
                  "This is the save that would not load. Copy it and keep it somewhere safe.",
                );
              }}
            >
              Show the save that would not load
            </button>
            <button type="button" onClick={discardBroken}>
              Throw it away
            </button>
          </>
        )}
      </div>
      <p role="status" ref={status} tabIndex={-1}>
        {message}
      </p>
    </details>
  );
}
