export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick<T>(arr: readonly T[], exclude?: Set<number>): number {
  if (arr.length === 1) return 0;
  let i = Math.floor(Math.random() * arr.length);
  for (let n = 0; n < 24 && exclude?.has(i); n++) i = Math.floor(Math.random() * arr.length);
  return i;
}

export function wait(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls?: string,
  html?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (html !== undefined) node.innerHTML = html;
  return node;
}

export function starsHtml(n: number, total = 3): string {
  let out = '';
  for (let i = 0; i < total; i++) out += `<span class="${i < n ? 'on' : ''}">★</span>`;
  return out;
}

/** Соотношение результатов → звёзды (0..3). */
export function ratioToStars(ratio: number): number {
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.65) return 2;
  if (ratio >= 0.35) return 1;
  return 0;
}
