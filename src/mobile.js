// Phones and tablets: frame the room for the current orientation, forgive near-miss taps,
// and float a label over everything you can tap, since touch screens get no hover tips.

// The panel slides up from the bottom on portrait screens and in from the side everywhere else.
const sheetQuery = matchMedia("(max-width: 800px) and (orientation: portrait)");
export const usesSheet = () => sheetQuery.matches;
export const isPortrait = () => innerWidth / innerHeight < 0.8;
export const isShort = () => innerHeight <= 500;

// Vertical field of view. In portrait it widens so the whole room still fits across the screen at home.
export function fovFor(atHome) {
  const aspect = innerWidth / innerHeight;
  if (aspect < 0.8) return atHome ? Math.min(80, (2 * Math.atan(Math.tan((20 * Math.PI) / 180) / aspect) * 180) / Math.PI) : 60;
  return isShort() ? 34 : 30;
}

// How far to slide the picture so the object clears the open panel: sideways for a side panel, up for a sheet.
export function panelShift(panel) {
  if (usesSheet()) return { x: 0, y: innerHeight * 0.3 };
  return { x: Math.min(panel.offsetWidth, isShort() ? innerWidth : innerWidth * 0.34) / 2, y: 0 };
}

// Touch taps land a little off target, so if nothing is under the finger, look around it in two rings.
const RINGS = [14, 28].flatMap((r) => Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * r, Math.sin((i * Math.PI) / 4) * r]));
// maxRing limits how far to look: a finger squarely on open floor or wall shouldn't be pulled onto something 28px away.
export function pickNear(pick, e, maxRing = 28) {
  const hit = pick(e);
  if (hit || e.pointerType !== "touch") return hit;
  for (const [dx, dy] of RINGS) {
    if (Math.hypot(dx, dy) > maxRing + 0.5) break;
    const near = pick({ clientX: e.clientX + dx, clientY: e.clientY + dy });
    if (near) return near;
  }
  return null;
}

// A finger wobbles more than a mouse, so allow more movement before a tap counts as a drag.
export const tapSlop = (e) => (e.pointerType === "touch" ? 14 : 6);

/**
 * Labels over the room's objects, shown only on touch screens while you're looking at the whole room.
 * @param {{key: string, label: string, anchor: import("three").Vector3, offMenu?: boolean}[]} items  offMenu: not in the menu, so it must keep a dot
 * @param {(v: import("three").Vector3) => {x: number, y: number}} project
 * @param {(key: string) => void} onTap
 */
export function createHotspots(items, project, onTap) {
  const touch = matchMedia("(pointer: coarse)");
  const layer = document.createElement("div");
  layer.className = "hotspots";
  layer.setAttribute("aria-hidden", "true"); // the menu already lists every stop for keyboards and screen readers
  const buttons = items.map(({ key, label }) => {
    const b = document.createElement("button");
    b.type = "button"; b.tabIndex = -1; b.dataset.key = key;
    b.innerHTML = `<i></i><span>${label}</span>`;
    b.addEventListener("click", () => onTap(key));
    layer.append(b);
    return b;
  });
  document.body.append(layer);
  const widths = []; // label widths, measured on the first frame they're shown (the text never changes size)
  let sawTouch = touch.matches;
  addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") sawTouch = true; }, { capture: true, passive: true });

  return {
    update(show) {
      const on = show && sawTouch;
      layer.classList.toggle("show", on);
      if (!on) return;
      // First every dot, in priority order: one that would sit on another dot is left out (the menu still lists it).
      // Then labels, in the same order, only where they cover no other dot and no label already shown.
      const overlap = (r, q) => r.l < q.r && r.r > q.l && r.t < q.b && r.b > q.t;
      const spots = items.map((it, i) => {
        const p = project(it.anchor);
        if (!widths[i]) widths[i] = buttons[i].querySelector("span").offsetWidth;
        return { i, p, flip: p.x > innerWidth - 110, dot: { l: p.x - 12, r: p.x + 12, t: p.y - 12, b: p.y + 12 } };
      });
      const dots = [];
      // Things the menu doesn't list go first, so they always keep a dot.
      const byNeed = [...spots.filter((s) => items[s.i].offMenu), ...spots.filter((s) => !items[s.i].offMenu)];
      for (const s of byNeed) { s.hidden = dots.some((d) => overlap(s.dot, d.dot)); if (!s.hidden) dots.push(s); }
      dots.sort((a, b) => a.i - b.i);
      const labels = [];
      for (const s of dots) {
        const w = widths[s.i] + 8, { x, y } = s.p;
        const full = s.flip ? { l: x - w - 10, r: x + 8, t: y - 12, b: y + 12 } : { l: x - 8, r: x + w + 10, t: y - 12, b: y + 12 };
        s.bare = dots.some((d) => d !== s && overlap(full, d.dot)) || labels.some((q) => overlap(full, q));
        if (!s.bare) labels.push(full);
      }
      for (const s of spots) {
        const b = buttons[s.i];
        b.style.transform = `translate(${Math.round(s.p.x)}px, ${Math.round(s.p.y)}px)`;
        b.classList.toggle("flip", s.flip);
        b.classList.toggle("bare", Boolean(s.bare));
        b.hidden = s.hidden;
      }
    },
  };
}
