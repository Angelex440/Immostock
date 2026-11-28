// Módulo 5: Navegación entre Home Page, Login y Panel Principal de Immostock

const SESSION_KEY = "immostock_session_v2";

function getSession() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.username ? parsed : null;
  } catch (e) {
    return null;
  }
}

function saveSession(session) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch (e) {}
}

function clearSession() {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch (e) {}
}

function inferRoleFromUsername(username) {
  const clean = String(username || "").trim().toUpperCase();
  const match = clean.match(/^RESP-0[1-9]$/);
  if (match) return match[0];
  return "ADMIN";
}

function syncHomeMetrics() {
  if (typeof state === "undefined") return;
  const activeCount = (state.inventario || []).filter(
    i => i.Estado_gestion !== "De baja" && i.Estado_gestion !== "Vendido en saldos"
  ).length;
  const elItems = document.getElementById("homeStatItems");
  const elProjs = document.getElementById("homeStatProjects");
  const elMovs = document.getElementById("homeStatMovs");
  if (elItems) elItems.textContent = activeCount.toLocaleString("es-CO");
  if (elProjs) elProjs.textContent = String((state.proyectos || []).length);
  if (elMovs) elMovs.textContent = String((state.movimientos || []).length);
}

function syncSessionUI() {
  const session = getSession();
  const userLabel = document.getElementById("activeUserLabel");
  const homeNavBtn = document.getElementById("homeNavCta");
  const homeHeroBtn = document.getElementById("homeHeroCta");

  if (userLabel) {
    userLabel.textContent = session ? session.username : "Invitado";
  }

  const label = session ? "Ir al panel" : "Iniciar sesión";
  if (homeNavBtn) homeNavBtn.textContent = label;
  if (homeHeroBtn) {
    const span = homeHeroBtn.querySelector("span");
    if (span) span.textContent = session ? "Entrar a Immostock" : "Iniciar sesión";
  }
}

function showScreen(screen) {
  const home = document.getElementById("homeScreen");
  const login = document.getElementById("loginScreen");
  const app = document.getElementById("appShell");

  if (!home || !login || !app) return;

  home.classList.toggle("hidden", screen !== "home");
  login.classList.toggle("hidden", screen !== "login");
  app.classList.toggle("hidden", screen !== "app");

  if (screen === "home") {
    syncHomeMetrics();
    syncSessionUI();
    window.scrollTo({ top: 0, behavior: "instant" });
  } else if (screen === "login") {
    const errEl = document.getElementById("loginError");
    if (errEl) errEl.classList.add("hidden");
    const userInput = document.getElementById("loginUser");
    if (userInput) setTimeout(() => userInput.focus(), 40);
    window.scrollTo({ top: 0, behavior: "instant" });
  } else if (screen === "app") {
    syncSessionUI();
    if (typeof render === "function") render();
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

function openHomeAction() {
  const session = getSession();
  if (session) {
    showScreen("app");
  } else {
    showScreen("login");
  }
}

function logoutImmostock() {
  clearSession();
  const passInput = document.getElementById("loginPass");
  if (passInput) passInput.value = "";
  syncSessionUI();
  showScreen("home");
  if (typeof toast === "function") {
    toast("Sesión cerrada correctamente.", "ok");
  }
}

function initAuth() {
  const form = document.getElementById("loginForm");
  const userInput = document.getElementById("loginUser");
  const passInput = document.getElementById("loginPass");
  const errBox = document.getElementById("loginError");
  const errText = document.getElementById("loginErrorText");
  const toggleBtn = document.getElementById("toggleLoginPass");

  if (toggleBtn && passInput) {
    toggleBtn.addEventListener("click", () => {
      const showing = passInput.type === "text";
      passInput.type = showing ? "password" : "text";
      toggleBtn.setAttribute("aria-label", showing ? "Mostrar contraseña" : "Ocultar contraseña");
      const iconEye = document.getElementById("passIconEye");
      const iconSlash = document.getElementById("passIconEyeSlash");
      if (iconEye && iconSlash) {
        iconEye.classList.toggle("hidden", !showing);
        iconSlash.classList.toggle("hidden", showing);
      }
    });
  }

  const hideError = () => {
    if (errBox) errBox.classList.add("hidden");
  };

  if (userInput) userInput.addEventListener("input", hideError);
  if (passInput) passInput.addEventListener("input", hideError);

  if (form) {
    form.addEventListener("submit", e => {
      e.preventDefault();
      const username = (userInput ? userInput.value : "").trim();
      const password = passInput ? passInput.value : "";

      if (!username || !password.trim()) {
        if (errText) errText.textContent = "Ingresa tu usuario y contraseña para continuar.";
        if (errBox) errBox.classList.remove("hidden");
        return;
      }

      if (password.length < 3) {
        if (errText) errText.textContent = "La contraseña debe tener al menos 3 caracteres.";
        if (errBox) errBox.classList.remove("hidden");
        return;
      }

      const role = inferRoleFromUsername(username);
      saveSession({ username, role, loginAt: new Date().toISOString() });

      if (typeof ui !== "undefined") {
        ui.role = role;
        ui.roleGlobalConsult = false;
        ui.view = "dashboard";
        ui.invPage = 1;
      }
      const roleSelect = document.getElementById("roleSelect");
      if (roleSelect) roleSelect.value = role;

      if (passInput) passInput.value = "";
      showScreen("app");
      if (typeof toast === "function") {
        toast(`Bienvenido a Immostock, ${username}.`, "ok");
      }
    });
  }

  const existing = getSession();
  syncHomeMetrics();
  syncSessionUI();
  if (existing) {
    if (typeof ui !== "undefined") {
      ui.role = existing.role || "ADMIN";
    }
    const roleSelect = document.getElementById("roleSelect");
    if (roleSelect) roleSelect.value = existing.role || "ADMIN";
    showScreen("app");
  } else {
    showScreen("home");
  }
}

initAuth();
