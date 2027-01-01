
import React, { lazy, Suspense, useState, useCallback, useEffect } from 'react';
import GameBoard from './components/GameBoard';
import MainMenu from './components/MainMenu';
import TutorialModal from './components/TutorialModal';
import SettingsModal from './components/SettingsModal';
import DifficultyModal from './components/DifficultyModal';
import AboutModal from './components/AboutModal';
import PlayerNameModal from './components/PlayerNameModal';
import InstallPromptModal from './components/InstallPromptModal';
import { themes, Theme } from './themes';
import { detectLanguage, isLang, Lang, LangContext, translate, customAiName, defaultAiNames } from './i18n';
import { Difficulty, GameState, GamePhase } from './types';
import { loadGame, loadPlayerCount, loadPreference, savePreference } from './services/storage';
import { CardSetContext, CardSetId, DEFAULT_CARD_SET, isCardSetId } from './cardSets';

type View = 'menu' | 'game' | 'online';

// Chargé seulement si on joue en ligne : le jeu contre l'IA reste léger et fonctionne sans Internet.
const OnlineScreen = lazy(() => import('./components/OnlineScreen'));
const HAS_ONLINE = import.meta.env.MODE !== 'preview';
/** Un lien d'invitation se termine par #R7K4. */
const invitedCode = (): string | null => (HAS_ONLINE ? location.hash.match(/^#([A-Z0-9]{4})$/i)?.[1].toUpperCase() ?? null : null);

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('menu');
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDifficultyOpen, setIsDifficultyOpen] = useState(false);
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [isPlayerNameModalOpen, setIsPlayerNameModalOpen] = useState(false);
  const [showInstallPrompt, setShowInstallPrompt] = useState(false);
  const [theme, setTheme] = useState<Theme>(() => themes.find(t => t.id === loadPreference('ambience')) ?? themes[0]);
  const [difficulty, setDifficulty] = useState<Difficulty>(() => {
    const saved = loadPreference('difficulty') as Difficulty | null;
    return saved && Object.values(Difficulty).includes(saved) ? saved : Difficulty.Medium;
  });
  const [cardSet, setCardSet] = useState<CardSetId>(() => {
    const saved = loadPreference('cardStyle');
    return isCardSetId(saved) ? saved : DEFAULT_CARD_SET;
  });
  const [lang, setLang] = useState<Lang>(() => {
    const saved = loadPreference('lang');
    return isLang(saved) ? saved : detectLanguage();
  });
  const [playerName, setPlayerName] = useState('');
  const [aiNames, setAiNames] = useState<string[]>([]);
  const [startScore, setStartScore] = useState(0); // version test uniquement
  const [savedGameState, setSavedGameState] = useState<GameState | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--color-background', theme.colors.background);
    root.style.setProperty('--color-felt', theme.colors.felt);
    root.style.setProperty('--color-accent', theme.colors.accent);
    root.style.setProperty('--color-secondary-accent', theme.colors.secondaryAccent);
    root.style.setProperty('--color-ui-primary', theme.colors.uiPrimary);
    root.style.setProperty('--color-text-primary', theme.colors.textPrimary);
    root.style.setProperty('--color-text-secondary', theme.colors.textSecondary);
    root.style.setProperty('--color-text-on-accent', theme.colors.textOnAccent);
    root.style.setProperty('--color-text-on-felt', theme.colors.textOnFelt);
    root.style.setProperty('--wall', theme.wall);
    root.style.setProperty('--table', theme.table);
    root.style.setProperty('--wall-glow', theme.glow ?? 'none');
    ['outer', 'band', 'a', 'b', 'line'].forEach((name, i) => root.style.setProperty(`--b-${name}`, theme.borderColors[i]));
    root.style.setProperty('--table-border', theme.border);
    root.style.setProperty('--color-shadow', theme.colors.shadow);
    root.style.setProperty('--color-accent-translucent', theme.colors.accent + '80');

    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.colors.background);
  }, [theme]);

  useEffect(() => savePreference('difficulty', difficulty), [difficulty]);
  useEffect(() => savePreference('cardStyle', cardSet), [cardSet]);
  useEffect(() => savePreference('ambience', theme.id), [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    savePreference('lang', lang);
  }, [lang]);

  // Check for standalone mode (PWA installation)
  useEffect(() => {
    // Check if running in standalone mode (installed)
    const isStandalone = 
      window.matchMedia('(display-mode: standalone)').matches || 
      (window.navigator as any).standalone === true || 
      document.referrer.includes('android-app://');

    // Check if running on mobile device to avoid showing on desktop dev
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

    const isEmbedded = window.self !== window.top; // aperçu dans une autre page
    if (!isStandalone && !isEmbedded && isMobile && !invitedCode()) {
        // Show prompt after a small delay to not be intrusive immediately on load
        const timer = setTimeout(() => {
            setShowInstallPrompt(true);
        }, 2000);
        return () => clearTimeout(timer);
    }
  }, []);

  // Auto-resume check on mount
  useEffect(() => {
    if (invitedCode() || (HAS_ONLINE && loadPreference('onlineTable'))) {
      setCurrentView('online');
      return;
    }
    const loadedState = loadGame();
    if (loadedState && loadedState.phase !== GamePhase.GameOver) {
      const { players, order } = loadedState;
      if (order.length === 2) players.ai.name = customAiName(players.ai.name) ?? translate(lang, 'ai');
      setSavedGameState(loadedState);
      setPlayerName(players.player.name);
      setAiNames(order.slice(1).map(id => players[id].name));
      setCurrentView('game');
    }
  }, []);

  const handlePlay = useCallback(() => setIsPlayerNameModalOpen(true), []);
  const handleBackToMenu = useCallback(() => setCurrentView('menu'), []);
  const handleStartGame = useCallback((pName: string, names: string[], score = 0) => {
    setPlayerName(pName);
    setAiNames(names);
    setStartScore(score);
    setSavedGameState(null); // Ensure we don't use old save for new game
    setIsPlayerNameModalOpen(false);
    setCurrentView('game');
  }, []);

  return (
    <LangContext.Provider value={lang}>
    <CardSetContext.Provider value={cardSet}>
    <div 
      className="fixed inset-0 w-full h-full flex flex-col items-center justify-center overflow-hidden"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      {currentView === 'menu' && (
        <MainMenu
          onPlay={handlePlay}
          onOnline={HAS_ONLINE ? () => setCurrentView('online') : undefined}
          onTutorial={() => setIsTutorialOpen(true)}
          onDifficulty={() => setIsDifficultyOpen(true)}
          onThemes={() => setIsSettingsOpen(true)}
          onAbout={() => setIsAboutOpen(true)}
          onLangChange={setLang}
          onTestWin={import.meta.env.MODE === 'preview'
            ? () => handleStartGame(translate(lang, 'me'), defaultAiNames(lang, loadPlayerCount()), 40)
            : undefined}
        />
      )}
      {currentView === 'game' && (
        <GameBoard
          playerName={playerName}
          aiNames={aiNames}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onBackToMenu={handleBackToMenu}
          initialGameState={savedGameState}
          difficulty={difficulty}
          startScore={startScore}
        />
      )}
      
      {currentView === 'online' && (
        <Suspense fallback={null}>
          <OnlineScreen invitedCode={invitedCode()} onExit={handleBackToMenu} onOpenSettings={() => setIsSettingsOpen(true)} />
        </Suspense>
      )}

      {isTutorialOpen && <TutorialModal onClose={() => setIsTutorialOpen(false)} />}
      
      {isSettingsOpen && (
        <SettingsModal
          currentTheme={theme}
          onThemeChange={setTheme}
          cardSet={cardSet}
          onCardSetChange={setCardSet}
          onClose={() => setIsSettingsOpen(false)}
          onLangChange={setLang}
        />
      )}
      
      {isDifficultyOpen && (
        <DifficultyModal
          currentDifficulty={difficulty}
          onDifficultyChange={setDifficulty}
          onClose={() => setIsDifficultyOpen(false)}
        />
      )}
      
      {isAboutOpen && <AboutModal onClose={() => setIsAboutOpen(false)} />}

      {isPlayerNameModalOpen && (
        <PlayerNameModal
          onStartGame={handleStartGame}
          onClose={() => setIsPlayerNameModalOpen(false)}
        />
      )}

      {showInstallPrompt && (
        <InstallPromptModal onClose={() => setShowInstallPrompt(false)} />
      )}
    </div>
    </CardSetContext.Provider>
    </LangContext.Provider>
  );
};

export default App;
