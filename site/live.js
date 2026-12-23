// The home page's film of a game whose interface is written as it runs. The
// video is the game alone; the file beside it is text, typed by the video's own
// clock with the keys that were pressed as it was filmed (site/pages/live.ts).
function playFilm(film) {
  const { opening, top, keys, steps, undone } = JSON.parse(
    film.querySelector('script[type="application/json"]').textContent,
  );
  const video = film.querySelector("video");
  const editor = film.querySelector("[data-film-editor]");
  const code = editor.querySelector("code");
  const caret = editor.querySelector("[data-film-caret]");
  const told = film.querySelector("[data-film-told]");
  const unsaved = film.querySelector("[data-film-unsaved]");
  const pause = film.querySelector("[data-film-pause]");

  let lines = [];
  /** How many of `keys` the lines have in them. */
  let typed = Infinity;

  /** Has the component at the editor's top, or further down what the caret is in. */
  function follow(line) {
    const height = caret.offsetHeight;
    const room = Math.floor(editor.clientHeight / height) - 2;
    editor.scrollTop = Math.max(top, line - room) * height;
  }

  function show(seconds) {
    const next = keys.findIndex(({ at }) => at > seconds);
    const count = next < 0 ? keys.length : next;
    if (count !== typed) {
      if (count < typed) {
        lines = [...opening];
        typed = 0;
      }
      for (const key of keys.slice(typed, count)) {
        lines.splice(key.line, key.removed, ...key.lines);
      }
      typed = count;
      // The builder's own markup, from the page's own data.
      code.innerHTML = lines.join("\n");
      // Before the first key the caret is where that one will be, as after the last.
      const { row, column } = keys[count - 1] ?? keys.at(-1);
      caret.style.setProperty("--row", row);
      caret.style.setProperty("--column", column);
      follow(row);
    }
    const step = steps.findLast(({ starts }) => starts <= seconds);
    const shown = steps.findLast(({ shown }) => shown <= seconds);
    // The file goes and comes back as the picture dissolves.
    film.classList.toggle(
      "film-turns",
      seconds > undone - 0.6 && seconds < undone,
    );
    unsaved.hidden = !step || seconds >= step.saved;
    // What the script beside the game prints.
    const says = shown && seconds < undone ? "updated ui/Shop.tsx" : "";
    if (told.textContent !== says) told.textContent = says;
  }

  const watch = () => {
    show(video.currentTime);
    if (!video.paused) requestAnimationFrame(watch);
  };
  video.addEventListener("play", () => {
    pause.textContent = "Pause the film";
    watch();
  });
  video.addEventListener("pause", () => pause.textContent = "Play the film");
  video.addEventListener("seeked", () => show(video.currentTime));
  film.classList.add("film-live");

  /** Whether the reader has asked for stillness: of every page, or of this. */
  let isStopped = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = () => {
    if (isStopped || !video.paused) return;
    // A phone saving power refuses until it is touched.
    video.play().catch(() =>
      addEventListener("pointerup", start, { once: true })
    );
  };
  pause.addEventListener("click", () => {
    isStopped = !video.paused;
    if (isStopped) video.pause();
    else start();
  });
  // The finished window beside the finished file.
  const finished = steps.at(-1).shown + 1;
  if (isStopped) {
    video.pause();
    video.currentTime = finished;
  }
  show(isStopped ? finished : video.currentTime);
  // It costs a phone nothing while it is off the screen.
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) start();
    else video.pause();
  }).observe(video);
}

document.querySelectorAll("[data-film]").forEach(playFilm);
