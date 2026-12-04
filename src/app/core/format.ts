/** Display formatting for the French interface (no locale data needed, deterministic). */
export function groupThousands(value: number): string {
  return String(Math.trunc(value)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatDecimal(value: number, decimals: number): string {
  return value.toFixed(decimals).replace('.', ',');
}

export function formatBytes(bytes: number): string {
  return `${Math.round(bytes / 1_000_000)} Mo`;
}

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Collapses repeated spaces of the official text for display (the text itself is unchanged). */
export function tidy(text: string): string {
  return text.replace(/[ \t]+/g, ' ').replace(/ ([,.])/g, '$1').trim();
}
