"use strict";

const STORAGE_KEY = "gjak-school-planner-tasks-v1";
const THEME_STORAGE_KEY = "gjak-school-planner-theme-v1";
const CASINO_STORAGE_KEY = "gjak-school-planner-casino-v1";
const CASINO_STARTING_BALANCE = 1000;
const ROULETTE_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const ROULETTE_RED_NUMBERS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const SLOT_SYMBOLS = ["🍒", "🍋", "🔔", "⭐", "7️⃣"];
const taskList = document.getElementById("task-list");
const taskForm = document.getElementById("task-form");
const taskTitleInput = document.getElementById("task-title");
const toast = document.getElementById("toast");
const themeToggle = document.getElementById("theme-toggle");
const casinoDialog = document.getElementById("casino-dialog");
const rouletteWheel = document.getElementById("roulette-wheel");
const rouletteBall = document.getElementById("roulette-ball");
const rouletteNumbers = document.getElementById("roulette-numbers");
const rouletteResult = document.getElementById("roulette-result");
const rouletteSpinButton = document.getElementById("roulette-spin");
const slotsSpinButton = document.getElementById("slots-spin");

const filterLabels = {
  all: "Všechny úkoly",
  today: "Na dnes",
  upcoming: "Nadcházející",
  completed: "Hotové"
};
let activeFilter = "all";
let tasks = loadTasks();
let toastTimeout;
let casinoBalance = loadCasinoBalance();
let rouletteRotation = 0;
let rouletteBallRotation = 0;

function getSavedTheme() {
  try {
    const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
    return savedTheme === "light" ? "light" : "dark";
  } catch (error) {
    showToast("Nastavení vzhledu se nepodařilo načíst. Zkontroluj úložiště prohlížeče.");
    console.error("Načtení vzhledu selhalo:", error);
    return "dark";
  }
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const isDark = theme === "dark";
  const label = isDark ? "Světlý režim" : "Tmavý režim";
  themeToggle.setAttribute("aria-label", `Přepnout na ${isDark ? "světlý" : "tmavý"} režim`);
  themeToggle.setAttribute("aria-pressed", String(isDark));
  document.getElementById("theme-label").textContent = label;
  document.getElementById("theme-icon").textContent = isDark ? "☼" : "◐";
  document.querySelector('meta[name="theme-color"]').setAttribute("content", isDark ? "#070d0a" : "#dce5dc");
}

applyTheme(getSavedTheme());

themeToggle.addEventListener("click", () => {
  const nextTheme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(nextTheme);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
  } catch (error) {
    showToast("Vzhled se změnil, ale nepodařilo se ho uložit do prohlížeče.");
    console.error("Uložení vzhledu selhalo:", error);
  }
});

function localDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function loadTasks() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return [];
    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) throw new TypeError("Uložená data nemají očekávaný formát.");
    return parsed.filter((task) =>
      task &&
      typeof task.id === "string" &&
      typeof task.title === "string" &&
      typeof task.completed === "boolean"
    );
  } catch (error) {
    showToast("Uložené úkoly se nepodařilo načíst. Zkontroluj nastavení úložiště prohlížeče.");
    console.error("Načtení školních úkolů selhalo:", error);
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch (error) {
    showToast("Změna se nepodařila uložit do tohoto prohlížeče. Zkontroluj dostupné úložiště.");
    console.error("Uložení školních úkolů selhalo:", error);
    return false;
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.classList.remove("is-visible"), 5000);
}

function loadCasinoBalance() {
  try {
    const saved = localStorage.getItem(CASINO_STORAGE_KEY);
    if (saved === null) return CASINO_STARTING_BALANCE;
    const balance = Number(saved);
    if (!Number.isSafeInteger(balance) || balance < 0) throw new TypeError("Virtuální stav žetonů nemá očekávaný formát.");
    return balance;
  } catch (error) {
    showToast("Stav virtuálních žetonů se nepodařilo načíst. Začínáš s 1 000 žetony.");
    console.error("Načtení virtuálních žetonů selhalo:", error);
    return CASINO_STARTING_BALANCE;
  }
}

function saveCasinoBalance() {
  try {
    localStorage.setItem(CASINO_STORAGE_KEY, String(casinoBalance));
    return true;
  } catch (error) {
    showToast("Stav žetonů se nepodařilo uložit. Zkontroluj úložiště prohlížeče.");
    console.error("Uložení virtuálních žetonů selhalo:", error);
    return false;
  }
}

function formatCredits(amount) {
  return new Intl.NumberFormat("cs-CZ").format(amount);
}

function updateCasinoBalance() {
  document.getElementById("casino-balance").textContent = formatCredits(casinoBalance);
}

function getRouletteColor(number) {
  if (number === 0) return "green";
  return ROULETTE_RED_NUMBERS.has(number) ? "red" : "black";
}

function renderRouletteWheel() {
  const segmentAngle = 360 / ROULETTE_ORDER.length;
  const gradientStops = [];
  ROULETTE_ORDER.forEach((number, index) => {
    const color = getRouletteColor(number);
    const label = document.createElement("span");
    const angle = index * segmentAngle;
    label.className = `roulette-number ${color}`;
    label.textContent = String(number);
    label.style.setProperty("--wheel-angle", `${angle}deg`);
    rouletteNumbers.append(label);
    const start = index * segmentAngle;
    const end = (index + 1) * segmentAngle;
    const fill = color === "green" ? "#176447" : color === "red" ? "#a3373f" : "#171b19";
    const divider = Math.min(0.35, segmentAngle / 8);
    gradientStops.push(`${fill} ${start}deg ${end - divider}deg`, `#c4a45e ${end - divider}deg ${end}deg`);
  });
  rouletteNumbers.style.background = `conic-gradient(from -${segmentAngle / 2}deg, ${gradientStops.join(", ")})`;
}

function setCasinoBusy(isBusy) {
  document.querySelectorAll(".casino-tabs button, #casino-reset, #roulette-bet-type, #roulette-number, #roulette-stake, #roulette-spin, #slots-stake, #slots-spin")
    .forEach((control) => { control.disabled = isBusy; });
}

function withdrawStake(input) {
  const stake = Number(input.value);
  if (!Number.isSafeInteger(stake) || stake < 1) {
    showToast("Zadej sázku alespoň 1 žeton.");
    input.focus();
    return null;
  }
  if (stake > casinoBalance) {
    showToast("Na takovou sázku nemáš dost žetonů.");
    input.focus();
    return null;
  }
  casinoBalance -= stake;
  updateCasinoBalance();
  saveCasinoBalance();
  return stake;
}

function updateDateHeading() {
  const now = new Date();
  const dateText = new Intl.DateTimeFormat("cs-CZ", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(now);
  document.getElementById("today-label").textContent = dateText.toLocaleUpperCase("cs-CZ");
  const hour = now.getHours();
  const greeting = hour < 11 ? "Dobré ráno, ať ti to dnes jde." : hour < 18 ? "Měj ve škole přehled." : "Hezký večer, naplánuj si zítřek.";
  document.getElementById("greeting").textContent = greeting;
}

function getVisibleTasks() {
  const today = localDateKey(new Date());
  const visible = tasks.filter((task) => {
    if (activeFilter === "today") return !task.completed && task.dueDate === today;
    if (activeFilter === "upcoming") return !task.completed && task.dueDate && task.dueDate > today;
    if (activeFilter === "completed") return task.completed;
    return true;
  });

  if (document.getElementById("sort-select").value === "created") {
    visible.sort((a, b) => b.createdAt - a.createdAt);
  } else {
    visible.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate) || b.createdAt - a.createdAt;
    });
  }
  return visible;
}

function formatDueDate(dateValue) {
  if (!dateValue) return "";
  const due = new Date(`${dateValue}T00:00:00`);
  const today = localDateKey(new Date());
  const diff = Math.round((due.getTime() - new Date(`${today}T00:00:00`).getTime()) / 86400000);
  if (diff === 0) return "Dnes";
  if (diff === 1) return "Zítra";
  return new Intl.DateTimeFormat("cs-CZ", { day: "numeric", month: "short" }).format(due);
}

function createTaskElement(task, animate = false) {
  const item = document.createElement("article");
  item.className = `task-item${task.completed ? " is-completed" : ""}${animate ? " is-entering" : ""}`;

  const checkbox = document.createElement("button");
  checkbox.type = "button";
  checkbox.className = "task-check";
  checkbox.setAttribute("aria-label", task.completed ? `Označit úkol ${task.title} jako nedokončený` : `Označit úkol ${task.title} jako hotový`);
  checkbox.setAttribute("aria-pressed", String(task.completed));
  checkbox.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m3.5 8 3 3 6-6"/></svg>';
  checkbox.addEventListener("click", () => toggleTask(task.id));

  const copy = document.createElement("div");
  copy.className = "task-copy";
  const title = document.createElement("p");
  title.className = "task-title";
  title.textContent = task.title;
  copy.append(title);

  const meta = document.createElement("div");
  meta.className = "task-meta";
  if (task.subject) {
    const subject = document.createElement("span");
    subject.className = "subject-tag";
    subject.textContent = task.subject;
    meta.append(subject);
  }
  if (task.dueDate) {
    const due = document.createElement("span");
    due.className = "task-due";
    due.textContent = formatDueDate(task.dueDate);
    const today = localDateKey(new Date());
    if (!task.completed && task.dueDate < today) due.classList.add("is-overdue");
    else if (!task.completed && task.dueDate === today) due.classList.add("is-today");
    meta.append(due);
  }

  const priorityNames = { low: "Nízká", normal: "Běžná", high: "Vysoká" };
  if (task.priority && task.priority !== "normal") {
    const priority = document.createElement("span");
    priority.className = "priority-tag";
    const dot = document.createElement("i");
    dot.className = `priority-dot ${task.priority}-dot`;
    dot.setAttribute("aria-hidden", "true");
    priority.append(dot, document.createTextNode(priorityNames[task.priority] || "Běžná"));
    meta.append(priority);
  }
  copy.append(meta);

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete-button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", `Smazat úkol ${task.title}`);
  remove.addEventListener("click", () => deleteTask(task.id));

  item.append(checkbox, copy, remove);
  return item;
}

function renderTasks(animateTaskId) {
  const visibleTasks = getVisibleTasks();
  taskList.replaceChildren();

  if (visibleTasks.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";
    const icon = document.createElement("span");
    icon.className = "empty-illustration";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = activeFilter === "completed" ? "✓" : "✎";
    const title = document.createElement("strong");
    title.textContent = activeFilter === "completed" ? "Zatím žádné hotové úkoly" : activeFilter === "today" ? "Na dnešek nemáš žádný úkol" : activeFilter === "upcoming" ? "Žádné nadcházející úkoly" : "Tvůj seznam je zatím prázdný";
    const description = document.createElement("p");
    description.textContent = activeFilter === "all" ? "Přidej si první úkol a měj své studium pod kontrolou." : "Až se objeví nové úkoly, najdeš je právě tady.";
    empty.append(icon, title, description);
    taskList.append(empty);
  } else {
    visibleTasks.forEach((task) => taskList.append(createTaskElement(task, task.id === animateTaskId)));
  }

  const completedCount = tasks.filter((task) => task.completed).length;
  const todayCount = tasks.filter((task) => !task.completed && task.dueDate === localDateKey(new Date())).length;
  document.getElementById("all-count").textContent = tasks.length;
  document.getElementById("today-count").textContent = todayCount;
  document.getElementById("summary-total").textContent = tasks.length;
  document.getElementById("summary-pending").textContent = tasks.length - completedCount;
  document.getElementById("summary-completed").textContent = completedCount;
  document.getElementById("visible-count").textContent = visibleTasks.length;
  document.getElementById("list-title").childNodes[0].textContent = filterLabels[activeFilter] + " ";
  document.getElementById("breadcrumb-current").textContent = filterLabels[activeFilter];
}

function toggleTask(id) {
  tasks = tasks.map((task) => task.id === id ? { ...task, completed: !task.completed } : task);
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter((task) => task.id !== id);
  saveTasks();
  renderTasks();
}

taskForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(taskForm);
  const title = String(formData.get("title") || "").trim();
  if (!title) {
    taskTitleInput.focus();
    return;
  }
  const task = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    title,
    subject: String(formData.get("subject") || ""),
    dueDate: String(formData.get("dueDate") || ""),
    priority: String(formData.get("priority") || "normal"),
    completed: false,
    createdAt: Date.now()
  };
  tasks.push(task);
  saveTasks();
  taskForm.reset();
  renderTasks(task.id);
  taskTitleInput.focus();
});

document.querySelectorAll(".nav-link").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".nav-link").forEach((navButton) => navButton.classList.toggle("is-active", navButton === button));
    renderTasks();
  });
});

document.getElementById("sort-select").addEventListener("change", renderTasks);
const rouletteTab = document.getElementById("casino-tab-roulette");
const slotsTab = document.getElementById("casino-tab-slots");
const rouletteGame = document.getElementById("casino-roulette");
const slotsGame = document.getElementById("casino-slots");
const casinoTabs = [rouletteTab, slotsTab];
const slotReels = [
  document.getElementById("slot-reel-1"),
  document.getElementById("slot-reel-2"),
  document.getElementById("slot-reel-3")
];

function selectCasinoGame(selectedTab) {
  const showRoulette = selectedTab === rouletteTab;
  rouletteTab.setAttribute("aria-selected", String(showRoulette));
  slotsTab.setAttribute("aria-selected", String(!showRoulette));
  rouletteGame.hidden = !showRoulette;
  slotsGame.hidden = showRoulette;
}

casinoTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectCasinoGame(tab));
  tab.addEventListener("keydown", (event) => {
    let nextIndex = index;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") nextIndex = (index + 1) % casinoTabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") nextIndex = (index + casinoTabs.length - 1) % casinoTabs.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = casinoTabs.length - 1;
    else return;
    event.preventDefault();
    casinoTabs[nextIndex].focus();
    selectCasinoGame(casinoTabs[nextIndex]);
  });
});

document.getElementById("casino-open").addEventListener("click", () => {
  updateCasinoBalance();
  casinoDialog.showModal();
  (rouletteTab.getAttribute("aria-selected") === "true" ? rouletteTab : slotsTab).focus();
});
document.getElementById("casino-close").addEventListener("click", () => casinoDialog.close());
document.getElementById("casino-reset").addEventListener("click", () => {
  casinoBalance = CASINO_STARTING_BALANCE;
  updateCasinoBalance();
  saveCasinoBalance();
  showToast("Pokladna doplněna na 1 000 virtuálních žetonů.");
});
document.getElementById("roulette-bet-type").addEventListener("change", (event) => {
  document.getElementById("roulette-number-wrap").hidden = event.currentTarget.value !== "number";
});

rouletteSpinButton.addEventListener("click", () => {
  const betType = document.getElementById("roulette-bet-type").value;
  const chosenNumber = Number(document.getElementById("roulette-number").value);
  if (betType === "number" && (!Number.isInteger(chosenNumber) || chosenNumber < 0 || chosenNumber > 36)) {
    showToast("Vyber číslo od 0 do 36.");
    document.getElementById("roulette-number").focus();
    return;
  }

  const stake = withdrawStake(document.getElementById("roulette-stake"));
  if (stake === null) return;
  const winningIndex = Math.floor(Math.random() * ROULETTE_ORDER.length);
  const winningNumber = ROULETTE_ORDER[winningIndex];
  const winningColor = getRouletteColor(winningNumber);
  const segmentAngle = 360 / ROULETTE_ORDER.length;
  const currentAngle = ((rouletteRotation % 360) + 360) % 360;
  const alignment = (360 - ((winningIndex * segmentAngle + currentAngle) % 360)) % 360;
  rouletteRotation += alignment + (6 + Math.floor(Math.random() * 3)) * 360;
  const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 4800;
  setCasinoBusy(true);
  rouletteResult.textContent = "Kolo se roztáčí…";
  rouletteResult.classList.remove("has-winner");
  rouletteSpinButton.textContent = "Kolo se točí…";
  rouletteWheel.style.transitionDuration = `${duration}ms`;
  rouletteWheel.style.transform = `rotate(${rouletteRotation}deg)`;
  rouletteBallRotation -= (8 + Math.floor(Math.random() * 3)) * 360;
  rouletteBall.style.transitionDuration = `${duration}ms`;
  rouletteBall.style.transform = `rotate(${rouletteBallRotation}deg) translateY(var(--ball-radius))`;

  window.setTimeout(() => {
    let payout = 0;
    if (betType === "number" && winningNumber === chosenNumber) payout = stake * 36;
    else if (betType === winningColor && (betType === "red" || betType === "black")) payout = stake * 2;
    else if (betType === "even" && winningNumber !== 0 && winningNumber % 2 === 0) payout = stake * 2;
    else if (betType === "odd" && winningNumber % 2 === 1) payout = stake * 2;

    if (payout > 0) {
      casinoBalance += payout;
      saveCasinoBalance();
    }
    updateCasinoBalance();
    const colorName = winningColor === "green" ? "zelená" : winningColor === "red" ? "červená" : "černá";
    rouletteResult.textContent = payout > 0
      ? `Padla ${winningNumber} (${colorName}) — vrací se ${formatCredits(payout)} žetonů.`
      : `Padla ${winningNumber} (${colorName}) — sázka propadá.`;
    rouletteResult.classList.toggle("has-winner", payout > 0);
    rouletteSpinButton.textContent = "Roztočit znovu";
    setCasinoBusy(false);
  }, duration);
});
slotsSpinButton.addEventListener("click", () => {
  const stake = withdrawStake(document.getElementById("slots-stake"));
  if (stake === null) return;
  const result = Array.from({ length: 3 }, () => SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)]);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const stopDelays = reducedMotion ? [0, 0, 0] : [900, 1250, 1600];
  const reelIntervals = [];
  setCasinoBusy(true);
  document.getElementById("slots-result").textContent = "Válce se roztáčejí…";
  document.getElementById("slots-result").classList.remove("has-winner");
  slotsSpinButton.textContent = "Automat se točí…";

  slotReels.forEach((reel, index) => {
    if (!reducedMotion) {
      reel.classList.add("is-spinning");
      reelIntervals[index] = window.setInterval(() => {
        reel.textContent = SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)];
      }, 90);
    }
    window.setTimeout(() => {
      window.clearInterval(reelIntervals[index]);
      reel.textContent = result[index];
      reel.classList.remove("is-spinning");
    }, stopDelays[index]);
  });

  window.setTimeout(() => {
    const cherryCount = result.filter((symbol) => symbol === "🍒").length;
    const allSame = result.every((symbol) => symbol === result[0]);
    const payout = cherryCount === 3 ? stake * 10 : allSame ? stake * 5 : cherryCount === 2 ? stake * 2 : 0;
    if (payout > 0) {
      casinoBalance += payout;
      saveCasinoBalance();
    }
    updateCasinoBalance();
    document.getElementById("slots-result").textContent = payout > 0
      ? `Výhra! Vrací se ${formatCredits(payout)} žetonů.`
      : "Tentokrát bez výhry. Zkus to znovu.";
    document.getElementById("slots-result").classList.toggle("has-winner", payout > 0);
    slotsSpinButton.textContent = "Zatočit znovu";
    setCasinoBusy(false);
  }, reducedMotion ? 0 : 1750);
});
renderRouletteWheel();
updateCasinoBalance();
updateDateHeading();
renderTasks();

if ("serviceWorker" in navigator && window.isSecureContext && window.location.protocol !== "file:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js", { updateViaCache: "none" })
      .then((registration) => {
        if (navigator.onLine) {
          return registration.update().catch((error) => {
            console.warn("Kontrolu aktualizace aplikace se nepodařilo dokončit:", error);
          });
        }
      })
      .catch((error) => {
        console.error("Registrace offline režimu selhala:", error);
        showToast("Offline režim se nepodařilo připravit. Aplikace zůstává dostupná online.");
      });
  });
}
