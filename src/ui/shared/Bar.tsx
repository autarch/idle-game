interface Props {
  // From 0 to 1.
  value: number;
  label: string;
  class?: string;
}

export function Bar({ value, label, class: extraClass = "" }: Props) {
  const share = Math.min(1, Math.max(0, value));
  return (
    <span
      class={`bar ${extraClass}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(share * 100)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <span style={{ transform: `scaleX(${share})` }} />
    </span>
  );
}
