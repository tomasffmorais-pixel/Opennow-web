const $ = (id) => document.getElementById(id);
const GAME_ORIGIN = "https://www.roblox.com";

function isRobloxUrl(value) {
  try {
    const url = new URL(value.startsWith("http") ? value : "https://" + value);
    return url.protocol === "https:" &&
      (url.hostname === "roblox.com" || url.hostname.endsWith(".roblox.com"));
  } catch {
    return false;
  }
}

function resolveTarget(value) {
  const input = value.trim();
  if (/^\d{1,20}$/.test(input)) {
    return { url: GAME_ORIGIN + "/games/" + input, description: "A abrir a página oficial desta experiência." };
  }

  if (isRobloxUrl(input)) {
    const url = new URL(input.startsWith("http") ? input : "https://" + input);
    const gameMatch = url.pathname.match(/\/games\/(\d{1,20})/i);
    if (gameMatch) {
      return { url: GAME_ORIGIN + "/games/" + gameMatch[1], description: "A abrir a página oficial desta experiência." };
    }
    return { url: url.href, description: "A abrir a ligação oficial da Roblox." };
  }

  return {
    url: GAME_ORIGIN + "/discover/?Keyword=" + encodeURIComponent(input),
    description: "A abrir a pesquisa oficial da Roblox. Escolhe a experiência certa nos resultados."
  };
}

function launch(value) {
  const target = resolveTarget(value);
  $("resultText").textContent = target.description;
  $("resultLink").href = target.url;
  $("openResult").hidden = false;

  const opened = window.open(target.url, "_blank");
  if (opened) {
    opened.opener = null;
    $("launchHint").textContent = "A Roblox abriu num novo separador. Procura «Jogar no navegador» na página da experiência, se estiver disponível.";
  } else {
    $("launchHint").textContent = "O navegador bloqueou a nova janela. Usa o botão «Abrir Roblox» abaixo.";
  }
}

$("launchForm").addEventListener("submit", (event) => {
  event.preventDefault();
  const value = $("gameInput").value;
  if (!value.trim()) return;
  launch(value);
});

function describeCompatibility() {
  const ua = navigator.userAgent || "";
  const iOS = /iPhone|iPad|iPod/i.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const windows = /Windows/i.test(ua);
  const mac = /Macintosh|Mac OS X/i.test(ua) && !iOS;
  const chrome = /Chrome\//i.test(ua) && !/Edg\//i.test(ua) && !/OPR\//i.test(ua);
  const status = $("compatStatus");

  if (iOS) {
    status.textContent = "Estás num iPhone/iPad. A Roblox ainda não disponibiliza o Web Play nestes dispositivos.";
    return;
  }
  if (!chrome) {
    status.textContent = "Para usar Web Play, a Roblox exige a versão mais recente do Google Chrome.";
    return;
  }
  if (android) {
    status.textContent = "Chrome no Android detetado. O Web Play pode funcionar em dispositivos compatíveis e em contas com acesso à beta.";
    return;
  }
  if (windows || mac) {
    status.textContent = "Chrome no computador detetado. O Web Play pode funcionar se o equipamento cumprir os requisitos e a tua conta tiver acesso.";
    return;
  }
  status.textContent = "O Web Play está atualmente disponível no Chrome para Windows, Mac e Android, sujeito aos requisitos e disponibilidade da conta.";
}

describeCompatibility();