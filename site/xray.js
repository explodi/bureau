// A figure's slider: in the hero, how much of the display list shows beside
// the picture it draws; in the racing game's garage, how much wears its own
// look. A range input covers the figure, so a drag anywhere moves it, and the
// keyboard moves it too. It sweeps in once when first seen, unless the reader
// asks for less motion.
for (const xray of document.querySelectorAll("[data-xray]")) {
  const handle = xray.querySelector(".xray-handle");
  const show = (value) => xray.style.setProperty("--reveal", `${value}%`);
  handle.addEventListener("input", () => show(handle.value));
  show(handle.value);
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
