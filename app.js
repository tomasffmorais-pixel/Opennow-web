const GAMES = [
  {
    id: "4924922222",
    slug: "Brookhaven-RP",
    name: "Brookhaven 🏡RP",
    category: "roleplay",
    categoryLabel: "Roleplay",
    description: "Cria a tua história, explora a cidade e vive aventuras com amigos.",
    icon: "🏡",
    art: "city",
    tag: "MUNDO ABERTO"
  },
  {
    id: "920587237",
    slug: "Adopt-Me",
    name: "Adopt Me!",
    category: "social",
    categoryLabel: "Social",
    description: "Adota animais, constrói a tua casa e descobre um mundo cheio de surpresas.",
    icon: "🐾",
    art: "pets",
    tag: "ANIMAIS & AMIGOS"
  },
  {
    id: "69184822",
    slug: "Theme-Park-Tycoon-2",
    name: "Theme Park Tycoon 2",
    category: "building",
    categoryLabel: "Construção",
    description: "Constrói um parque de diversões e desenha atrações com os teus amigos.",
    icon: "🎢",
    art: "park",
    tag: "CONSTRÓI O TEU PARQUE"
  }
];

const STORAGE_KEY = "playnow-favorites-v1";
const gameGrid = document.getElementById("gameGrid");
const catalogStatus = document.getElementById("catalogStatus");
const emptyState = document.getElementById("emptyState");
const catalogSearch = document.getElementById("catalogSearch");
const favoritesToggle = document.getElementById("favoritesToggle");
const favoriteCount = document.getElementById("favoriteCount");
const toast = document.getElementById("toast");

let activeFilter = "all";
let showFavoritesOnly = false;
let favorites = readFavorites();
let toastTimer;

function readFavorites() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return new Set(Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : []);
  } catch {
    return new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Array.from(favorites)));
  } catch {
    showToast("Não foi possível guardar favoritos neste navegador.");
  }
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function gameCard(game) {
  const isFavorite = favorites.has(game.id);
  const title = escapeHTML(game.name);
  return [
    '<article class="game-card">',
      '<div class="game-art art-', game.art, '">',
        '<span class="art-tag">', escapeHTML(game.tag), '</span>',
        '<span class="art-symbol" aria-hidden="true">', game.icon, '</span>',
        '<button class="favorite-btn" type="button" data-favorite="', game.id, '" aria-label="',
          isFavorite ? "Remover " + title + " dos favoritos" : "Adicionar " + title + " aos favoritos",
          '" aria-pressed="', String(isFavorite), '">', isFavorite ? "♥" : "♡", '</button>',
      '</div>',
      '<div class="game-info">',
        '<div class="game-title-row"><h3 class="game-title">', title, '</h3></div>',
        '<div class="game-category">', escapeHTML(game.categoryLabel), '</div>',
        '<p class="game-description">', escapeHTML(game.description), '</p>',
        '<a class="game-open" href="https://www.roblox.com/games/', game.id, '/', game.slug,
          '" target="_blank" rel="noopener noreferrer">Abrir na Roblox <span aria-hidden="true">↗</span></a>',
      '</div>',
    '</article>'
  ].join("");
}

function renderGames() {
  const query = catalogSearch.value.trim().toLocaleLowerCase("pt-PT");
  const visibleGames = GAMES.filter((game) => {
    const matchesCategory = activeFilter === "all" || game.category === activeFilter;
    const matchesFavorites = !showFavoritesOnly || favorites.has(game.id);
    const searchable = (game.name + " " + game.categoryLabel + " " + game.description).toLocaleLowerCase("pt-PT");
    const matchesSearch = !query || searchable.includes(query);
    return matchesCategory && matchesFavorites && matchesSearch;
  });

  gameGrid.innerHTML = visibleGames.map(gameCard).join("");
  emptyState.hidden = visibleGames.length !== 0;
  catalogStatus.textContent = visibleGames.length + (visibleGames.length === 1 ? " experiência apresentada" : " experiências apresentadas");
  favoriteCount.textContent = String(favorites.size);
  favoritesToggle.setAttribute("aria-pressed", String(showFavoritesOnly));
}

function toggleFavorite(id) {
  if (favorites.has(id)) {
    favorites.delete(id);
    showToast("Removido dos favoritos.");
  } else {
    favorites.add(id);
    showToast("Guardado nos favoritos.");
  }
  saveFavorites();
  renderGames();
}

function openRobloxGame(id) {
  const safeId = String(id).match(/^\d{1,20}$/);
  if (!safeId) {
    showToast("Esse ID não parece ser válido. Confirma o link ou o número.");
    return;
  }
  const url = "https://www.roblox.com/games/" + safeId[0];
  window.open(url, "_blank", "noopener,noreferrer");
}

function handleQuickLaunch(value) {
  const input = value.trim();
  if (!input) return;

  if (/^\d{1,20}$/.test(input)) {
    openRobloxGame(input);
    return;
  }

  const isRobloxUrl = /^(https?:\/\/)?([a-z0-9-]+\.)*roblox\.com\//i.test(input);
  if (isRobloxUrl) {
    const match = input.match(/roblox\.com\/(?:[a-z]{2}\/)?games\/(\d{1,20})/i);
    if (match) {
      openRobloxGame(match[1]);
      return;
    }
    showToast("Cola o link de uma página de jogo Roblox, com /games/ e o respetivo ID.");
    return;
  }

  const searchUrl = "https://www.roblox.com/discover/?Keyword=" + encodeURIComponent(input);
  window.open(searchUrl, "_blank", "noopener,noreferrer");
}

document.querySelectorAll("[data-filter]").forEach((button) => {
  button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll("[data-filter]").forEach((item) => {
      item.classList.toggle("selected", item === button);
    });
    renderGames();
  });
});

gameGrid.addEventListener("click", (event) => {
  const button = event.target.closest("[data-favorite]");
  if (!button) return;
  toggleFavorite(button.dataset.favorite);
});

catalogSearch.addEventListener("input", renderGames);

favoritesToggle.addEventListener("click", () => {
  showFavoritesOnly = !showFavoritesOnly;
  document.getElementById("favoritos")?.scrollIntoView?.({ behavior: "smooth", block: "nearest" });
  renderGames();
  if (showFavoritesOnly) {
    showToast("A mostrar os teus favoritos guardados neste dispositivo.");
  }
});

document.getElementById("quickLaunchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  handleQuickLaunch(document.getElementById("quickInput").value);
});

document.getElementById("menuToggle").addEventListener("click", () => {
  const menu = document.getElementById("mainNav");
  const isOpen = menu.classList.toggle("open");
  document.getElementById("menuToggle").setAttribute("aria-expanded", String(isOpen));
});

document.querySelectorAll(".main-nav a").forEach((link) => {
  link.addEventListener("click", () => {
    document.getElementById("mainNav").classList.remove("open");
    document.getElementById("menuToggle").setAttribute("aria-expanded", "false");
  });
});

document.getElementById("year").textContent = String(new Date().getFullYear());
renderGames();