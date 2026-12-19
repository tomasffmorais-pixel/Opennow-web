import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { JSX } from "react";
import type {
  GameInfo,
  PrintedWasteQueueData,
  PrintedWasteServerMapping,
  PrintedWasteZone,
} from "@shared/gfn";
import { isStandardGfnZone } from "@shared/gfn";

interface Props {
  game: GameInfo;
  initialQueueData?: PrintedWasteQueueData | null;
  onConfirm: (serverZoneId: string | null) => void;
  onCancel: () => void;
}

interface DisplayZone {
  zoneId: string;
  title: string;
  region: string;
  queuePosition: number;
  etaMs?: number;
  lastUpdated: number;
}

const REFRESH_INTERVAL_MS = 2 * 60 * 1000;
const STALE_AFTER_SECONDS = 15 * 60;
const REGION_LABELS: Record<string, { label: string; flag: string }> = {
  EU: { label: "Europa", flag: "🇪🇺" },
  Europe: { label: "Europa", flag: "🇪🇺" },
  US: { label: "América do Norte", flag: "🇺🇸" },
  "North America": { label: "América do Norte", flag: "🇺🇸" },
  CA: { label: "Canadá", flag: "🇨🇦" },
  Canada: { label: "Canadá", flag: "🇨🇦" },
  IN: { label: "Índia", flag: "🇮🇳" },
  India: { label: "Índia", flag: "🇮🇳" },
  JP: { label: "Japão", flag: "🇯🇵" },
  Japan: { label: "Japão", flag: "🇯🇵" },
  KR: { label: "Coreia do Sul", flag: "🇰🇷" },
  "South Korea": { label: "Coreia do Sul", flag: "🇰🇷" },
  THAI: { label: "Sudeste Asiático", flag: "🌏" },
  "Southeast Asia": { label: "Sudeste Asiático", flag: "🌏" },
  MY: { label: "Malásia", flag: "🇲🇾" },
  Malaysia: { label: "Malásia", flag: "🇲🇾" },
};
const REGION_ORDER = ["EU", "US", "CA", "IN", "JP", "KR", "THAI", "MY"];

function formatWait(etaMs?: number): string {
  if (typeof etaMs !== "number" || !Number.isFinite(etaMs) || etaMs < 0) return "Sem estimativa";
  if (etaMs === 0) return "A iniciar";
  const minutes = Math.max(1, Math.ceil(etaMs / 60_000));
  if (minutes < 60) return `~${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  return remainingMinutes ? `~${hours} h ${remainingMinutes} min` : `~${hours} h`;
}

function formatAge(timestampSeconds: number): string {
  const ageSeconds = Math.max(0, Math.floor(Date.now() / 1000 - timestampSeconds));
  if (ageSeconds < 60) return "Atualizado agora";
  if (ageSeconds < 3600) return `Atualizado há ${Math.floor(ageSeconds / 60)} min`;
  if (ageSeconds < 86_400) return `Atualizado há ${Math.floor(ageSeconds / 3600)} h`;
  return `Atualizado há ${Math.floor(ageSeconds / 86_400)} d`;
}

function isStale(timestampSeconds: number): boolean {
  return Date.now() / 1000 - timestampSeconds > STALE_AFTER_SECONDS;
}

export function QueueServerSelectModal({
  game,
  initialQueueData = null,
  onConfirm,
  onCancel,
}: Props): JSX.Element {
  const [queueData, setQueueData] = useState<PrintedWasteQueueData | null>(initialQueueData);
  const [mapping, setMapping] = useState<PrintedWasteServerMapping>({});
  const [mappingLoaded, setMappingLoaded] = useState(false);
  const [queueLoading, setQueueLoading] = useState(initialQueueData === null);
  const [queueError, setQueueError] = useState<string | null>(null);
  const [mappingWarning, setMappingWarning] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inFlightRef = useRef(false);
  const queueDataRef = useRef<PrintedWasteQueueData | null>(initialQueueData);

  const refreshQueue = useCallback(async (): Promise<void> => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    try {
      const data = await window.openNow.fetchPrintedWasteQueue();
      queueDataRef.current = data;
      setQueueData(data);
      setQueueError(null);
    } catch {
      if (!queueDataRef.current || Object.keys(queueDataRef.current).length === 0) {
        setQueueError("Não foi possível carregar as filas neste momento. Tenta novamente mais tarde.");
      } else {
        setQueueError("Não foi possível atualizar. A última informação disponível continua visível.");
      }
    } finally {
      inFlightRef.current = false;
      setQueueLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialQueueData === null) void refreshQueue();
  }, [initialQueueData, refreshQueue]);

  useEffect(() => {
    let cancelled = false;
    const loadMapping = async (): Promise<void> => {
      try {
        const data = await window.openNow.fetchPrintedWasteServerMapping();
        if (!cancelled) setMapping(data);
      } catch {
        if (!cancelled) setMappingWarning(true);
      } finally {
        if (!cancelled) setMappingLoaded(true);
      }
    };
    void loadMapping();
    const intervalId = window.setInterval(() => {
      void refreshQueue();
    }, REFRESH_INTERVAL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [refreshQueue]);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  const zones = useMemo<DisplayZone[]>(() => {
    if (!queueData) return [];
    return Object.entries(queueData)
      .filter(([zoneId, zone]) => (
        isStandardGfnZone(zoneId)
        && mapping[zoneId]?.nuked !== true
        && Number.isSafeInteger(zone.QueuePosition)
        && zone.QueuePosition >= 0
        && Number.isSafeInteger(zone["Last Updated"])
        && zone["Last Updated"] > 0
      ))
      .map(([zoneId, zone]: [string, PrintedWasteZone]) => {
        const meta = mapping[zoneId];
        return {
          zoneId,
          title: meta?.title?.trim() || zoneId,
          region: meta?.region?.trim() || zone.Region,
          queuePosition: zone.QueuePosition,
          etaMs: zone.eta,
          lastUpdated: zone["Last Updated"],
        };
      })
      .sort((a, b) => a.queuePosition - b.queuePosition || a.zoneId.localeCompare(b.zoneId));
  }, [queueData, mapping]);

  const groupedZones = useMemo(() => {
    const groups: Record<string, DisplayZone[]> = {};
    for (const zone of zones) (groups[zone.region] ??= []).push(zone);
    return groups;
  }, [zones]);

  const regionOrder = useMemo(() => {
    const present = Object.keys(groupedZones);
    return [
      ...REGION_ORDER.filter((region) => present.includes(region)),
      ...present.filter((region) => !REGION_ORDER.includes(region)).sort(),
    ];
  }, [groupedZones]);

  const handleKeyDown = useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") onCancel();
    if (event.key === "Enter" && (event.target as HTMLElement).tagName !== "BUTTON") onConfirm(null);
  }, [onCancel, onConfirm]);

  const handleContinue = useCallback(() => {
    // Preserve the region configured in the GeForce NOW account.
    onConfirm(null);
  }, [onConfirm]);

  return (
    <div
      style={overlayStyle}
      onClick={(event) => {
        if (event.target === event.currentTarget) onCancel();
      }}
      onKeyDown={handleKeyDown}
      ref={dialogRef}
      tabIndex={0}
      role="dialog"
      aria-modal="true"
      aria-labelledby="queue-server-select-title"
    >
      <div style={cardStyle}>
        <header style={headerStyle}>
          <div>
            <h2 id="queue-server-select-title" style={titleStyle}>Filas de servidores</h2>
            <p style={subtitleStyle}>{game.title} · Estado público das filas gratuitas</p>
          </div>
          <button type="button" onClick={onCancel} style={closeButtonStyle} aria-label="Fechar">×</button>
        </header>

        <div style={noticeStyle}>
          Escolhe “Selecionar” para iniciar na zona indicada. A NVIDIA continua a gerir a atribuição do equipamento e a fila; esta escolha não contorna a espera.
        </div>

        <main style={scrollBodyStyle} aria-live="polite">
          {queueLoading && zones.length === 0 && <p style={emptyStyle}>A carregar os dados das filas…</p>}
          {queueError && <p style={warningStyle}>{queueError}</p>}
          {mappingWarning && mappingLoaded && (
            <p style={mutedWarningStyle}>Os nomes detalhados dos servidores não estão disponíveis; são mostrados os códigos fornecidos pela fonte.</p>
          )}
          {!queueLoading && zones.length === 0 && (
            <p style={emptyStyle}>Não há dados de filas válidos neste momento.</p>
          )}

          {zones.length > 0 && (
            <>
              <div style={summaryStyle}>
                <span><strong>{zones.length}</strong> servidores</span>
                <span><strong>{regionOrder.length}</strong> regiões</span>
                <span>Atualização automática a cada 2 min</span>
              </div>

              {regionOrder.map((region) => {
                const meta = REGION_LABELS[region] ?? { label: region, flag: "🌐" };
                return (
                  <section key={region} style={regionSectionStyle}>
                    <h3 style={regionTitleStyle}>
                      <span>{meta.flag}</span>
                      <span>{meta.label}</span>
                      <span style={regionCountStyle}>{groupedZones[region]?.length ?? 0}</span>
                    </h3>
                    <div style={tableStyle}>
                      <div style={tableHeaderStyle}>
                        <span>Servidor</span><span>Fila</span><span>Espera</span><span>Dados</span>
                      </div>
                      {(groupedZones[region] ?? []).map((zone) => {
                        const stale = isStale(zone.lastUpdated);
                        return (
                          <div key={zone.zoneId} style={rowStyle}>
                            <div style={serverCellStyle}>
                              <strong>{zone.title}</strong>
                              {zone.title !== zone.zoneId && <small>{zone.zoneId}</small>}
                              <button
                                type="button"
                                style={selectServerButtonStyle}
                                disabled={!mappingLoaded || mappingWarning || mapping[zone.zoneId]?.nuked === true}
                                onClick={() => onConfirm(zone.zoneId)}
                                aria-label={`Jogar em ${zone.title}`}
                              >
                                Selecionar
                              </button>
                            </div>
                            <strong style={queueCellStyle}>#{zone.queuePosition}</strong>
                            <span style={valueCellStyle}>{formatWait(zone.etaMs)}</span>
                            <span style={stale ? staleCellStyle : updatedCellStyle}>
                              {stale ? "Desatualizado" : formatAge(zone.lastUpdated)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                );
              })}
            </>
          )}
        </main>

        <footer style={footerStyle}>
          <a href="https://printedwaste.com/gfn" target="_blank" rel="noopener noreferrer" style={sourceLinkStyle}>
            Dados: PrintedWaste
          </a>
          <div style={footerActionsStyle}>
            <button type="button" onClick={onCancel} style={secondaryButtonStyle}>Cancelar</button>
            <button type="button" onClick={handleContinue} style={primaryButtonStyle}>
              Usar região predefinida
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: "fixed", inset: 0, zIndex: 1000, display: "grid", placeItems: "center",
  padding: 12, background: "rgba(0, 0, 0, 0.72)",
};
const cardStyle: React.CSSProperties = {
  display: "flex", flexDirection: "column", width: "min(100%, 760px)",
  maxHeight: "min(90vh, 900px)", overflow: "hidden", border: "1px solid var(--panel-border)",
  borderRadius: 16, background: "var(--panel)", color: "var(--ink)",
  boxShadow: "0 24px 80px rgba(0,0,0,.45)",
};
const headerStyle: React.CSSProperties = {
  display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 12,
  padding: "20px 20px 14px", borderBottom: "1px solid var(--panel-border)",
};
const titleStyle: React.CSSProperties = { margin: 0, fontSize: 20, fontWeight: 750 };
const subtitleStyle: React.CSSProperties = { margin: "5px 0 0", color: "var(--ink-muted)", fontSize: 13 };
const closeButtonStyle: React.CSSProperties = {
  width: 36, height: 36, borderRadius: 9, border: "1px solid var(--panel-border)",
  background: "transparent", color: "var(--ink)", fontSize: 25, lineHeight: 1, cursor: "pointer",
};
const noticeStyle: React.CSSProperties = {
  margin: "14px 18px 0", padding: "11px 13px", border: "1px solid var(--panel-border)",
  borderRadius: 10, color: "var(--ink-muted)", background: "var(--panel-raised, rgba(127,127,127,.08))",
  fontSize: 12, lineHeight: 1.5,
};
const scrollBodyStyle: React.CSSProperties = { overflowY: "auto", padding: "14px 18px 18px" };
const emptyStyle: React.CSSProperties = { padding: "30px 12px", textAlign: "center", color: "var(--ink-muted)", fontSize: 14 };
const warningStyle: React.CSSProperties = { padding: "10px 12px", borderRadius: 8, background: "rgba(234,179,8,.10)", color: "var(--ink)", fontSize: 12 };
const mutedWarningStyle: React.CSSProperties = { padding: "8px 0", color: "var(--ink-muted)", fontSize: 12 };
const summaryStyle: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: 16, margin: "2px 0 18px", color: "var(--ink-muted)", fontSize: 12 };
const regionSectionStyle: React.CSSProperties = { marginBottom: 18 };
const regionTitleStyle: React.CSSProperties = { display: "flex", alignItems: "center", gap: 8, margin: "0 0 8px", fontSize: 14, fontWeight: 700 };
const regionCountStyle: React.CSSProperties = { marginLeft: "auto", color: "var(--ink-muted)", fontSize: 11, fontWeight: 500 };
const tableStyle: React.CSSProperties = { overflow: "hidden", border: "1px solid var(--panel-border)", borderRadius: 10 };
const tableHeaderStyle: React.CSSProperties = {
  display: "grid", gridTemplateColumns: "minmax(65px, 1.3fr) minmax(32px, .4fr) minmax(62px, .8fr) minmax(60px, .9fr)",
  gap: 4, padding: "9px 7px", background: "rgba(127,127,127,.08)", color: "var(--ink-muted)",
  fontSize: 9, fontWeight: 700, textTransform: "uppercase",
};
const rowStyle: React.CSSProperties = {
  display: "grid", gridTemplateColumns: "minmax(65px, 1.3fr) minmax(32px, .4fr) minmax(62px, .8fr) minmax(60px, .9fr)",
  gap: 4, alignItems: "center", padding: "10px 7px", borderTop: "1px solid var(--panel-border)", fontSize: 11,
};
const serverCellStyle: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "flex-start", minWidth: 0, overflowWrap: "anywhere" };
const selectServerButtonStyle: React.CSSProperties = {
  marginTop: 6, padding: "5px 8px", border: 0, borderRadius: 6, background: "var(--accent)",
  color: "white", fontSize: 10, fontWeight: 700, cursor: "pointer", whiteSpace: "nowrap",
};
const queueCellStyle: React.CSSProperties = { fontVariantNumeric: "tabular-nums" };
const valueCellStyle: React.CSSProperties = { color: "var(--ink-muted)", fontVariantNumeric: "tabular-nums" };
const updatedCellStyle: React.CSSProperties = { color: "var(--ink-muted)", fontSize: 9, lineHeight: 1.35 };
const staleCellStyle: React.CSSProperties = { color: "#d69e36", fontSize: 9, lineHeight: 1.35 };
const footerStyle: React.CSSProperties = {
  display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap",
  gap: 12, padding: "14px 18px", borderTop: "1px solid var(--panel-border)",
};
const sourceLinkStyle: React.CSSProperties = { color: "var(--ink-muted)", fontSize: 11, textDecoration: "none" };
const footerActionsStyle: React.CSSProperties = { display: "flex", justifyContent: "flex-end", flexWrap: "wrap", gap: 8 };
const secondaryButtonStyle: React.CSSProperties = {
  padding: "10px 13px", border: "1px solid var(--panel-border)", borderRadius: 8,
  background: "transparent", color: "var(--ink)", cursor: "pointer",
};
const primaryButtonStyle: React.CSSProperties = {
  padding: "10px 13px", border: 0, borderRadius: 8, background: "var(--accent)",
  color: "white", fontWeight: 700, cursor: "pointer",
};
