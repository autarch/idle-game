export function Stars({ count }: { count: number }) {
  return (
    <span class="stars" role="img" aria-label={`${count} of 5 stars`}>
      {"★".repeat(count)}
      <span class="stars-empty">{"☆".repeat(5 - count)}</span>
    </span>
  );
}
