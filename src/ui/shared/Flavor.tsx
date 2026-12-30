// The joke that comes after what a thing does. It is quieter than the effect, so that the effect is
// what gets read first.
export function Flavor({ text }: { text: string | undefined }) {
  return text === undefined ? null : <span class="flavor"> {text}</span>;
}
