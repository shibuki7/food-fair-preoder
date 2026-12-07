const form = document.getElementById("order-form");
const message = document.getElementById("message");
const dateInput = document.getElementById("date");
const submitButton = document.getElementById("submit");

const MAX_QTY = 5;
const ENTER = 280;
const EXIT = ENTER * 0.8;
const STAGGER = 30;
const EASE_OUT = "cubic-bezier(0.22, 1, 0.36, 1)";
const EASE_IN = "cubic-bezier(0.64, 0, 0.78, 0)";
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const duration = (ms) => (reducedMotion.matches ? 0 : ms);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function toISO(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function earliestDate() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return toISO(d);
}

dateInput.min = earliestDate();

const STALLS = {
  "Armi Finch Catering & Cafe": [
    ["Chicken Adobo Rice", 85],
    ["Pork Sisig Rice", 90],
    ["Beef Tapa Rice", 95],
    ["Chicken Curry Rice", 85],
    ["Pancit Canton", 60],
  ],
  "Bulldog's Quickbites": [
    ["Iced Americano", 70],
    ["Cafe Latte", 90],
    ["Spanish Latte", 100],
    ["Matcha Latte", 110],
    ["Strawberry Refresher", 80],
  ],
};

const mealField = document.getElementById("meal-field");
let stall = "";
let selected = null;

function createDropdown(key, onChoose) {
  const trigger = document.getElementById(`${key}-trigger`);
  const menu = document.getElementById(`${key}-menu`);
  const text = trigger.querySelector(".trigger-text");
  const root = trigger.parentElement;
  const placeholder = text.textContent;
  let options = [];
  let activeIndex = 0;
  let chosen = -1;

  function setActive(index) {
    activeIndex = (index + options.length) % options.length;
    options.forEach((option, i) => option.classList.toggle("active", i === activeIndex));
    menu.setAttribute("aria-activedescendant", options[activeIndex].id);
  }

  function open() {
    root.classList.add("open");
    trigger.setAttribute("aria-expanded", "true");
    setActive(Math.max(chosen, 0));
    menu.focus({ preventScroll: true });
  }

  function close(returnFocus) {
    root.classList.remove("open");
    trigger.setAttribute("aria-expanded", "false");
    if (returnFocus) trigger.focus({ preventScroll: true });
  }

  function choose(index) {
    const item = options[index];
    chosen = index;
    options.forEach((o, i) => o.setAttribute("aria-selected", String(i === index)));
    text.textContent = item.dataset.label;
    close(true);
    onChoose(item.dataset.value, Number(item.dataset.price));
  }

  function fill(items) {
    chosen = -1;
    text.textContent = placeholder;
    options = items.map(([value, price], i) => {
      const li = element("li");
      li.id = `${key}-option-${i}`;
      li.setAttribute("role", "option");
      li.style.setProperty("--i", i);
      li.dataset.value = value;
      li.dataset.label = price ? `${value} (₱${price})` : value;
      if (price) li.dataset.price = price;
      li.append(element("span", value));
      if (price) li.append(element("b", `₱${price}`));
      li.addEventListener("pointerenter", () => setActive(i));
      li.addEventListener("click", () => choose(i));
      return li;
    });
    menu.replaceChildren(...options);
  }

  trigger.addEventListener("click", () => {
    if (root.classList.contains("open")) close(true);
    else open();
  });

  trigger.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open();
    }
  });

  menu.addEventListener("keydown", (event) => {
    const actions = {
      ArrowDown: () => setActive(activeIndex + 1),
      ArrowUp: () => setActive(activeIndex - 1),
      Home: () => setActive(0),
      End: () => setActive(options.length - 1),
      Enter: () => choose(activeIndex),
      " ": () => choose(activeIndex),
      Escape: () => close(true),
    };
    if (event.key === "Tab") close(true);
    if (actions[event.key]) {
      event.preventDefault();
      actions[event.key]();
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (!root.contains(event.target)) close(false);
  });

  return { fill };
}

const mealDropdown = createDropdown("meal", (name, price) => {
  selected = { name, price };
});

const stallDropdown = createDropdown("stall", (name) => {
  if (name === stall) return;
  stall = name;
  selected = null;
  mealDropdown.fill(STALLS[name]);
  mealField.hidden = false;
  mealField.animate(
    [{ opacity: 0, transform: "translateY(-8px) scale(0.95)" }, { opacity: 1, transform: "none" }],
    { duration: duration(200), easing: EASE_OUT }
  );
});

stallDropdown.fill(Object.keys(STALLS).map((name) => [name]));

const seg = document.getElementById("seg");
const knob = document.getElementById("knob");
const radios = [...seg.querySelectorAll("input")];
const PAD = 8;
const BLEED = 24;
let knobX = 0;
let frame = 0;
let drag = null;

const segmentWidth = () => (seg.clientWidth - PAD * 2) / radios.length;
const checkedIndex = () => radios.findIndex((r) => r.checked);

function drawKnob(x, stretch) {
  const width = segmentWidth();
  const extra = width * stretch;
  const left = BLEED + PAD + x - extra / 2;
  const right = knob.offsetWidth - left - width - extra;
  knob.style.clipPath = `inset(${PAD}px ${right}px ${PAD}px ${left}px round 8px)`;
  knobX = x;
}

function moveKnob(index, ease = easeInOut) {
  cancelAnimationFrame(frame);
  const from = knobX;
  const to = index * segmentWidth();
  const time = duration(240);
  const start = performance.now();
  const step = (now) => {
    const t = time ? Math.min(1, Math.max(0, (now - start) / time)) : 1;
    const stretch = from === to ? 0 : 0.12 * Math.sin(Math.PI * t);
    drawKnob(from + (to - from) * ease(t), stretch);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  frame = requestAnimationFrame(step);
}

function rubberBand(distance, size) {
  return (distance * size * 0.55) / (size + 0.55 * distance);
}

radios.forEach((radio, i) => radio.addEventListener("change", () => moveKnob(i)));

seg.addEventListener("pointerdown", (event) => {
  const x = event.clientX - seg.getBoundingClientRect().left - PAD;
  if (x < knobX || x > knobX + segmentWidth()) return;
  drag = { id: event.pointerId, startX: event.clientX, origin: knobX, moved: false };
});

window.addEventListener("pointermove", (event) => {
  if (!drag || event.pointerId !== drag.id) return;
  const delta = event.clientX - drag.startX;
  if (!drag.moved && Math.abs(delta) < 4) return;
  if (!drag.moved) {
    drag.moved = true;
    cancelAnimationFrame(frame);
    seg.setPointerCapture(drag.id);
  }
  const width = segmentWidth();
  const max = width * (radios.length - 1);
  let x = drag.origin + delta;
  if (x < 0) x = -rubberBand(-x, width);
  if (x > max) x = max + rubberBand(x - max, width);
  drawKnob(x, 0.12);
});

function endDrag(event) {
  if (!drag || event.pointerId !== drag.id) return;
  if (drag.moved) {
    const index = Math.min(radios.length - 1, Math.max(0, Math.round(knobX / segmentWidth())));
    radios[index].checked = true;
    moveKnob(index, easeOut);
  }
  drag = null;
}

window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", endDrag);

new ResizeObserver(() => {
  cancelAnimationFrame(frame);
  drawKnob(checkedIndex() * segmentWidth(), 0);
}).observe(seg);

const HIDDEN = { opacity: 0, transform: "translateY(-8px) scale(0.95)", clipPath: "inset(0 0 100% 0)" };
const SHOWN = { opacity: 1, transform: "none", clipPath: "inset(0 0 0% 0)" };

function swapMessage(box) {
  [...message.children].forEach((old) => {
    const exit = old.animate([SHOWN, HIDDEN], { duration: duration(EXIT), easing: EASE_IN, fill: "forwards" });
    exit.onfinish = () => old.remove();
  });
  message.appendChild(box);
}

function revealMessage(box) {
  box.animate([HIDDEN, SHOWN], { duration: duration(ENTER), easing: EASE_OUT, fill: "backwards" });
  box.scrollIntoView({ behavior: reducedMotion.matches ? "auto" : "smooth", block: "nearest" });
}

function showError(text) {
  const box = document.createElement("div");
  box.className = "error";
  box.textContent = text;
  swapMessage(box);
  revealMessage(box);
}

function flyShared(source, target) {
  if (reducedMotion.matches) return;
  const from = source.getBoundingClientRect();
  const to = target.getBoundingClientRect();
  const flyer = source.cloneNode(true);
  flyer.className = "flyer";
  flyer.textContent = target.textContent;
  flyer.removeAttribute("data-layout-id");
  flyer.removeAttribute("id");
  flyer.style.left = `${from.left + window.scrollX}px`;
  flyer.style.top = `${from.top + window.scrollY}px`;
  document.body.appendChild(flyer);
  target.style.visibility = "hidden";

  const dx = to.left - from.left;
  const dy = to.top - from.top;
  const control = { x: dx / 2 + 48, y: dy / 2 - 48 };
  const frames = Array.from({ length: 25 }, (_, i) => {
    const t = easeInOut(i / 24);
    const x = 2 * (1 - t) * t * control.x + t * t * dx;
    const y = 2 * (1 - t) * t * control.y + t * t * dy;
    return { transform: `translate(${x}px, ${y}px)` };
  });

  flyer.animate(frames, { duration: 560, fill: "forwards" }).onfinish = () => {
    target.style.visibility = "";
    flyer.remove();
  };
}

let doneTimer = 0;

function confirmButton() {
  clearTimeout(doneTimer);
  submitButton.classList.add("done");
  submitButton.querySelector(".submit-text").textContent = "Order placed";
  doneTimer = setTimeout(resetButton, 1600);
}

function resetButton() {
  clearTimeout(doneTimer);
  submitButton.classList.remove("done");
  submitButton.querySelector(".submit-text").textContent = "Place Pre-Order";
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const fields = form.elements;
  const name = fields.namedItem("name").value.trim();
  const qty = Number(fields.namedItem("qty").value);
  const date = dateInput.value;
  const time = fields.namedItem("time").value;
  const notes = fields.namedItem("notes").value.trim();

  const fail = (text) => {
    resetButton();
    showError(text);
  };

  if (!name || !selected || !date || !fields.namedItem("qty").value) {
    fail("Please fill in your name, stall, menu item, quantity and pickup date.");
    return;
  }

  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) {
    fail(`You can pre-order 1 to ${MAX_QTY} meals only. Please change your quantity.`);
    return;
  }

  if (date < earliestDate()) {
    fail("Pre-orders close 1 day before pickup. Please choose tomorrow or a later date.");
    return;
  }

  const total = selected.price * qty;
  const prettyDate = new Date(`${date}T00:00:00`).toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const box = element("div", "", "success");
  const intro = element("p", `Thank you, ${name}. Here is your order summary:`);
  const list = element("ul");
  const items = [
    ["Stall", stall],
    ["Meal", `${qty} × `],
    ["Total", `₱${total.toFixed(2)} (pay at pickup)`],
    ["Pickup", `${prettyDate}, ${time}`],
  ];
  if (notes) items.push(["Notes", notes]);

  items.forEach(([label, value]) => {
    const li = element("li");
    li.append(element("strong", `${label}: `), value);
    if (label === "Meal") {
      const mealName = element("span", selected.name);
      mealName.dataset.layoutId = "meal-name";
      li.append(mealName);
    }
    list.appendChild(li);
  });

  box.append(element("h3", "Pre-order received!"), intro, list);
  swapMessage(box);

  const source = document.getElementById("meal-text");
  source.dataset.layoutId = "meal-name";
  const target = box.querySelector('[data-layout-id="meal-name"]');
  flyShared(source, target);
  revealMessage(box);

  [intro, ...list.children].forEach((row, i) => {
    row.animate(
      [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }],
      { duration: duration(200), delay: duration(ENTER + i * STAGGER), easing: EASE_OUT, fill: "backwards" }
    );
  });

  confirmButton();
});