// A figure's slider: in the hero, how much of the display list shows beside
// the picture it draws; in the racing game's garage, how much wears its own
// look. The divider goes where the pointer presses or drags, anywhere on the
// figure; a range input over it gives the keyboard and screen readers the same.
// It sweeps in once when first seen, unless the reader asks for less motion.
for (const xray of document.querySelectorAll("[data-xray]")) {
  const handle = xray.querySelector(".xray-handle");
  const show = (value) => xray.style.setProperty("--reveal", `${value}%`);
  handle.addEventListener("input", () => show(handle.value));
  show(handle.value);

  const follow = ({ clientX }) => {
    const { left, width } = xray.getBoundingClientRect();
    handle.value = (clientX - left) / width * 100;
    show(handle.value);
  };
  /** Where the pointer went down, and whether the divider follows it yet: a
   * finger has to move sideways first, as it may only be scrolling the page. */
  let held;
  xray.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    handle.focus({ preventScroll: true, focusVisible: false });
    xray.setPointerCapture(event.pointerId);
    held = { from: event.clientX, follows: event.pointerType === "mouse" };
    if (held.follows) follow(event);
  });
  xray.addEventListener("pointermove", (event) => {
    if (!held) return;
    held.follows ||= Math.abs(event.clientX - held.from) > 6;
    if (held.follows) follow(event);
  });
  xray.addEventListener("pointerup", (event) => {
    if (held) follow(event);
    held = undefined;
  });
  xray.addEventListener("pointercancel", () => held = undefined);

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still) {
    const to = Number(handle.value);
    let started;
    const step = (now) => {
      const t = Math.min(1, (now - started) / 1400);
      const eased = 1 - (1 - t) ** 3;
      const value = 100 - (100 - to) * eased;
      show(value);
      if (t < 1 && handle.value == to) requestAnimationFrame(step);
      else show(handle.value);
    };
    show(100);
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      seen.disconnect();
      setTimeout(() => {
        started = performance.now();
        requestAnimationFrame(step);
      }, 500);
    }, { threshold: 0.25 });
    seen.observe(xray);
  }
}
