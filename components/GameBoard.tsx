
import React, { useReducer, useEffect, useState, useCallback, useRef, useMemo } from 'react';
import { GameState, GamePhase, Card as CardType, PlayerId, Rank, Difficulty } from '../types';
import { findCaptureSequence } from '../services/gameLogic';
import { gameReducer, initialState, leaderOf } from '../services/gameReducer';
import { compareAnnouncements } from '../services/announcements';
import { chooseCardToPlay } from '../services/aiPlayer';
import Hand from './Hand';
import Table from './Table';
import PlayerDisplay, { SideSeat } from './PlayerDisplay';
import Modal from './Modal';
import Card from './Card';
import Confetti from './Confetti';
import Vignette, { VignetteInfo } from './Vignette';
import { saveGame, clearSavedGame } from '../services/storage';
import { EventName, eventName, rankName, useText } from '../i18n';
import { play, Sound } from '../services/sound';
import { vibrateTurn } from '../platform/haptics';
import { starPoints } from '../patterns';
import type { OnlineLink } from '../online/useOnlineTable';
import type { TableView } from '../online/table';
import { Clock, useSecondsLeft } from './TurnClock';

// --- Animation Component ---
// Tailles des cartes (en pixels), identiques à celles de Card.tsx.
const MATCHES = {
    2: { title: 'Bouahed', points: 1, sound: 'bouahed' },
    3: { title: 'Bkhamsa', points: 5, sound: 'bkhamsa' },
    4: { title: 'Baachra', points: 10, sound: 'baachra' },
} as const;

const cardSizes = () => window.matchMedia('(min-width: 640px) and (min-height: 760px)').matches
    ? { tiny: [44, 66], mini: [60, 90], table: [112, 168], hand: [132, 198], handGap: 12 }
    : { tiny: [28, 42], mini: [40, 60], table: [59, 88], hand: [78, 117], handGap: 6 };

interface AnimatedCardInfo {
  id: string;
  card: CardType;
  startRect: DOMRect;
  endRect: DOMRect;
  isFaceUp?: boolean;
  startScale?: number;
  peakScale?: number; // taille au milieu du trajet : la carte se soulève
  endScale?: number;
  duration?: number;
  fade?: boolean;
}

interface AnimatedCardProps extends AnimatedCardInfo {
  onAnimationEnd: (id: string) => void;
  boardRect: DOMRect;
}

const AnimatedCard: React.FC<AnimatedCardProps> = ({
    id, card, startRect, endRect, boardRect, onAnimationEnd,
    isFaceUp = true, startScale = 1, peakScale = 1.3, endScale = 1, duration = 650, fade = false,
}) => {
    const ref = useRef<HTMLDivElement>(null);
    const dx = endRect.left - startRect.left;
    const dy = endRect.top - startRect.top;

    useEffect(() => {
        const at = (k: number, scale: number) => `translate(${dx * k}px, ${dy * k}px) scale(${scale})`;
        ref.current?.animate([
            { transform: at(0, startScale), opacity: 1 },
            { transform: at(0.5, peakScale), opacity: 1, offset: 0.5 },
            { transform: at(0.92, endScale + (peakScale - endScale) * 0.16), opacity: 1, offset: 0.85 },
            { transform: at(1, endScale), opacity: fade ? 0 : 1 },
        ], { duration, easing: 'ease-in-out', fill: 'both' });
        const timer = setTimeout(() => onAnimationEnd(id), duration);
        return () => clearTimeout(timer);
    }, [id, dx, dy, startScale, peakScale, endScale, duration, fade, onAnimationEnd]);

    return (
        <div
            ref={ref}
            className="pointer-events-none absolute z-40"
            style={{ left: startRect.left - boardRect.left, top: startRect.top - boardRect.top, width: startRect.width, height: startRect.height, willChange: 'transform' }}
        >
            <Card card={card} isFaceUp={isFaceUp} size="fill" />
        </div>
    );
};
// --- End Animation Component ---

/** Le paquet est posé sur le tapis, à la main droite de celui qui donne. */
const DECK_PLACES = {
    bottom: 'right-2 -bottom-1',
    top: 'left-2 -top-1',
    left: 'left-[10px] top-[calc(50%+122px)] tab:left-4 tab:top-[calc(50%+170px)]',
    right: 'right-[10px] bottom-[calc(50%+122px)] tab:right-4 tab:bottom-[calc(50%+170px)]',
};


/** Fin de manche : temps laissé à un absent pour revenir avant l'abandon. */
const AbsentNotice: React.FC<Clock & { name: string }> = ({ name, ...clock }) => {
    const { t } = useText();
    return <p role="status" className="mb-4 rounded-xl bg-black/30 px-4 py-3 font-bold">{t('waitingAbsent', { name, n: useSecondsLeft(clock) })}</p>;
};

interface GameBoardProps {
    playerName: string;
    aiNames: string[];
    onOpenSettings: () => void;
    onBackToMenu: () => void;
    initialGameState?: GameState | null;
    difficulty: Difficulty;
    startScore?: number;
    /** Partie en ligne : le serveur décide de tout, le plateau ne fait qu'afficher. */
    online?: OnlineLink;
}

const mapPlayers = (state: GameState, change: (p: GameState['players'][string]) => Partial<GameState['players'][string]>): GameState['players'] =>
    Object.fromEntries(Object.entries(state.players).map(([id, p]) => [id, { ...p, ...change(p) }]));

/** La table juste avant une donne : mains vides, rien à jouer. */
const beforeDeal = (target: GameState): GameState =>
    ({ ...target, phase: GamePhase.TurnTransition, players: mapPlayers(target, () => ({ hand: [], potentialAnnouncements: [] })) });
const dealing = (target: GameState): GameState => ({
    ...beforeDeal(target),
    phase: GamePhase.DealingAnimation,
    dealingCards: Object.fromEntries(target.order.map(id => [id, target.players[id].hand])),
});

const GameBoard: React.FC<GameBoardProps> = ({ playerName, aiNames, onOpenSettings, onBackToMenu, initialGameState, difficulty, startScore = 0, online }) => {
    // If initialGameState is provided (resuming), use it. Otherwise use default initialState.
    const { t, log, lang, dir } = useText();
    const [historyOpen, setHistoryOpen] = useState(false);
    const [quitAsk, setQuitAsk] = useState(false);
    const isOnline = !!online;
    const [localState, dispatch] = useReducer(gameReducer, initialGameState || initialState);
    // En ligne : vue affichée (`shown`), état à l'écran (`remote`) et étape suivante en attente.
    const [shown, setShown] = useState<TableView | null>(online?.queue.current[0] ?? null);
    const shownVersion = useRef(shown ? shown.version - (shown.step?.dealt ? 1 : 0) : 0);
    const [remote, setRemote] = useState<GameState | null>(() => (!shown?.state ? null : shown.step?.dealt ? beforeDeal(shown.state) : shown.state));
    const [pending, setPending] = useState<{ target: GameState; dealt: boolean } | null>(null);
    const [isPlaying, setIsPlaying] = useState(false);
    const sentCard = useRef<string | null>(null);
    const state = remote ?? localState;
    
    const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
    const [animatingCards, setAnimatingCards] = useState<AnimatedCardInfo[]>([]);
    const [animatingDealCards, setAnimatingDealCards] = useState<AnimatedCardInfo[]>([]);
    const [invisibleCardIds, setInvisibleCardIds] = useState<string[]>([]);
    const [isGamePaused, setIsGamePaused] = useState(false);
    
    // Animation state
    const [moveVignette, setMoveVignette] = useState<(VignetteInfo & { id: number }) | null>(null);
    const [announcementAnimation, setAnnouncementAnimation] = useState<GameState['lastAnnouncement']>(null);
    const lastShownMissaId = useRef<number | null>(state.lastMissa?.id ?? null);
    const lastShownBouahedId = useRef<number | null>(state.lastBouahed?.id ?? null);
    const lastShownAnnouncementId = useRef<number | null>(state.lastAnnouncement?.id ?? null);

    const gameBoardRef = useRef<HTMLDivElement>(null);
    const displays = useRef<Record<string, HTMLDivElement | null>>({});
    const hands = useRef<Record<string, HTMLDivElement | null>>({});
    const deckRef = useRef<HTMLDivElement>(null);
    const tableRef = useRef<HTMLDivElement>(null);
    // À 3 ou 4, chaque tour de l'IA est un peu plus rapide.
    const isMany = state.order.length > 2;

    const selectedCard = useMemo(() => 
        state.players.player.hand.find(c => c.id === selectedCardId), 
    [selectedCardId, state.players.player.hand]);
    
    const canSelectedCardCapture = useMemo(() => {
        if (!selectedCard) return false;
        return state.table.some(tableCard => tableCard.rank === selectedCard.rank);
    }, [selectedCard, state.table]);

    // Auto-save effect
    useEffect(() => {
        if (!isOnline) saveGame(state);
    }, [state, isOnline]);

    const handleBackAndClear = useCallback(() => {
        if (isOnline) { onBackToMenu(); return; }
        clearSavedGame();
        onBackToMenu();
    }, [onBackToMenu, isOnline]);

    const handleContinueRound = useCallback(() => {
        setIsGamePaused(false);
        dispatch({ type: 'START_NEW_ROUND' });
    }, []);

    const handleResetGame = useCallback(() => {
        setIsGamePaused(false);
        dispatch({ type: 'START_NEW_GAME', payload: { playerName, aiNames } });
    }, [playerName, aiNames]);
    
    // Only start new game if NOT resuming
    useEffect(() => {
        if (!initialGameState && !isOnline) {
            dispatch({ type: 'START_NEW_GAME', payload: { playerName, aiNames, playerScore: startScore } });
        }
    }, [playerName, aiNames, initialGameState, startScore, isOnline]);
    
    useEffect(() => {
      if (isGamePaused || isOnline) return;
      if (state.phase === GamePhase.TurnTransition) {
        const timer = setTimeout(() => {
          dispatch({ type: 'END_TURN' });
        }, isMany ? 700 : 1000);
        return () => clearTimeout(timer);
      }
    }, [state.phase, isGamePaused, isMany, isOnline]);
    
    // Bouahed, Missa, ou les deux à la fois (B'Zouje) : une seule vignette par coup.
    useEffect(() => {
        const newMatch = state.lastBouahed && state.lastBouahed.id !== lastShownBouahedId.current ? state.lastBouahed : null;
        const newMissa = state.lastMissa && state.lastMissa.id !== lastShownMissaId.current ? state.lastMissa : null;
        const event = newMatch ?? newMissa;
        if (!event) return;
        if (newMatch) lastShownBouahedId.current = newMatch.id;
        if (newMissa) lastShownMissaId.current = newMissa.id;

        const { title, points, sound }: { title: EventName; points: number; sound: Sound } = !newMatch ? { title: 'Missa', points: 1, sound: 'missa' }
            : newMissa ? { title: 'B’Zouje', points: 2, sound: 'zouje' } : MATCHES[newMatch.count ?? 2];
        setMoveVignette({ id: event.id, title, points, lines: [event.announcer] });
        play(sound, 0.15);
        setIsGamePaused(true);
        const timer = window.setTimeout(() => {
            setMoveVignette(null);
            setIsGamePaused(false);
        }, 2000);
        return () => clearTimeout(timer);
    }, [state.lastBouahed, state.lastMissa]);

    useEffect(() => {
        let pauseTimer: number;
        let animTimer: number;

        if (state.lastAnnouncement?.id && state.lastAnnouncement.id !== lastShownAnnouncementId.current) {
            lastShownAnnouncementId.current = state.lastAnnouncement.id;
            play(state.lastAnnouncement.type === 'Tringa' ? 'tringa' : 'ronda');
            
            setIsGamePaused(true);
            pauseTimer = window.setTimeout(() => {
                setIsGamePaused(false);
            }, 2000);

            setAnnouncementAnimation(state.lastAnnouncement);
            animTimer = window.setTimeout(() => {
                setAnnouncementAnimation(null);
            }, 2000);
            return () => {
                clearTimeout(animTimer);
                clearTimeout(pauseTimer);
            };
        }
    }, [state.lastAnnouncement]);

    const triggerCaptureAnimation = useCallback((
        playedCard: CardType,
        capturedCardsOnTable: CardType[],
        playerId: PlayerId,
        stolen: { from: PlayerId; cards: CardType[] } | null = null,
        fromId = playedCard.id, // en ligne, la carte d'un adversaire part d'une carte cachée
    ) => {
        const boardRect = gameBoardRef.current?.getBoundingClientRect();
        const endTargetRect = displays.current[playerId]?.getBoundingClientRect();

        if (!boardRect || !endTargetRect) return;
        play('take', 0.08);

        // Bkhamsa et Baachra : les cartes reprises partent de la place du joueur précédent.
        const victimRect = stolen && displays.current[stolen.from]?.getBoundingClientRect();
        const [w, h] = cardSizes().table;
        const allCardsToAnimate = [playedCard, ...capturedCardsOnTable, ...(stolen?.cards ?? [])];
        const newAnimations: AnimatedCardInfo[] = [];

        allCardsToAnimate.forEach(cardToAnimate => {
            const element = document.querySelector(`[data-card-id="${cardToAnimate === playedCard ? fromId : cardToAnimate.id}"]`);
            const startRect = victimRect && stolen.cards.includes(cardToAnimate)
                ? new DOMRect(victimRect.left + (victimRect.width - w) / 2, victimRect.top + (victimRect.height - h) / 2, w, h)
                : element?.getBoundingClientRect();

            if (startRect) {
                const endRectProps = {
                    top: endTargetRect.top + endTargetRect.height / 2 - (startRect.height) / 2,
                    left: endTargetRect.left + endTargetRect.width / 2 - (startRect.width) / 2,
                    width: startRect.width,
                    height: startRect.height,
                };
                const endRect: DOMRect = {
                    ...endRectProps,
                    x: endRectProps.left,
                    y: endRectProps.top,
                    right: endRectProps.left + endRectProps.width,
                    bottom: endRectProps.top + endRectProps.height,
                    toJSON: () => JSON.stringify(endRectProps),
                };
                newAnimations.push({
                    id: `${cardToAnimate.id}-${Date.now()}`,
                    card: cardToAnimate,
                    startRect,
                    endRect,
                    peakScale: (cardSizes().hand[0] * 1.15) / startRect.width,
                    endScale: 0.5,
                    fade: true,
                    duration: 750,
                });
            }
        });

        if (newAnimations.length > 0) {
            setAnimatingCards(prev => [...prev, ...newAnimations]);
        }
    }, []);
    
    /** Cartes reprises si cette carte prolonge un Bouahed ou une Bkhamsa (3 et 4 joueurs). */
    const stealWith = useCallback((card?: CardType) => {
        const { chain, order } = state;
        return card && chain && chain.rank === card.rank && chain.count < order.length ? { from: chain.holder, cards: chain.cards } : null;
    }, [state]);

    const triggerDiscardAnimation = useCallback((playedCard: CardType, fromId = playedCard.id) => {
        const boardRect = gameBoardRef.current?.getBoundingClientRect();
        const startElement = document.querySelector(`[data-card-id="${fromId}"]`);
        const startRect = startElement?.getBoundingClientRect();
        const tableRect = tableRef.current?.getBoundingClientRect();

        if (!boardRect || !startRect || !tableRect) return;
        play('place', 0.42);

        const endRectProps = {
            top: tableRect.top + (tableRect.height / 2) - (startRect.height / 2),
            left: tableRect.left + tableRect.width / 2 - startRect.width / 2,
            width: startRect.width,
            height: startRect.height,
        };
        const endRect: DOMRect = {
            ...endRectProps,
            x: endRectProps.left,
            y: endRectProps.top,
            right: endRectProps.left + endRectProps.width,
            bottom: endRectProps.top + endRectProps.height,
            toJSON: () => JSON.stringify(endRectProps),
        };

        setAnimatingCards(prev => [...prev, {
            id: `${playedCard.id}-${Date.now()}`,
            card: playedCard,
            startRect,
            endRect,
            isFaceUp: true,
            peakScale: 1.2,
            endScale: cardSizes().table[0] / startRect.width,
        }]);

        setInvisibleCardIds(ids => [...ids, playedCard.id]);
        setTimeout(() => {
            setInvisibleCardIds(ids => ids.filter(id => id !== playedCard.id));
        }, 650);
    }, []);

    useEffect(() => {
        if (isGamePaused || isOnline) return;

        const timers: number[] = [];

        if (state.phase === GamePhase.Dealing) {
            timers.push(window.setTimeout(() => dispatch({ type: 'PREPARE_DEAL' }), 500));
        } else if (state.phase === GamePhase.AITurn) {
            const playerId = state.currentPlayer;
            const me = state.players[playerId];
            timers.push(window.setTimeout(() => {
                const [announcement] = me.potentialAnnouncements
                    .filter(a => !me.claimedAnnouncements.some(c => c.rank === a.rank && c.count === a.count))
                    .sort((a, b) => compareAnnouncements(b, a));
                if (announcement) {
                    dispatch({ type: 'ANNOUNCE', payload: { playerId, ...announcement } });
                    return;
                }
                const { card, target } = chooseCardToPlay(me.hand, state, difficulty, playerId);
                const stolen = stealWith(card);
                if (target) {
                    triggerCaptureAnimation(card, [target, ...findCaptureSequence(target, state.table.filter(c => c.id !== target.id))], playerId);
                } else if (stolen) {
                    triggerCaptureAnimation(card, [], playerId, stolen);
                } else {
                    triggerDiscardAnimation(card);
                }
                dispatch({ type: 'PLAY_CARD', payload: { playerId, card, targetCard: target } });
            }, isMany ? 650 : 1000));
        } else if (state.phase === GamePhase.RoundOver) {
            timers.push(window.setTimeout(() => dispatch({ type: 'END_ROUND' }), 1000));
        }

        return () => {
            timers.forEach(clearTimeout);
        };
    }, [state, triggerCaptureAnimation, triggerDiscardAnimation, stealWith, isGamePaused, difficulty, isMany, isOnline]);

    // --- En ligne : on rejoue, dans l'ordre, ce que le serveur annonce ---
    const received = online?.received;
    useEffect(() => {
        if (!online || isGamePaused || isPlaying) return;
        const waiting = online.queue.current;
        if (waiting.length > 3) waiting.splice(0, waiting.length - 1); // trop de retard : on rattrape d'un coup
        while (waiting.length && waiting[0].step && waiting[0].version <= shownVersion.current) waiting.shift();
        const view = waiting.shift();
        if (!view?.state) return;

        const follows = view.version === shownVersion.current + 1;
        shownVersion.current = view.version;
        setShown(view);
        const target = view.state;
        const { step } = view;
        if (!step || !follows) {
            sentCard.current = null;
            setRemote(target);
            return;
        }

        let wait = 0;
        const { move } = step;
        if (move && !(move.by === 'player' && sentCard.current === move.card.id)) {
            const fromId = move.by === 'player' ? move.card.id : `hidden-${move.by}-hand-0`;
            if (move.taken.length > 0 || move.stolen) triggerCaptureAnimation(move.card, move.taken, move.by, move.stolen ?? null, fromId);
            else triggerDiscardAnimation(move.card, fromId);
            wait = 60;
        }
        sentCard.current = null;
        setIsPlaying(true);
        window.setTimeout(() => {
            if (step.dealt || target.phase === GamePhase.RoundSummary) {
                setRemote(beforeDeal(target));
                setPending({ target, dealt: step.dealt });
            } else {
                setRemote(target);
                setIsPlaying(false);
            }
        }, wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [received, isGamePaused, isPlaying]);

    const finishStep = useCallback((target: GameState) => {
        setRemote(target);
        setPending(null);
        setIsPlaying(false);
    }, []);
    // Après le dernier coup (et son animation), on distribue ou on montre le résultat de la manche.
    useEffect(() => {
        if (!pending || isGamePaused) return;
        const timer = setTimeout(() => {
            if (pending.dealt) setRemote(dealing(pending.target));
            else finishStep(pending.target);
        }, pending.dealt ? 700 : 1000);
        return () => clearTimeout(timer);
    }, [pending, isGamePaused, finishStep]);

    /** Affiche tout de suite le coup du joueur, puis l'envoie au serveur. */
    const playOnline = (card: CardType, target?: CardType) => {
        if (!online) return;
        const taken = target ? [target, ...findCaptureSequence(target, state.table.filter(c => c.id !== target.id))] : [];
        const steals = !target && !!stealWith(card);
        sentCard.current = card.id;
        setSelectedCardId(null);
        setRemote({
            ...state,
            phase: GamePhase.TurnTransition,
            table: target || steals ? state.table.filter(c => !taken.some(x => x.id === c.id)) : [...state.table, card],
            players: { ...state.players, player: { ...state.players.player, hand: state.players.player.hand.filter(c => c.id !== card.id), potentialAnnouncements: [] } },
        });
        online.send({ type: 'play', cardId: card.id, targetId: target?.id }).catch(() => { sentCard.current = null; online.resync(); });
    };
    
    useEffect(() => {
        if (state.phase === GamePhase.DealingAnimation && state.dealingCards) {
            const boardRect = gameBoardRef.current?.getBoundingClientRect();
            const deckRect = deckRef.current?.getBoundingClientRect();
            if (!boardRect || !deckRect) return;

            const { order, dealingCards } = state;
            const dealDelay = isMany ? 90 : 150;
            const animDuration = 650;
            const cardsToDeal = dealingCards.player.length * order.length;
            const sizes = cardSizes();
            const centered = (x: number, y: number, [w, h]: number[]) => new DOMRect(x - w / 2, y - h / 2, w, h);
            const timers: number[] = [];

            order.forEach((id, seat) => {
                const area = hands.current[id]?.getBoundingClientRect();
                if (!area) return;
                const isPlayer = id === 'player';
                const size = isPlayer ? sizes.hand : sizes.table;
                const final = isPlayer ? sizes.hand : isMany ? sizes.tiny : sizes.mini;
                const isSide = isMany && !isPlayer && (order.length === 3 || seat !== 2);
                dealingCards[id].forEach((card, i, hand) => {
                    const offset = i - (hand.length - 1) / 2;
                    const step = isPlayer ? final[0] + sizes.handGap : isMany ? final[0] * 0.5 : final[0] + 6;
                    const x = area.left + area.width / 2 + (isSide ? 0 : offset * step);
                    const y = (isPlayer ? area.bottom - final[1] / 2 : area.top + area.height / 2) + (isSide ? offset * 10 : 0);
                    timers.push(window.setTimeout(() => {
                        play('deal');
                        setAnimatingDealCards(prev => [...prev, {
                            id: `deal-${id}-${card.id}`,
                            card,
                            startRect: centered(deckRect.left + deckRect.width / 2, deckRect.top + deckRect.height / 2, size),
                            endRect: centered(x, y, size),
                            isFaceUp: false,
                            startScale: 0.6,
                            peakScale: isPlayer ? 1.15 : 1.25,
                            endScale: final[0] / size[0],
                            duration: animDuration,
                        }]);
                    }, (i * order.length + seat) * dealDelay));
                });
            });

            const totalAnimationTime = (cardsToDeal * dealDelay) + animDuration;
            const finalTimer = setTimeout(() => {
                if (pending) finishStep(pending.target);
                else dispatch({ type: 'COMPLETE_DEAL' });
            }, totalAnimationTime);
            
            return () => { timers.forEach(clearTimeout); clearTimeout(finalTimer); };
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [state.phase, state.dealingCards]);


    const handleCardAnimationEnd = useCallback((id: string) => {
        setAnimatingCards(prev => prev.filter(c => c.id !== id));
    }, []);
    
    // Les cartes distribuées restent en place jusqu'à l'affichage des mains.
    const handleDealAnimationEnd = useCallback(() => {}, []);
    useEffect(() => {
        if (state.phase !== GamePhase.DealingAnimation) setAnimatingDealCards([]);
    }, [state.phase]);

    const handleCardSelect = useCallback((card: CardType) => {
        if (state.phase !== GamePhase.PlayerTurn || isGamePaused) return;
        setSelectedCardId(prevId => (prevId === card.id ? null : card.id));
    }, [state.phase, isGamePaused]);

    const handleCapture = useCallback((targetCard: CardType) => {
        if (!selectedCard || state.phase !== GamePhase.PlayerTurn || selectedCard.rank !== targetCard.rank || isGamePaused) return;

        const sequence = findCaptureSequence(targetCard, state.table.filter(c => c.id !== targetCard.id));
        const capturedFromTable = [targetCard, ...sequence];
        triggerCaptureAnimation(selectedCard, capturedFromTable, 'player');
        
        setTimeout(() => {
            if (isOnline) { playOnline(selectedCard, targetCard); return; }
            dispatch({ type: 'PLAY_CARD', payload: { playerId: 'player', card: selectedCard, targetCard } });
            setSelectedCardId(null);
            dispatch({ type: 'END_TURN' });
        }, 50);
    // playOnline dépend seulement de l'état déjà listé.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCard, state, triggerCaptureAnimation, isGamePaused]);
    
    const handleDiscard = useCallback(() => {
        if (!selectedCard || state.phase !== GamePhase.PlayerTurn || canSelectedCardCapture || isGamePaused) return;

        const stolen = stealWith(selectedCard);
        if (stolen) triggerCaptureAnimation(selectedCard, [], 'player', stolen);
        else triggerDiscardAnimation(selectedCard);

        setTimeout(() => {
            if (isOnline) { playOnline(selectedCard); return; }
            dispatch({ type: 'PLAY_CARD', payload: { playerId: 'player', card: selectedCard } });
            setSelectedCardId(null);
            dispatch({ type: 'END_TURN' });
        }, 200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedCard, state, canSelectedCardCapture, triggerDiscardAnimation, triggerCaptureAnimation, stealWith, isGamePaused]);

    const handleAnnounce = useCallback((ann: { rank: Rank; count: 2 | 3 }) => {
        if (state.phase !== GamePhase.PlayerTurn || isGamePaused) return;
        if (online) {
            setRemote(s => s && { ...s, phase: GamePhase.TurnTransition }); // évite un double appui pendant l'envoi
            online.send({ type: 'announce', ...ann }).catch(() => online.resync());
            return;
        }
        dispatch({ type: 'ANNOUNCE', payload: { playerId: 'player', ...ann } });
    }, [state.phase, isGamePaused, online]);

    const { player } = state.players;
    const isGameOver = state.phase === GamePhase.GameOver;
    const opponents = state.order.slice(1).map(id => state.players[id]);
    // Sens horaire vu de dessus : gauche, en face, droite.
    const [leftSeat, topSeat, rightSeat] = opponents.length === 1 ? [null, opponents[0], null]
        : opponents.length === 2 ? [opponents[0], null, opponents[1]] : opponents;
    const dealerPlace = state.dealer === 'player' ? 'bottom' : state.dealer === leftSeat?.id ? 'left' : state.dealer === rightSeat?.id ? 'right' : 'top';
    const canPlay = state.phase === GamePhase.PlayerTurn && !isGamePaused && !isPlaying;
    // Compte à rebours, seulement quand on attend un vrai joueur.
    const turnSeat = shown?.seats[state.order.indexOf(state.currentPlayer)];
    const clockDeadline = online && turnSeat?.kind === 'human' && !turnSeat.away && !isPlaying
        && (state.phase === GamePhase.PlayerTurn || state.phase === GamePhase.AITurn) ? online.latest.deadline : null;
    // Une seule fois par tour : brève vibration, et en ligne une note douce.
    const turnNotified = useRef(false);
    useEffect(() => {
        if (state.phase !== GamePhase.PlayerTurn) { turnNotified.current = false; return; }
        if (!canPlay || turnNotified.current) return;
        turnNotified.current = true;
        vibrateTurn();
        if (isOnline) play('turn');
    }, [canPlay, isOnline, state.phase]);
    useEffect(() => { if (state.phase === GamePhase.RoundSummary) play('round'); }, [state.phase]);
    const isTurnPhase = state.phase === GamePhase.PlayerTurn || state.phase === GamePhase.AITurn || state.phase === GamePhase.TurnTransition;
    const seatProps = (p: typeof player) => ({
        player: p,
        isCurrentPlayer: isTurnPhase && state.currentPlayer === p.id,
        clock: online && clockDeadline && state.currentPlayer === p.id ? { deadline: clockDeadline, now: online.serverNow, mine: p.id === 'player' } : null,
        isDealer: state.dealer === p.id,
        isAway: !!online?.latest.seats[state.order.indexOf(p.id)]?.away && !isGameOver,
        ref: (el: HTMLDivElement | null) => { displays.current[p.id] = el; },
    });
    const handRef = (id: string) => (el: HTMLDivElement | null) => { hands.current[id] = el; };
    const leader = leaderOf(state);
    // Ceux qui ont abandonné ne peuvent pas gagner ; les autres se départagent au score.
    const forfeits = state.forfeits ?? [];
    const others = state.order.filter(id => !forfeits.includes(id));
    const best = Math.max(...others.map(id => state.players[id].score));
    const winners = others.filter(id => state.players[id].score === best);
    const playerWon = winners.includes('player');
    const names = (ids: PlayerId[]) => ids.map(id => state.players[id].name).join(', ');
    const absents = online && !isGameOver ? online.latest.seats.slice(1).filter(s => s.away) : [];
    // On laisse voir le dernier coup avant d'afficher le résultat.
    const [showResult, setShowResult] = useState(false);
    useEffect(() => {
        if (!isGameOver) { setShowResult(false); return; }
        const bursts = [state.lastMissa, state.lastBouahed, state.lastAnnouncement].some(e => e?.id === state.eventSeq) ? 1 : 0;
        const timer = setTimeout(() => setShowResult(true), 1000 + bursts * 1500);
        return () => clearTimeout(timer);
    }, [isGameOver, state.lastMissa, state.lastBouahed, state.lastAnnouncement, state.eventSeq]);
    useEffect(() => { if (showResult) play(playerWon ? 'win' : 'lose'); }, [showResult]); // eslint-disable-line react-hooks/exhaustive-deps
    const available = canPlay
        ? player.potentialAnnouncements.filter(a => !player.claimedAnnouncements.some(c => c.rank === a.rank && c.count === a.count))
        : [];
    const vignette: (VignetteInfo & { id: number }) | null = announcementAnimation
        ? {
            id: announcementAnimation.id,
            title: announcementAnimation.type,
            ...(announcementAnimation.revealed
                ? { lines: announcementAnimation.revealed.map(r => `${r.name} : ${eventName(r.type, lang)} ${rankName(r.rank, lang)}`) }
                : { lines: [announcementAnimation.announcer], points: announcementAnimation.type === 'Tringa' ? 5 : 1 }),
        }
        : moveVignette;
    const boardRect = gameBoardRef.current?.getBoundingClientRect();

    const scoreCard = (
        <div className={`my-4 grid gap-2 text-center ${state.order.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {state.order.map(id => state.players[id]).map(p => (
                <div key={p.id} className={`rounded-xl bg-black/25 p-3 ${(isGameOver ? winners.includes(p.id) : isMany && p === leader) ? 'ring-2 ring-[var(--color-accent)]' : ''}`}>
                    <div className="truncate font-bold">{p.name}</div>
                    <div className="display text-5xl text-[var(--color-accent)]">{p.score}</div>
                    {isGameOver && forfeits.includes(p.id) && <div className="text-sm font-bold">{t('forfeit')}</div>}
                </div>
            ))}
        </div>
    );

    return (
        <div ref={gameBoardRef} className="shade relative mx-auto flex h-full w-full flex-col overflow-hidden px-2 pb-2">
            <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
                <header className="flex shrink-0 items-center justify-between py-1">
                    <button onClick={() => setQuitAsk(true)} aria-label={t('back')} className="btn-icon">
                        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                    </button>
                    <h1 className="display title text-2xl text-[var(--color-accent)]"><span>Ronda</span><span lang="ar" dir="rtl" className="arabic">روندا</span></h1>
                    <button onClick={onOpenSettings} aria-label={t('settings')} className="btn-icon">
                        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9" /><circle cx="16" cy="7" r="2.6" /><circle cx="8" cy="17" r="2.6" /></svg>
                    </button>
                </header>

                {topSeat && (isMany ? (
                    <div className="mx-auto mb-2 flex w-full max-w-md shrink-0 items-center gap-2">
                        <PlayerDisplay {...seatProps(topSeat)} />
                        <Hand ref={handRef(topSeat.id)} cards={topSeat.hand} isPlayerHand={false} compact />
                    </div>
                ) : (
                    <>
                        <PlayerDisplay {...seatProps(topSeat)} />
                        <div className="my-1.5"><Hand ref={handRef(topSeat.id)} cards={topSeat.hand} isPlayerHand={false} /></div>
                    </>
                ))}

                <div className="relative min-h-0 flex-1">
                    <Table
                        ref={tableRef}
                        cards={state.table}
                        onTableCardClick={handleCapture}
                        onTableDiscardClick={handleDiscard}
                        invisibleCardIds={invisibleCardIds}
                        selectedCard={canPlay ? selectedCard : undefined}
                        canDiscard={canPlay && !!selectedCard && !canSelectedCardCapture}
                        discardLabel={stealWith(selectedCard) ? t('stealHere', { type: MATCHES[state.chain!.count === 2 ? 3 : 4].title }) : t('discardHere')}
                        hasSideSeats={isMany}
                    >
                        <button
                            type="button"
                            onClick={e => { e.stopPropagation(); setHistoryOpen(true); }}
                            aria-label={t('history')}
                            className="mx-auto mt-1 min-h-[36px] max-w-full px-7 text-center text-sm tab:px-14 font-bold leading-snug"
                            aria-live="polite"
                            dir={dir}
                        >
                            {state.log[0] && log(state.log[0])}
                        </button>
                        {absents.length > 0 && state.phase !== GamePhase.RoundSummary && (
                            <p dir={dir} role="status" data-absent className="mx-auto mb-1 max-w-[290px] rounded-xl bg-[var(--color-ui-primary)] px-3 py-1.5 text-center text-[13px] font-bold leading-snug text-[var(--color-text-primary)] ring-1 ring-[var(--color-accent)]">
                                {absents.map(s => t(s.left ? 'hasLeft' : 'isAway', { name: s.name })).join(' ')}
                            </p>
                        )}
                    </Table>
                    <div ref={deckRef} data-deck aria-hidden="true" className={`pointer-events-none absolute z-[11] h-[60px] w-[40px] tab:h-[90px] tab:w-[60px] ${DECK_PLACES[dealerPlace]}`}>
                        {(state.deck.length > 0 || state.phase === GamePhase.DealingAnimation) && <div className="deck h-full w-full rounded-md"><Card isFaceUp={false} size="fill" /></div>}
                    </div>
                    {leftSeat && <SideSeat {...seatProps(leftSeat)} handRef={handRef(leftSeat.id)} side="left" />}
                    {rightSeat && <SideSeat {...seatProps(rightSeat)} handRef={handRef(rightSeat.id)} side="right" />}
                    {available.length > 0 && (
                        <div className="rise absolute inset-x-0 -bottom-2 z-20 flex flex-wrap justify-center gap-2">
                            {available.map(a => {
                                const type = a.count === 3 ? 'Tringa' : 'Ronda';
                                return (
                                    <button key={`${a.rank}-${a.count}`} data-announce={type} dir={dir} onClick={() => handleAnnounce(a)} className="btn btn-main text-base">
                                        {t('announceBtn', { type, rank: a.rank })}
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>

                <div className="mb-2 mt-3"><Hand ref={handRef('player')} cards={player.hand} isPlayerHand onCardClick={handleCardSelect} selectedCardId={selectedCardId} isPlayerTurn={canPlay} /></div>
                <PlayerDisplay {...seatProps(player)} note={canPlay ? t('yourTurn') : undefined} />
            </div>

            {boardRect && animatingCards.map(info => <AnimatedCard key={info.id} {...info} onAnimationEnd={handleCardAnimationEnd} boardRect={boardRect} />)}
            {boardRect && animatingDealCards.map(info => <AnimatedCard key={info.id} {...info} onAnimationEnd={handleDealAnimationEnd} boardRect={boardRect} />)}

            {vignette && (
                <div className="pointer-events-none absolute inset-0 z-50 grid place-items-center" role="status">
                    <Vignette key={vignette.id} title={eventName(vignette.title as EventName, lang)} lines={vignette.lines} points={vignette.points} />
                </div>
            )}

            {online && !online.connected && (
                <p role="status" className="absolute inset-x-0 top-12 z-30 mx-auto w-fit rounded-full bg-black/80 px-4 py-1 text-sm font-bold">{t('reconnecting')}</p>
            )}
            {online?.latest.seats[0].away && !isGameOver && (
                <div dir={dir} className="absolute inset-x-0 bottom-20 z-30 mx-auto grid w-fit gap-2 rounded-2xl p-4 text-center panel">
                    <p className="font-bold">{t('youAreAway')}</p>
                    <p className="max-w-[270px] text-sm">{t('awayWarning')}</p>
                    <button onClick={() => { online.send({ type: 'back' }).catch(() => online.resync()); }} className="btn btn-main">{t('imBack')}</button>
                </div>
            )}

            {historyOpen && (
                <Modal title={t('history')} onClose={() => setHistoryOpen(false)}>
                    <ol className="space-y-2">{state.log.map((entry, i) => <li key={i} className={i ? 'text-[var(--color-text-secondary)]' : 'font-bold'}>{log(entry)}</li>)}</ol>
                </Modal>
            )}

            {quitAsk && (
                <Modal title={t('quitAsk')} onClose={() => setQuitAsk(false)}>
                    <p className="mb-4">{online && !isGameOver ? t('quitOnlineInfo', { code: online.latest.code }) : t('quitInfo')}</p>
                    <div className="grid gap-3">
                        <button onClick={() => setQuitAsk(false)} className="btn btn-main">{t('keepPlaying')}</button>
                        <button onClick={handleBackAndClear} className="btn btn-soft">{t('yesQuit')}</button>
                    </div>
                </Modal>
            )}

            {state.phase === GamePhase.RoundSummary && !quitAsk && (
                <Modal title={t('roundOver')}>
                    {scoreCard}
                    <ul className="mb-5 space-y-1.5">{state.roundScoringLog.map((entry, i) => <li key={i}>{log(entry)}</li>)}</ul>
                    {online?.latest.deadline && absents.length > 0 && <AbsentNotice name={absents.map(s => s.name).join(', ')} deadline={online.latest.deadline} now={online.serverNow} />}
                    <div className="grid grid-cols-[1fr_2fr] gap-3">
                        <button onClick={() => setQuitAsk(true)} className="btn btn-soft">{t('quit')}</button>
                        <button
                            onClick={online ? () => { online.send({ type: 'ready' }).catch(() => online.resync()); } : handleContinueRound}
                            disabled={online?.latest.seats[0].ready}
                            className="btn btn-main disabled:opacity-60"
                        >
                            {t(online?.latest.seats[0].ready ? 'waitingOthers' : 'nextRound')}
                        </button>
                    </div>
                </Modal>
            )}

            {isGameOver && showResult && (
                <>
                    <Modal title={t(playerWon ? 'victory' : 'defeat')}>
                        {playerWon && (
                            <div className="relative mx-auto grid h-44 w-44 place-items-center" aria-hidden="true">
                                <svg viewBox="0 0 200 200" className="turn absolute inset-0">
                                    <polygon points={starPoints(100, 100, 100)} fill="var(--color-accent)" />
                                    <polygon points={starPoints(100, 100, 88)} fill="var(--color-secondary-accent)" />
                                    <polygon points={starPoints(100, 100, 76)} fill="var(--color-felt)" />
                                </svg>
                                <span className="display relative text-7xl text-[var(--color-accent)]">{player.score}</span>
                            </div>
                        )}
                        <p className="mt-3 text-center text-lg">
                            {forfeits.includes('player') ? t('forfeitYou') : forfeits.length > 0 && t('forfeitInfo', { name: names(forfeits) })}{' '}
                            {playerWon ? t('victoryInfo', { points: player.score }) : t('defeatInfo', { name: names(winners) })}
                        </p>
                        {scoreCard}
                        <p className="display mb-3 text-center text-xl">{t('continueAsk')}</p>
                        <div className="grid grid-cols-[1fr_2fr] gap-3">
                            <button onClick={handleBackAndClear} className="btn btn-soft">{t('quit')}</button>
                            <button
                                onClick={online ? () => { online.send({ type: 'start', botName: t('botName') }).catch(() => online.resync()); } : handleResetGame}
                                disabled={online && !online.latest.isHost}
                                data-end={playerWon ? 'win' : 'loss'}
                                className="btn btn-main disabled:opacity-60"
                            >
                                {t(!online ? 'again' : !online.latest.isHost ? 'waitingHost' : online.latest.seats.slice(1).some(s => s.kind === 'human' && !s.away) ? 'rematch' : 'again')}
                            </button>
                        </div>
                    </Modal>
                    {playerWon && <div className="pointer-events-none fixed inset-0 z-[70]"><Confetti /></div>}
                </>
            )}
        </div>
    );
};

export default GameBoard;
