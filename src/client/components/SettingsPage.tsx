import { Check, X, ChevronLeft, ChevronRight, SlidersHorizontal, Monitor, Film, Gamepad2, Keyboard, Palette, Bug, FlaskConical, History, Info } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type JSX } from "react";

import type {
  AuthUser,
  EntitledResolution,
  Settings,
  StreamRegion,
  SubscriptionInfo,
} from "@shared/gfn";
import { useTranslation } from "../i18n";
import { OpenNowLogoMark } from "./OpenNowLogoMark";
import type { CodecTestResult } from "../lib/codecDiagnostics";
import {
  loadCachedEntitledResolutions,
  saveCachedEntitledResolutions,
} from "./settings/settingsFormatters";
import type { SettingsSectionId, SettingsSearchScopeId } from "./settings/settingsTypes";
import { SETTINGS_SCOPE_SEARCH_TERMS } from "./settings/settingsTypes";
import { SettingsNav } from "./settings/SettingsNav";
import { SettingsAccountSection } from "./settings/sections/SettingsAccountSection";
import { SettingsAboutSection } from "./settings/sections/SettingsAboutSection";
import { SettingsAudioSection } from "./settings/sections/SettingsAudioSection";
import { SettingsGameSection } from "./settings/sections/SettingsGameSection";
import { SettingsInputSection } from "./settings/sections/SettingsInputSection";
import { SettingsInterfaceSection } from "./settings/sections/SettingsInterfaceSection";
import { SettingsStreamSection } from "./settings/sections/SettingsStreamSection";
import { SettingsThanksSection } from "./settings/sections/SettingsThanksSection";

export type { SettingsSectionId } from "./settings/settingsTypes";

interface SettingsPageProps {
  settings: Settings;
  user?: AuthUser | null;
  regions: StreamRegion[];
  codecResults: CodecTestResult[] | null;
  codecTesting: boolean;
  onRunCodecTest: () => Promise<void>;
  onSettingChange: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  onClose: () => void;
  focusSection?: SettingsSectionId;
  /** Called when the user clicks "What's new" in the About section */
  onOpenWhatsNew?: () => void;
}

export function SettingsPage({
  settings,
  user,
  regions,
  onSettingChange,
  codecResults,
  codecTesting,
  onRunCodecTest,
  onClose,
  focusSection,
  onOpenWhatsNew,
}: SettingsPageProps): JSX.Element {
  const { t } = useTranslation();
  const [savedIndicator, setSavedIndicator] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSectionId>("stream");
  const [mobileOverview, setMobileOverview] = useState(true);
  const [mobileDetailTitle, setMobileDetailTitle] = useState("Definições");
  const [settingsSearch, setSettingsSearch] = useState("");
  const settingsSearchShowsAll = settingsSearch.trim().length > 0;
  const settingsContentRef = useRef<HTMLDivElement | null>(null);
  const [streamOverlayBlocking, setStreamOverlayBlocking] = useState(false);

  const mobileSettingsItems = [
    { id: "general", label: "Geral", description: "Atualizações, privacidade e dados da aplicação", section: "account" as const, icon: SlidersHorizontal },
    { id: "stream", label: "Transmissão", description: "Resolução, FPS, codec, HDR, proxy", section: "stream" as const, icon: Monitor },
    { id: "recording", label: "Gravação", description: "Taxa de bits, FPS e nitidez dos vídeos", section: "stream" as const, icon: Film },
    { id: "screen-controls", label: "Controlos no ecrã", description: "Botões de comando, teclado e rato, disposições e aparência", section: "input" as const, icon: Gamepad2 },
    { id: "input", label: "Entrada", description: "Microfone, rato, teclado, controlos táteis e vibração", section: "input" as const, icon: Keyboard },
    { id: "interface", label: "Interface", description: "Aspeto, biblioteca, barra de estado e sons", section: "interface" as const, icon: Palette },
    { id: "errors", label: "Relatórios de erros", description: "Acompanhar relatórios e responder à equipa de versões", section: "about" as const, icon: Bug },
    { id: "advanced", label: "Avançado", description: "Opções avançadas, experiências, diagnósticos e registos", section: "stream" as const, icon: FlaskConical },
    { id: "changelog", label: "Registos de alterações", description: "Notas de lançamento por versão", section: "about" as const, icon: History },
    { id: "about", label: "Acerca de", description: "Versão, créditos e apoio", section: "about" as const, icon: Info },
  ];

  const openMobileSettingsItem = (item: typeof mobileSettingsItems[number]): void => {
    setSettingsSearch("");
    setActiveSection(item.section);
    setMobileDetailTitle(item.label);
    setMobileOverview(false);
    if (item.id === "changelog") onOpenWhatsNew?.();
  };

  const [entitledResolutions, setEntitledResolutions] = useState<EntitledResolution[]>([]);
  const [subscriptionInfo, setSubscriptionInfo] = useState<SubscriptionInfo | null>(null);
  const [subscriptionLoading, setSubscriptionLoading] = useState(true);

  useEffect(() => {
    settingsContentRef.current?.scrollTo({ top: 0 });
  }, [activeSection, settingsSearchShowsAll]);

  useEffect(() => {
    if (!focusSection) return;
    setActiveSection(focusSection);
    setSettingsSearch("");
  }, [focusSection]);

  const handleChange = useCallback(
    <K extends keyof Settings>(key: K, value: Settings[K]) => {
      onSettingChange(key, value);
      setSavedIndicator(true);
      setTimeout(() => setSavedIndicator(false), 1500);
    },
    [onSettingChange],
  );

  const markSaved = useCallback(() => {
    setSavedIndicator(true);
    setTimeout(() => setSavedIndicator(false), 1500);
  }, []);

  const escapeBlocked = streamOverlayBlocking;

  const loadSubscriptionData = useCallback(async (isCancelled: () => boolean = () => false): Promise<void> => {
    setSubscriptionLoading(true);

    try {
      const sessionResult = await window.openNow.getAuthSession();
      const session = sessionResult.session;
      if (!session || isCancelled()) {
        setEntitledResolutions([]);
        setSubscriptionInfo(null);
        return;
      }

      const userId = session.user.userId;
      const cached = loadCachedEntitledResolutions();
      if (
        cached &&
        cached.userId === userId &&
        cached.membershipTier === session.user.membershipTier &&
        !isCancelled()
      ) {
        setEntitledResolutions(cached.entitledResolutions);
      }

      const sub = await window.openNow.fetchSubscription({
        userId,
      });

      if (!isCancelled()) {
        setSubscriptionInfo(sub);
        setEntitledResolutions(sub.entitledResolutions);
        saveCachedEntitledResolutions({
          userId,
          membershipTier: sub.membershipTier,
          entitledResolutions: sub.entitledResolutions,
        });
      }
    } catch (err) {
      console.warn("Failed to fetch subscription for settings:", err);
      if (!isCancelled()) {
        setSubscriptionInfo(null);
      }
    } finally {
      if (!isCancelled()) setSubscriptionLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadSubscriptionData(() => cancelled);
    return () => { cancelled = true; };
  }, [loadSubscriptionData]);

  const normalizedSettingsSearch = settingsSearch.trim().toLowerCase();
  const showAll = settingsSearchShowsAll;
  const tokenMatchesWord = (token: string, word: string): boolean => token === word || word.startsWith(token);
  const scopeMatchesSearch = (scopeId: SettingsSearchScopeId): boolean => {
    if (!showAll) {
      return true;
    }
    const terms = SETTINGS_SCOPE_SEARCH_TERMS[scopeId];
    const searchTokens = normalizedSettingsSearch.split(/[^a-z0-9]+/).filter((token) => token.length > 0);
    if (searchTokens.length === 0) {
      return true;
    }
    const searchableWords = Array.from(
      new Set(
        terms
          .join(" ")
          .toLowerCase()
          .split(/[^a-z0-9]+/)
          .filter((word) => word.length > 0),
      ),
    );
    return searchTokens.every((token) => searchableWords.some((word) => tokenMatchesWord(token, word)));
  };

  const showAccountStorage = showAll ? scopeMatchesSearch("account-storage") : activeSection === "account";
  const showAccount = showAccountStorage;
  const showStreamRegion = showAll ? scopeMatchesSearch("stream-region") : activeSection === "stream";
  const showStreamVideo = showAll ? scopeMatchesSearch("stream-video") : activeSection === "stream";
  const showStreamCodecDiagnostics = showAll ? scopeMatchesSearch("stream-codec-diagnostics") : activeSection === "stream";
  const showStream = showStreamRegion || showStreamVideo || showStreamCodecDiagnostics;
  const showGame = showAll ? scopeMatchesSearch("game") : activeSection === "game";
  const showAudio = showAll ? scopeMatchesSearch("audio") : activeSection === "audio";
  const showInput = showAll ? scopeMatchesSearch("input") : activeSection === "input";
  const showInterface = showAll ? scopeMatchesSearch("interface") : activeSection === "interface";
  const showAbout = showAll ? scopeMatchesSearch("about") : activeSection === "about";
  const showThanks = showAll ? scopeMatchesSearch("thanks") : activeSection === "thanks";
  const hasAnySearchMatches = showAccount || showStream || showGame || showAudio || showInput || showInterface || showAbout || showThanks;
  const shouldRenderSettingsSections = showAll || activeSection !== "thanks";

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !escapeBlocked) {
        event.preventDefault();
        onClose();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [escapeBlocked, onClose]);

  return (
    <>
      <div className={"settings-mobile-shell " + (mobileOverview ? "is-overview" : "is-detail")}>
        <header className="settings-mobile-header">
          {!mobileOverview && (
            <button type="button" className="settings-mobile-back" onClick={() => setMobileOverview(true)} aria-label="Voltar às definições">
              <ChevronLeft size={20} />
            </button>
          )}
          <OpenNowLogoMark className="settings-mobile-logo" />
          {!mobileOverview && <span className="settings-mobile-detail-title">{mobileDetailTitle}</span>}
        </header>

        {mobileOverview && (
          <div className="settings-mobile-overview">
            <div className="settings-mobile-donation">
              <span>Donations help the project continue</span>
              <a href="https://github.com/sponsors/zortos293" target="_blank" rel="noreferrer">Doar</a>
            </div>

            {user && (
              <button
                type="button"
                className="settings-mobile-profile"
                onClick={() => openMobileSettingsItem(mobileSettingsItems[0])}
              >
                <span className="settings-mobile-avatar">
                  {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : (user.displayName?.trim().charAt(0).toUpperCase() || "A")}
                </span>
                <span className="settings-mobile-profile-copy">
                  <strong>{user.displayName}</strong>
                  <small>{user.email ? user.email + " - " + user.membershipTier : user.membershipTier}</small>
                </span>
                <ChevronRight size={18} />
              </button>
            )}

            <div className="settings-mobile-category-card">
              {mobileSettingsItems.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className="settings-mobile-category"
                    onClick={() => openMobileSettingsItem(item)}
                  >
                    <span className="settings-mobile-category-icon"><Icon size={20} /></span>
                    <span className="settings-mobile-category-copy">
                      <strong>{item.label}</strong>
                      <small>{item.description}</small>
                    </span>
                    <ChevronRight className="settings-mobile-category-chevron" size={18} />
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <header className="settings-modal-header">
        <h1>{t("settings.title")}</h1>
        <div className="settings-modal-header-actions">
          <div className={`settings-saved ${savedIndicator ? "visible" : ""}`}>
            <Check size={14} />
            {t("settings.saved")}
          </div>
          <button
            type="button"
            className="settings-modal-close"
            onClick={onClose}
            title={t("app.actions.close")}
            aria-label={t("app.actions.close")}
          >
            <X size={18} />
          </button>
        </div>
      </header>

      <div className={"settings-layout" + (mobileOverview ? " settings-layout--mobile-hidden" : "")}>
        <SettingsNav
          activeSection={activeSection}
          settingsSearch={settingsSearch}
          showAll={showAll}
          onSearchChange={setSettingsSearch}
          onSectionChange={setActiveSection}
        />

        <div ref={settingsContentRef} className="settings-content">
          {showAll && !hasAnySearchMatches ? (
            <section className="settings-section">
              <div className="settings-thanks-state settings-thanks-state--muted">
                <span>{t("settings.noMatches", { query: settingsSearch.trim() })}</span>
              </div>
            </section>
          ) : (
            <>
              {showThanks && <SettingsThanksSection />}
              {shouldRenderSettingsSections && (
                <>
                  {showAccount && (
                    <SettingsAccountSection
                      settings={settings}
                      showAll={showAll}
                      subscriptionInfo={subscriptionInfo}
                      subscriptionLoading={subscriptionLoading}
                    />
                  )}
                  {(showStream || streamOverlayBlocking) && (
                    <SettingsStreamSection
                      settings={settings}
                      regions={regions}
                      showAll={showAll}
                      showStreamRegion={showStream && showStreamRegion}
                      showStreamVideo={showStream && showStreamVideo}
                      showStreamCodecDiagnostics={showStream && showStreamCodecDiagnostics}
                      handleChange={handleChange}
                      codecResults={codecResults}
                      codecTesting={codecTesting}
                      onRunCodecTest={onRunCodecTest}
                      entitledResolutions={entitledResolutions}
                      subscriptionInfoLoaded={subscriptionInfo !== null}
                      subscriptionLoading={subscriptionLoading}
                      onBlockingOverlayChange={setStreamOverlayBlocking}
                    />
                  )}
                  {showGame && (
                    <SettingsGameSection
                      settings={settings}
                      showAll={showAll}
                      handleChange={handleChange}
                    />
                  )}
                  {showAudio && (
                    <SettingsAudioSection
                      settings={settings}
                      showAll={showAll}
                      handleChange={handleChange}
                    />
                  )}
                  {showInput && (
                    <SettingsInputSection
                      settings={settings}
                      showAll={showAll}
                      handleChange={handleChange}
                    />
                  )}
                  {showInterface && (
                    <SettingsInterfaceSection
                      settings={settings}
                      showAll={showAll}
                      handleChange={handleChange}
                      onSaved={markSaved}
                    />
                  )}
                  {showAbout && (
                    <SettingsAboutSection
                      showAll={showAll}
                      onOpenWhatsNew={onOpenWhatsNew}
                    />
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
