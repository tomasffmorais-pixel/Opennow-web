const API_BASE = "https://playnow-cloud-api.onrender.com";
const $ = (id) => document.getElementById(id);
function show(data) {
  $("apiMetric").textContent = data.online ? "Online" : "Indisponível";
  $("apiDescription").textContent = data.online ? "A API respondeu corretamente." : "Não foi possível contactar a API de controlo.";
  $("gpuMetric").textContent = String(data.gpuWorkers ?? 0);
  $("gpuDescription").textContent = data.gpuWorkers > 0 ? "Nós registados no gestor." : "Nenhuma máquina remota registada.";
  $("sessionMetric").textContent = String(data.activeSessions ?? 0);
  $("overallStatus").textContent = data.status;
  $("launchMessage").textContent = data.message;
  $("apiNotice").textContent = data.online
    ? "Estado atualizado. O arranque continua bloqueado até existir GPU e gateway de streaming seguro."
    : "A API não respondeu. O PlayNOW Cloud mantém o arranque desativado por segurança.";
  $("startButton").disabled = true;
}
async function refresh() {
  try {
    const response = await fetch(API_BASE + "/api/v1/capacity", {
      headers: { Accept: "application/json" }, cache: "no-store", signal: AbortSignal.timeout(8000)
    });
    if (!response.ok) throw new Error("API indisponível");
    const data = await response.json();
    show({
      online: true,
      status: data.status === "ready" ? "Capacidade disponível — ainda bloqueada para validação" : "Infraestrutura incompleta",
      gpuWorkers: Number.isInteger(data.gpuWorkers) ? data.gpuWorkers : 0,
      activeSessions: Number.isInteger(data.activeSessions) ? data.activeSessions : 0,
      message: data.message || "Ainda não existe uma máquina GPU ligada. Nenhuma sessão pode ser iniciada."
    });
  } catch {
    show({ online: false, status: "API indisponível", gpuWorkers: 0, activeSessions: 0, message: "Não existe ligação à API. Nenhuma sessão será iniciada." });
  }
}
$("startButton").addEventListener("click", () => {
  $("apiNotice").textContent = "O arranque está desativado até a infraestrutura real ser provisionada e testada.";
});
refresh();
window.setInterval(refresh, 30000);