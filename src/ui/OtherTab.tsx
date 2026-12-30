// Two tabs would overwrite each other's save, so only the newest one keeps running.
export function OtherTab({ onTakeOver }: { onTakeOver: () => void }) {
  return (
    <div class="app">
      <main class="other-tab">
        <h1>The game is open in another tab</h1>
        <p>This tab has stopped, so that the two do not overwrite each other's save.</p>
        <button type="button" onClick={onTakeOver}>
          Play here instead
        </button>
      </main>
    </div>
  );
}
