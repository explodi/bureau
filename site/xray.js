// The hero's slider: how much of the display list shows beside the picture
// it draws. A range input covers the figure, so a drag anywhere moves it, and
// the keyboard moves it too. On load it sweeps in once, unless the reader asks
// for less motion.
for (const xray of document.querySelectorAll("[data-xray]")) {
  const handle = xray.querySelector(".xray-handle");
  const show = (value) => xray.style.setProperty("--reveal", `${value}%`);
  handle.addEventListener("input", () => show(handle.value));
  show(handle.value);
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!still) {
    const to = Number(handle.value);
    const started = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - started) / 1400);
      const eased = 1 - (1 - t) ** 3;
      const value = 100 - (100 - to) * eased;
      show(value);
      if (t < 1 && handle.value == to) requestAnimationFrame(step);
      else show(handle.value);
    };
    show(100);
    setTimeout(() => requestAnimationFrame(step), 500);
  }
}
