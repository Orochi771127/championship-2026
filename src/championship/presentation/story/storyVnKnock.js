import { storyStageText } from "../../text/storyStageText.js";

export const stageWords = locale => ["GOOD_NIGHT", "KNOCK", "LORD"].map(key => storyStageText(key, locale));
export function lettersOf(value) {
  return typeof Intl.Segmenter === "function"
    ? Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(value), g => g.segment)
    : Array.from(value);
}

// The knock lives above the figures, below Log and Leave. A native button
// makes keyboard and touch count the same clicks, with no auto-advance timer.
export function createNameSignal({ host, clock, reduced, audio, locale }) {
  const doc = host.ownerDocument, [goodnight, knock] = stageWords(locale);
  function node(parent, tag, cls, text = "") {
    const n = doc.createElement(tag);
    n.className = cls; n.textContent = text; parent.append(n); return n;
  }
  let cancel = null;
  async function signal(from, prompt, x, answer, onFirst) {
    const player = from === "player";
    const screen = node(host, player ? "button" : "div", "cm-vn-signal");
    screen.dataset.from = from;
    screen.style.setProperty("--source", (x ?? .5) * 100 + "%");
    const pair = node(screen, "span", "cm-vn-signal__pair");
    const lamps = [0, 1].map(() => node(pair, "i", "cm-vn-signal__lamp"));
    const label = node(screen, "span", "cm-vn-signal__label", player ? prompt || knock : prompt || "");
    const pulse = (index, point) => {
      lamps[index].dataset.lit = "true"; screen.dataset.count = String(index + 1);
      if (reduced) return;
      const ring = node(screen, "i", "cm-vn-signal__ring");
      if (point?.detail) { ring.style.left = point.clientX + "px"; ring.style.top = point.clientY + "px"; }
    };
    if (player) {
      screen.type = "button"; screen.dataset.vnAction = "knock";
      let count = 0;
      await new Promise(resolve => {
        function tap(event) {
          event.stopPropagation();
          if (count >= 2) return;
          pulse(count++, event);
          if (count === 1) onFirst?.();
          audio.sample("shell-tap", { gain: .72 });
          screen.setAttribute("aria-label", label.textContent + " " + count + "/2");
          if (count === 2) resolve();
        }
        cancel = resolve; screen.addEventListener("click", tap);
        screen.addEventListener("keydown", e => { if (e.repeat) e.preventDefault(); });
        screen.focus({ preventScroll: true });
      });
      cancel = null;
      if (count === 2 && answer) {
        screen.dataset.answer = "true";
        audio.sample("knock-egg", { gain: .6, delay: .1 });
        await clock.play(380);
      }
    } else {
      audio.sample("knock-palm", { gain: .74 });
      pulse(0);
      await clock.play(315);
      pulse(1);
      await clock.play(315);
    }
    screen.remove();
  }
  async function name({ type, text, letters }) {
    const eat = type === "nameEat", parts = lettersOf(text);
    const panel = node(host, "div", "cm-vn-name-event");
    panel.dataset.event = type;
    const mark = node(panel, "div", "cm-vn-name-event__mark");
    for (let i = 0; i < 4; i++) node(mark, "i", "");
    const tag = node(panel, "div", "cm-vn-name-event__tag");
    const chunks = parts.map(ch => node(tag, "span", "", ch));
    tag.style.setProperty("--count", String(Math.max(4, parts.length)));
    if (eat) node(panel, "p", "cm-vn-name-event__night", goodnight);
    const n = Math.max(1, Math.min(letters ?? parts.length, parts.length));
    let stamped = 0;
    const centers = chunks.map(letter => tag.clientWidth / 2 - letter.offsetLeft - letter.offsetWidth / 2);
    const duration = reduced ? 395 : eat ? 1500 : 1440;
    await clock.play(duration, progress => {
      const t = reduced ? 1 : progress;
      if (!reduced) mark.style.transform = "rotate(" + (eat ? -290 : 67) * t + "deg) scale(" + (eat ? 1.22 - t * .65 : .7 + t * .45) + ")";
      chunks.forEach((letter, i) => {
        const order = eat ? parts.length - 1 - i : i;
        if (order >= n) return;
        const u = Math.min(1, Math.max(0, (t - .12 - .4 * order / Math.max(1, n - 1)) / .32));
        if (eat) {
          const a = u * 8.2, d = 44 * Math.sin(Math.PI * u);
          letter.style.transform = "translate(" + (Math.sin(a) * d + centers[i] * u) + "px," +
            (-Math.sin(a * .55) * d - 118 * u) + "px) rotate(" + (-u * 300) + "deg) scale(" + (1 - u ** 4) + ")";
          letter.style.opacity = String(1 - u ** 4);
        } else {
          letter.style.opacity = String(Math.min(1, u * 2.5));
          letter.style.transform = "translateY(" + (-64 * (1 - u) ** 3) + "px) scale(" + (1 + .7 * (1 - u) ** 3 - .12 * Math.sin(u * Math.PI)) + ")";
          if (u >= .65 && stamped <= i) {
            stamped = i + 1;
            if (progress < 1) audio.sample("shell-tap", { gain: .48, playbackRate: .9 + (i % 4) * .08 });
          }
        }
      });
      if (!eat && t >= .83 && !panel.dataset.lit) {
        panel.dataset.lit = "true"; if (progress < 1) audio.cue("bond");
      }
    });
    panel.remove();
  }
  return { name, signal, dispose() { cancel?.(); } };
}
