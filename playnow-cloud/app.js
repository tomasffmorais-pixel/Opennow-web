const GAMES = [
  { id: "4924922222", title: "Brookhaven RP", category: "Roleplay", emoji: "🏡", art: "brookhaven", description: "Explora uma cidade, visita lugares e cria a tua própria história." },
  { id: "920587237", title: "Adopt Me!", category: "Social", emoji: "🐾", art: "adopt", description: "Cuida de animais de estimação e partilha aventuras com amigos." },
  { id: "69184822", title: "Theme Park Tycoon 2", category: "Construção", emoji: "🎢", art: "park", description: "Constrói e gere o teu próprio parque de diversões." }
];

const STORAGE_KEYS = {
  favorites: "playnow.favorites.v1",
  recent: "playnow.recent.v1",
  session: "playnow.session.v1"
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    showLaunchMessage("O navegador não permitiu guardar esta preferência neste dispositivo.", "https://www.roblox.com/");
  }
}

function getGame(id) {
  return GAMES.find(function (game) { return game.id === String(id); });
}

let favorites = new Set(readStorage(STORAGE_KEYS.favorites, []).filter(function (id) {
  return GAMES.some(function (game) { return game.id === String(id); });
}).map(String));
let recent = readStorage(STORAGE_KEYS.recent, []).filter(function (item) {
  return item && getGame(item.id);
}).slice(0, 6);
let activeSession = readStorage(STORAGE_KEYS.session, null);
if (!activeSession || !getGame(activeSession.gameId) || !Number.isFinite(activeSession.startedAt)) activeSession = null;

let activeCategory = "Todos";
let installPrompt = null;
let installMessageTimeout = null;

const elements = {
  gamesGrid: document.getElementById("gamesGrid"),
  favoritesGrid: document.getElementById("favoritesGrid"),
  emptyGames: document.getElementById("emptyGames"),
  emptyFavorites: document.getElementById("emptyFavorites"),
  searchInput: document.getElementById("searchInput"),
  libraryCount: document.getElementById("libraryCount"),
  favoriteCount: document.getElementById("favoriteCount"),
  sessionPanel: document.getElementById("sessionPanel"),
  sessionGameName: document.getElementById("sessionGameName"),
  sessionClock: document.getElementById("sessionClock"),
  installMessage: document.getElementById("installMessage"),
  launchMessage: document.getElementById("launchMessage"),
  launchMessageText: document.getElementById("launchMessageText"),
  launchFallback: document.getElementById("launchFallback")
};

function formatDuration(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map(function (value) {
    return String(value).padStart(2, "0");
  }).join(":");
}

function renderCard(game) {
  const isFavorite = favorites.has(game.id);
  const card = document.createElement("article");
  card.className = "game-card";
  card.innerHTML =
    '<div class="game-art art-' + game.art + '"><span aria-hidden="true">' + game.emoji + '</span></div>' +
    '<div class="card-body">' +
      '<div class="card-meta"><span class="card-category">' + game.category.toUpperCase() + '</span>' +
      '<button class="favorite-btn" type="button" data-favorite="' + game.id + '" aria-label="' + (isFavorite ? "Remover " : "Guardar ") + game.title + (isFavorite ? " dos favoritos" : " nos favoritos") + '" aria-pressed="' + String(isFavorite) + '">' + (isFavorite ? "♥" : "♡") + '</button></div>' +
      '<h3>' + game.title + '</h3><p>' + game.description + '</p>' +
      '<div class="card-actions"><a class="play-link" data-launch="' + game.id + '" href="https://www.roblox.com/games/' + game.id + '" target="_blank" rel="noopener noreferrer">Abrir jogo ↗</a><span class="card-category-note">Roblox</span></div>' +
    '</div>';
  return card;
}

function renderGames() {
  const query = elements.searchInput.value.trim().toLocaleLowerCase("pt-PT");
  let visible = GAMES.filter(function (game) {
    const matchesText = !query || (game.title + " " + game.category + " " + game.description).toLocaleLowerCase("pt-PT").includes(query);
    const matchesCategory = activeCategory === "Todos" ||
      (activeCategory === "Favoritos" ? favorites.has(game.id) : game.category === activeCategory);
    return matchesText && matchesCategory;
  });

  elements.gamesGrid.replaceChildren();
  visible.forEach(function (game) { elements.gamesGrid.appendChild(renderCard(game)); });
  elements.emptyGames.hidden = visible.length > 0;
  elements.libraryCount.textContent = visible.length + (visible.length === 1 ? " experiência nesta seleção." : " experiências nesta seleção.");
  elements.favoriteCount.textContent = String(favorites.size);
  document.querySelectorAll("[data-category]").forEach(function (button) {
    const selected = button.dataset.category === activeCategory;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });

  const searchLink = document.getElementById("emptySearchLink");
  searchLink.href = "https://www.roblox.com/discover/?Keyword=" + encodeURIComponent(elements.searchInput.value.trim());
}

function renderFavorites() {
  elements.favoritesGrid.replaceChildren();
  const savedGames = GAMES.filter(function (game) { return favorites.has(game.id); });
  savedGames.forEach(function (game) { elements.favoritesGrid.appendChild(renderCard(game)); });
  elements.emptyFavorites.hidden = savedGames.length > 0;
}

function renderRecent() {
  const list = document.getElementById("recentList");
  list.replaceChildren();
  const unique = [];
  recent.forEach(function (item) {
    if (!unique.some(function (known) { return known.id === item.id; })) unique.push(item);
  });
  if (!unique.length) {
    const note = document.createElement("p");
    note.className = "muted-copy";
    note.textContent = "Os jogos que abrires aparecem aqui.";
    list.appendChild(note);
    return;
  }
  unique.slice(0, 6).forEach(function (item) {
    const game = getGame(item.id);
    if (!game) return;
    const entry = document.createElement("div");
    entry.className = "recent-item";
    entry.innerHTML = '<span aria-hidden="true">' + game.emoji + '</span><strong>' + game.title + '</strong><a data-launch="' + game.id + '" href="https://www.roblox.com/games/' + game.id + '" target="_blank" rel="noopener noreferrer">Abrir ↗</a>';
    list.appendChild(entry);
  });
}

function updateSessionDisplay() {
  if (!activeSession) {
    elements.sessionPanel.hidden = true;
    return;
  }
  const game = getGame(activeSession.gameId);
  if (!game) {
    activeSession = null;
    writeStorage(STORAGE_KEYS.session, null);
    elements.sessionPanel.hidden = true;
    return;
  }
  elements.sessionPanel.hidden = false;
  elements.sessionGameName.textContent = game.title;
  const seconds = Math.max(0, Math.floor((Date.now() - activeSession.startedAt) / 1000));
  elements.sessionClock.textContent = formatDuration(seconds);
}

function addRecent(gameId) {
  recent = [{ id: String(gameId), openedAt: Date.now() }].concat(recent.filter(function (item) {
    return String(item.id) !== String(gameId);
  })).slice(0, 6);
  writeStorage(STORAGE_KEYS.recent, recent);
  renderRecent();
}

function startSession(gameId) {
  if (!getGame(gameId)) return;
  activeSession = { gameId: String(gameId), startedAt: Date.now() };
  writeStorage(STORAGE_KEYS.session, activeSession);
  addRecent(gameId);
  updateSessionDisplay();
}

function finishSession() {
  if (!activeSession) return;
  const seconds = Math.max(0, Math.floor((Date.now() - activeSession.startedAt) / 1000));
  const game = getGame(activeSession.gameId);
  activeSession = null;
  writeStorage(STORAGE_KEYS.session, null);
  updateSessionDisplay();
  if (game) showLaunchMessage("Sessão de " + game.title + " terminada. Tempo contado neste dispositivo: " + formatDuration(seconds) + ".", "https://www.roblox.com/");
}

function showLaunchMessage(message, url) {
  elements.launchMessageText.textContent = message;
  elements.launchFallback.href = url || "https://www.roblox.com/discover";
  elements.launchMessage.hidden = false;
}

function openExternal(url) {
  const link = document.createElement("a");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.hidden = true;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

function resolveSearchTarget(value) {
  const input = value.trim();
  if (/^\\d{1,20}$/.test(input)) {
    return "https://www.roblox.com/games/" + input;
  }

  const looksLikeUrl = /^https?:\\/\\//i.test(input) || /^(www\\.)?roblox\\.com\\//i.test(input);
  if (looksLikeUrl) {
    let url;
    try {
      url = new URL(/^https?:\\/\\//i.test(input) ? input : "https://" + input);
    } catch {
      throw new Error("A ligação não parece válida.");
    }
    const allowedHosts = ["roblox.com", "www.roblox.com", "m.roblox.com"];
    if (url.protocol !== "https:" || !allowedHosts.includes(url.hostname.toLowerCase())) {
      throw new Error("Por segurança, só aceitamos ligações HTTPS do domínio roblox.com.");
    }
    const gameMatch = url.pathname.match(/\\/games\\/(\\d{1,20})/i);
    if (gameMatch) return "https://www.roblox.com/games/" + gameMatch[1];
    return url.href;
  }

  return "https://www.roblox.com/discover/?Keyword=" + encodeURIComponent(input);
}

document.getElementById("searchForm").addEventListener("submit", function (event) {
  event.preventDefault();
  const value = elements.searchInput.value.trim();
  if (!value) {
    elements.searchInput.focus();
    return;
  }
  let target;
  try {
    target = resolveSearchTarget(value);
  } catch (error) {
    showLaunchMessage(error.message, "https://www.roblox.com/discover");
    return;
  }
  const game = GAMES.find(function (item) { return item.id === value; }) ||
    GAMES.find(function (item) { return target === "https://www.roblox.com/games/" + item.id; });
  if (game) startSession(game.id);
  openExternal(target);
  showLaunchMessage("A Roblox abriu num novo separador. Para usar Web Play, procura «Jogar no navegador» na página da experiência, se a opção estiver disponível.", target);
});

elements.searchInput.addEventListener("input", renderGames);

document.getElementById("categoryFilters").addEventListener("click", function (event) {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  activeCategory = button.dataset.category;
  renderGames();
});

function handleGameGridClick(event) {
  const favoriteButton = event.target.closest("[data-favorite]");
  if (favoriteButton) {
    const gameId = String(favoriteButton.dataset.favorite);
    if (favorites.has(gameId)) favorites.delete(gameId);
    else favorites.add(gameId);
    writeStorage(STORAGE_KEYS.favorites, Array.from(favorites));
    renderGames();
    renderFavorites();
    return;
  }
  const launchLink = event.target.closest("[data-launch]");
  if (launchLink) {
    startSession(String(launchLink.dataset.launch));
    showLaunchMessage("A Roblox abriu num novo separador. A opção «Jogar no navegador» depende da disponibilidade na tua conta e dispositivo.", launchLink.href);
  }
}
elements.gamesGrid.addEventListener("click", handleGameGridClick);
elements.favoritesGrid.addEventListener("click", handleGameGridClick);
document.querySelector(".hero-feature").addEventListener("click", function (event) {
  const launchLink = event.target.closest("[data-launch]");
  if (!launchLink) return;
  startSession(String(launchLink.dataset.launch));
  showLaunchMessage("A Roblox abriu num novo separador. Confirma se «Jogar no navegador» está disponível.", launchLink.href);
});
document.getElementById("recentList").addEventListener("click", function (event) {
  const launchLink = event.target.closest("[data-launch]");
  if (!launchLink) return;
  startSession(String(launchLink.dataset.launch));
  showLaunchMessage("A Roblox abriu num novo separador.", launchLink.href);
});

document.getElementById("endSessionBtn").addEventListener("click", finishSession);
document.getElementById("clearRecentBtn").addEventListener("click", function () {
  recent = [];
  writeStorage(STORAGE_KEYS.recent, recent);
  renderRecent();
});

function describeDeviceSupport() {
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const windows = /Windows/i.test(ua);
  const mac = /Macintosh|Mac OS X/i.test(ua) && !ios;
  const chrome = /Chrome\\//i.test(ua) && !/Edg\\//i.test(ua) && !/OPR\\//i.test(ua);
  const title = document.getElementById("deviceStatusTitle");
  const text = document.getElementById("deviceStatusText");

  if (ios) {
    title.textContent = "Web Play não disponível no iPhone/iPad";
    text.textContent = "A Roblox ainda está a testar suporte para estes dispositivos.";
  } else if (chrome && (windows || mac || android)) {
    title.textContent = "Chrome compatível detetado";
    text.textContent = "Ainda depende dos requisitos e do acesso à beta na tua conta.";
  } else {
    title.textContent = "Verifica a compatibilidade Web Play";
    text.textContent = "A Roblox indica Chrome em Windows, Mac e Android.";
  }
}

function isInstalled() {
  return window.matchMedia("(display-mode: standalone)").matches ||
    (navigator.standalone === true);
}

function showInstallMessage(message) {
  elements.installMessage.textContent = message;
  elements.installMessage.hidden = false;
  window.clearTimeout(installMessageTimeout);
  installMessageTimeout = window.setTimeout(function () {
    elements.installMessage.hidden = true;
  }, 9000);
}

document.getElementById("installBtn").addEventListener("click", async function () {
  if (isInstalled()) {
    showInstallMessage("O PlayNOW já está instalado neste dispositivo.");
    return;
  }
  if (installPrompt) {
    const prompt = installPrompt;
    installPrompt = null;
    try {
      await prompt.prompt();
      const choice = await prompt.userChoice;
      showInstallMessage(choice && choice.outcome === "accepted" ? "PlayNOW instalado." : "A instalação não foi concluída. Podes tentar novamente no menu do navegador.");
    } catch {
      showInstallMessage("Não foi possível abrir a instalação automática. Usa o menu do navegador.");
    }
    return;
  }
  const ua = navigator.userAgent || "";
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (ios) {
    showInstallMessage("No iPhone/iPad: abre esta página no Safari, toca em Partilhar e escolhe «Adicionar ao ecrã principal».");
  } else {
    showInstallMessage("Para instalar: abre o menu do Chrome ou Edge e escolhe «Instalar PlayNOW» ou «Adicionar ao ecrã principal», quando disponível.");
  }
});

window.addEventListener("beforeinstallprompt", function (event) {
  event.preventDefault();
  installPrompt = event;
  document.getElementById("installBtn").textContent = "Instalar app";
});
window.addEventListener("appinstalled", function () {
  installPrompt = null;
  document.getElementById("installBtn").textContent = "App instalada";
  showInstallMessage("PlayNOW foi instalado neste dispositivo.");
});
window.matchMedia("(display-mode: standalone)").addEventListener?.("change", function () {
  if (isInstalled()) document.getElementById("installBtn").textContent = "App instalada";
});

if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js").catch(function () {
      showInstallMessage("O modo offline não pôde ser ativado neste navegador.");
    });
  });
}

renderGames();
renderFavorites();
renderRecent();
updateSessionDisplay();
describeDeviceSupport();
window.setInterval(updateSessionDisplay, 1000);