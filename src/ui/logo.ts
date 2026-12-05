/** SVG-логотип: фирменный знак из трёх треугольников + слово VANIA. */

export function markSvg(cls = 'mark'): string {
  return `
<svg class="${cls}" viewBox="-78 -90 156 180" aria-hidden="true">
  <g fill="#ffffff" stroke="#0b0b14" stroke-width="5" stroke-linejoin="round">
    <polygon points="25,-86.6 -25,0 75,0"/>
    <polygon points="-25,0 75,0 25,86.6"/>
    <polygon points="-25,0 -75,86.6 25,86.6"/>
  </g>
</svg>`;
}

export function logoHtml(): string {
  return `<div class="logo">${markSvg()}<span class="word">VANIA</span></div>`;
}
