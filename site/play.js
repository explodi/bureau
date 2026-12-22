// The home page's playground, and the racing game's looks.
//
// Bureau drew a picture for every way a playground's controls can stand
// (site/specimens/play.tsx). A control, or a gesture on the picture itself,
// picks the values; the picture and the code follow them.

/** Shows `src` in `img` once it can be drawn, unless a later one came first. */
function show(img, src) {
  if (img.dataset.wanted === src) return;
  img.dataset.wanted = src;
  const next = new Image();
  next.src = src;
  next.decode().then(() => {
    if (img.dataset.wanted !== src) return;
    // Pictures are drawn at twice their size.
    img.width = next.naturalWidth / 2;
    img.height = next.naturalHeight / 2;
    img.src = src;
  }).catch(() => {
    if (img.dataset.wanted === src) delete img.dataset.wanted;
  });
}

class Play {
  constructor(panel) {
    const data = JSON.parse(
      panel.querySelector('script[type="application/json"]').textContent,
    );
    this.panel = panel;
    this.gesture = data.gesture;
    this.picture = data.picture;
    this.controls = data.controls;
    this.stage = panel.querySelector("[data-stage]");
    this.img = this.stage.querySelector("img");
    this.folder = this.img.getAttribute("src").replace(/[^/]*$/, "");
    this.values = new Map(
      this.controls.map(({ name, start }) => [name, start]),
    );
    // A reload can bring back an input's old value; the page starts afresh.
    for (const { name, start } of this.controls) this.set(name, start);
    panel.addEventListener("input", ({ target }) => {
      const name = target.dataset.control;
      if (!name) return;
      const { values } = this.control(name);
      this.set(
        name,
        target.type === "range" ? values[target.value].id : target.value,
      );
    });
    this.listenToStage();
  }

  control(name) {
    return this.controls.find((control) => control.name === name);
  }

  index(name) {
    return this.control(name).values.findIndex(({ id }) =>
      id === this.values.get(name)
    );
  }

  /** Sets a control by its value's place, held inside its range. */
  setIndex(name, index) {
    const { values } = this.control(name);
    const held = Math.max(0, Math.min(values.length - 1, index));
    this.set(name, values[held].id);
  }

  source(values) {
    const ids = this.controls.map(({ name }) => values.get(name));
    return `${this.folder}${[this.picture, ...ids].join("-")}.png`;
  }

  set(name, id) {
    const value = this.control(name).values.find((each) => each.id === id);
    if (!value) return;
    this.values.set(name, id);
    for (const input of this.panel.querySelectorAll("[data-control]")) {
      if (input.dataset.control !== name) continue;
      if (input.type === "range") {
        input.value = this.index(name);
        input.setAttribute("aria-valuetext", value.label);
        input.nextElementSibling.textContent = value.label;
      } else input.checked = input.value === id;
    }
    for (const span of this.panel.querySelectorAll("[data-code]")) {
      // The builder's own markup, from the page's own data.
      if (span.dataset.code === name) span.innerHTML = value.code;
    }
    show(this.img, this.source(this.values));
  }

  /** Fetches the pictures one step away, so that a turn shows at once. */
  warm() {
    for (const { name, values } of this.controls) {
      if (values.length > 30) continue;
      for (const { id } of values) {
        new Image().src = this.source(new Map(this.values).set(name, id));
      }
    }
  }

  listenToStage() {
    const { press, drag, wheel } = this.gesture;
    const { stage } = this;
    if (press) {
      let before;
      const release = () => {
        if (before === undefined) return;
        this.set(press.control, before);
        before = undefined;
      };
      stage.addEventListener("pointerdown", (event) => {
        if (event.button !== 0 || before !== undefined) return;
        stage.setPointerCapture(event.pointerId);
        before = this.values.get(press.control);
        // A box left pressed comes up instead.
        this.set(
          press.control,
          before === press.value
            ? this.control(press.control).start
            : press.value,
        );
      });
      stage.addEventListener("pointerup", release);
      stage.addEventListener("pointercancel", release);
    }
    if (drag) {
      let from;
      stage.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        stage.setPointerCapture(event.pointerId);
        from = {
          x: event.clientX,
          y: event.clientY,
          atX: drag.x && this.index(drag.x),
          atY: drag.y && this.index(drag.y),
        };
      });
      stage.addEventListener("pointermove", (event) => {
        if (!from) return;
        const turn = (name, at, travelled, room) => {
          const steps = this.control(name).values.length - 1;
          this.setIndex(name, Math.round(at + travelled / room * steps));
        };
        // A list is dragged up to go down it; anything else follows the hand.
        const { width, height } = this.img.getBoundingClientRect();
        if (drag.x) {
          turn(drag.x, from.atX, event.clientX - from.x, width * 0.7);
        }
        if (drag.y) {
          const down = event.clientY - from.y;
          turn(drag.y, from.atY, wheel ? -down : down, height * 0.85);
        }
      });
      for (const end of ["pointerup", "pointercancel"]) {
        stage.addEventListener(end, () => from = undefined);
      }
    }
    if (wheel) {
      let turned = 0;
      stage.addEventListener("wheel", (event) => {
        const last = this.control(wheel).values.length - 1;
        const at = this.index(wheel);
        // At either end the page scrolls on, as a list lets it.
        if (event.deltaY < 0 ? at === 0 : at === last) return;
        event.preventDefault();
        turned += event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
        const steps = Math.trunc(turned / 10);
        if (steps === 0) return;
        turned -= steps * 10;
        this.setIndex(wheel, at + steps);
      }, { passive: false });
    }
  }
}

/* ── What the reader presses ──────────────────────────────────────────── */

const PADS = {
  xbox: ["A", "B", "X", "Y", "LB", "RB", "LT", "RT", "View", "Menu"],
  playstation: [
    "Cross",
    "Circle",
    "Square",
    "Triangle",
    "L1",
    "R1",
    "L2",
    "R2",
    "Create",
    "Options",
  ],
};
const PAD_REST = [
  "LeftStickPress",
  "RightStickPress",
  "DpadUp",
  "DpadDown",
  "DpadLeft",
  "DpadRight",
];

/** The control a pad's owner is using, by the kit's name for it. */
function pressedOn(pad) {
  const family = /playstation|dualsense|dualshock|054c/i.test(pad.id)
    ? PADS.playstation
    : PADS.xbox;
  const button = pad.buttons.findIndex(({ pressed }) => pressed);
  if (button >= 0) return [...family, ...PAD_REST][button];
  const [lx = 0, ly = 0, rx = 0, ry = 0] = pad.axes;
  if (Math.hypot(lx, ly) > 0.5) return "LeftStick";
  if (Math.hypot(rx, ry) > 0.5) return "RightStick";
}

/** Hears the keyboard, the mouse and the pad while the playground shows. */
function listen(play, isOpen) {
  const name = play.gesture.listen;
  let inView = false;
  let polling = false;
  const hearing = () => inView && isOpen();
  const hear = (id) => id && play.set(name, id);
  addEventListener("keydown", (event) => {
    if (!hearing() || event.metaKey || event.ctrlKey || event.altKey) return;
    // A key that works a control of the page is that control's.
    const typing = event.target.closest?.("input, select, textarea, a, button");
    if (typing && !/^(Key|Digit)/.test(event.code)) return;
    hear(event.code);
    // The stage has focus: a space or an arrow is for it, not the page.
    if (event.target === play.stage && /^(Space|Arrow)/.test(event.code)) {
      event.preventDefault();
    }
  });
  play.stage.tabIndex = 0;
  play.stage.setAttribute("role", "group");
  play.stage.setAttribute("aria-label", "Press a key to see it drawn");
  play.stage.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") return;
    hear(["Mouse1", "Mouse2", "Mouse3"][event.button]);
  });
  play.stage.addEventListener("contextmenu", (event) => event.preventDefault());
  const poll = () => {
    const pads = [...navigator.getGamepads?.() ?? []].filter(Boolean);
    polling = hearing() && pads.length > 0;
    if (!polling) return;
    hear(pads.map(pressedOn).find(Boolean));
    requestAnimationFrame(poll);
  };
  const wake = () => polling || poll();
  addEventListener("gamepadconnected", wake);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    wake();
  }).observe(play.stage);
  return wake;
}

/* ── The eight names, as tabs ─────────────────────────────────────────── */

for (const plays of document.querySelectorAll("[data-plays]")) {
  const list = plays.querySelector(".primitive-names");
  const tabs = [...list.querySelectorAll("a")];
  const panels = tabs.map((tab) => plays.querySelector(tab.hash));
  const all = panels.map((panel) => new Play(panel));
  const heard = all.findIndex((play) => play.gesture.listen);
  let open = -1;
  const turnTo = (index) => {
    if (index === open) return;
    open = index;
    tabs.forEach((tab, at) => {
      tab.setAttribute("aria-selected", String(at === index));
      tab.tabIndex = at === index ? 0 : -1;
      panels[at].hidden = at !== index;
    });
    if (near) all[index].warm();
    wake();
  };
  list.setAttribute("role", "tablist");
  list.setAttribute("aria-label", "Primitives");
  tabs.forEach((tab, index) => {
    tab.parentElement.setAttribute("role", "presentation");
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panels[index].id);
    panels[index].setAttribute("role", "tabpanel");
    panels[index].setAttribute("aria-labelledby", tab.id);
    tab.addEventListener("click", (event) => {
      event.preventDefault();
      turnTo(index);
      // What listens for keys takes the focus from the tab, which has its own.
      if (index === heard && event.detail > 0) {
        all[index].stage.focus({ preventScroll: true });
      }
    });
  });
  list.addEventListener("keydown", (event) => {
    const last = tabs.length - 1;
    const to = {
      ArrowRight: open === last ? 0 : open + 1,
      ArrowLeft: open === 0 ? last : open - 1,
      Home: 0,
      End: last,
    }[event.key];
    if (to === undefined) {
      if (event.key !== " ") return;
      event.preventDefault();
      return;
    }
    event.preventDefault();
    turnTo(to);
    tabs[to].focus();
  });
  let near = false;
  // The open tab's pictures are fetched when the reader comes near them.
  const nearing = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    near = true;
    nearing.disconnect();
    all[open].warm();
  }, { rootMargin: "400px" });
  const wake = listen(all[heard], () => open === heard);
  const linked = tabs.findIndex((tab) => tab.hash === location.hash);
  turnTo(Math.max(0, linked));
  plays.classList.add("plays-live");
  nearing.observe(plays);
}

/* ── The garage's looks ───────────────────────────────────────────────── */

for (const looks of document.querySelectorAll("[data-looks]")) {
  const worn = document.querySelector(".looks-worn");
  const wear = () => show(worn, looks.querySelector(":checked").value);
  looks.addEventListener("change", wear);
  wear();
}
