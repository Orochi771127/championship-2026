// TEAM_PICKER_20261224 (Owner: 「可以有一些 motion，而不是很死板，然後像個表單」): the moves of the 3v3 team page.
//
// Each moment has a reason: the page deals its cards in, a picked face flies into its seat while a bookmark drops
// into its card, a rotated trio slides to its new places, a chosen seat's tab stands up and turns its moves over. Web Animations on translate / scale / opacity
// only, so a phone's compositor runs them; nothing waits for them and every one can be cut short by the next tap.
// With reduced motion the page simply changes.

const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)"; // --ease-out
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)"; // --ease-spring

const visibleIn = (node, frame) => {
  const box = node.getBoundingClientRect?.();
  return Boolean(box && box.width && box.bottom > frame.top && box.top < frame.bottom);
};

export function createTeamPickerMotion({ reduced = false } = {}) {
  const run = (node, frames, options) => (reduced ? null : node?.animate?.(frames, { fill: "backwards", ...options }) ?? null);

  /** Cards come up one after another; only those on screen are dealt. */
  function deal(nodes, { delay = 0, step = 40, rise = 22, duration = 280, frame = null, easing = SPRING } = {}) {
    if (reduced) return;
    const shown = frame ? [...nodes].filter((node) => visibleIn(node, frame)) : [...nodes];
    shown.slice(0, 16).forEach((node, index) => run(node,
      [{ opacity: 0, translate: `0 ${rise}px`, scale: 0.94 }, { opacity: 1, translate: "0 0", scale: 1 }],
      { duration, delay: delay + index * step, easing }));
  }

  /** The picked face leaves its card for the seat; the seat takes the weight as it lands. */
  function fly(face, seat, layer) {
    if (reduced || !seat) return;
    const from = face?.getBoundingClientRect?.(), to = seat.querySelector(".da-seat__art")?.getBoundingClientRect?.(), base = layer?.getBoundingClientRect?.();
    const travels = Boolean(from?.width && to?.width && base);
    if (travels) {
      const ghost = face.cloneNode(true);
      ghost.classList.add("da-pick-ghost");
      ghost.setAttribute("aria-hidden", "true");
      Object.assign(ghost.style, { left: `${from.left - base.left}px`, top: `${from.top - base.top}px`, width: `${from.width}px`, height: `${from.height}px` });
      layer.append(ghost);
      const dx = to.left + to.width / 2 - from.left - from.width / 2, dy = to.top + to.height / 2 - from.top - from.height / 2;
      const flight = run(ghost, [{ translate: "0 0", scale: 1, opacity: 1 }, { opacity: 1, offset: 0.7 }, { translate: `${dx}px ${dy}px`, scale: 0.72, opacity: 0 }],
        { duration: 260, easing: EASE_OUT });
      if (flight) { flight.onfinish = flight.oncancel = () => ghost.remove(); setTimeout(() => ghost.remove(), 800); } else ghost.remove();
    }
    run(seat, [{ scale: 1 }, { scale: "1.05 0.94", offset: 0.35 }, { scale: "0.98 1.03", offset: 0.7 }, { scale: 1 }], { duration: 300, delay: travels ? 170 : 0, easing: EASE_OUT });
  }

  /** The seats' places by partner, read before a rotation; `slide` then moves each from where it stood. */
  const places = (squad) => new Map([...squad.children].map((seat) => [seat.dataset.partner, seat.getBoundingClientRect?.().left ?? 0]));
  function slide(squad, before) {
    if (reduced) return;
    for (const seat of squad.children) {
      const was = before.get(seat.dataset.partner), now = seat.getBoundingClientRect?.().left ?? 0;
      if (was === undefined || Math.abs(was - now) < 1) continue;
      run(seat, [{ translate: `${was - now}px 0` }, { translate: "0 0" }], { duration: 300, easing: EASE_OUT });
    }
  }

  /** A chosen seat's tab stands up out of the row. */
  const rise = (seat) => run(seat, [{ scale: "1 0.9" }, { scale: "1 1" }], { duration: 260, easing: SPRING });

  /** The bookmark drops out of the picked card's upper edge. */
  const drop = (mark) => run(mark, [{ translate: "0 -110%" }, { translate: "0 0" }], { duration: 280, delay: 60, easing: SPRING });

  /** A seat's moves turn over from left to right. */
  function turn(nodes) {
    if (reduced) return;
    [...nodes].forEach((node, index) => run(node, [{ opacity: 0, translate: "-8px 0", scale: 0.96 }, { opacity: 1, translate: "0 0", scale: 1 }],
      { duration: 180, delay: index * 28, easing: EASE_OUT }));
  }

  return Object.freeze({ deal, fly, places, slide, rise, drop, turn });
}
