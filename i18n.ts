import { createContext, useContext } from 'react';
import { LogEntry, Rank, Suit } from './types';

// Tous les textes du jeu. Pour ajouter une langue : ajouter un dictionnaire ici.
export const LANGUAGES = [
  { id: 'fr', name: 'Français' },
  { id: 'ar', name: 'الدارجة' },
  { id: 'en', name: 'English' },
] as const;
export type Lang = (typeof LANGUAGES)[number]['id'];

const fr = {
  tagline: 'Le jeu de cartes marocain',
  playOnline: 'Jouer en ligne', online: 'En ligne', createTable: 'Créer une table', joinTable: 'Rejoindre une table', join: 'Rejoindre', tableCode: 'Code de la table',
  waitingRoom: 'Salle d’attente', shareCode: 'Donne ce code à tes amis', invite: 'Inviter', copied: 'Lien copié', inviteText: 'Viens jouer à la Ronda avec moi ! Code : {code}',
  freeSeat: 'Place libre', you: 'toi', host: 'créateur', startWithBots: 'Commencer avec {n} IA', waitingHost: 'En attente du créateur', waitingOthers: 'En attente des autres…', leaveTable: 'Quitter la table',
  rematch: 'Revanche', reconnecting: 'Connexion…', youAreAway: 'L’IA joue à ta place', awayWarning: 'Reviens avant la fin de la manche, sinon tu perds par abandon.', isAway: '{name} est absent : une IA de niveau facile joue à sa place jusqu’à la fin de la manche.', hasLeft: '{name} est parti : une IA de niveau facile joue à sa place jusqu’à la fin de la manche.', absentPlays: 'absent, l’IA joue', aiPlays: 'IA joue', aiShort: 'IA', waitingAbsent: '{name} est absent. Sans retour dans {n} s, c’est un abandon et la partie s’arrête.', forfeit: 'abandon', forfeitInfo: '{name} perd par abandon.', forfeitYou: 'Tu n’étais pas là à la fin de la manche : tu perds par abandon.', log_forfeit: '{name} perd par abandon', imBack: 'Je reprends ma place', away: 'absent', botName: 'IA', seconds: '{n} s', connecting: 'Connexion au serveur…',
  quitOnlineInfo: 'Une IA de niveau facile jouera à ta place. Tu peux revenir avec le code {code} avant la fin de la manche ; sinon, tu perds par abandon.',
  err_not_found: 'Aucune table avec ce code. Vérifie-le avec ton ami.', err_full: 'Cette table est déjà complète.', err_already_started: 'Cette partie a déjà commencé.', err_not_seated: 'Tu n’es plus à cette table.', err_busy: 'Le serveur est occupé. Réessaie.', err_network: 'Pas de connexion. Vérifie ton Internet et réessaie.', err_server: 'Le serveur a un problème. Réessaie dans un instant.',
  play: 'Jouer', rules: 'Règles', level: 'Niveau', style: 'Ambiance', about: 'À propos',
  close: 'Fermer', back: 'Retour au menu', settings: 'Réglages', history: 'Déroulement',
  yourName: 'Ton nom', namePlaceholder: 'Écris ton nom', err_no_name: 'Écris ton nom pour que les autres te reconnaissent.', err_name_taken: 'Ce nom est déjà pris à cette table. Choisis-en un autre.', aiName: 'Nom de l’adversaire', me: 'Moi', ai: 'L’IA', aiNumbered: 'IA {n}', playerCount: 'Nombre de joueurs', playersInfo: 'Chacun joue pour soi.', stealHere: 'Touche le tapis : {type} !', newGame: 'Nouvelle partie', start: 'Commencer',
  levelEasy: 'Facile', levelMedium: 'Moyen', levelHard: 'Difficile',
  levelEasyInfo: 'Pour apprendre : l’IA joue sans prévoir la suite.', levelMediumInfo: 'L’IA réfléchit, mais fait encore des erreurs.', levelHardInfo: 'L’IA compte les cartes, déduit ta main et calcule toute la donne.',
  ambience: 'Ambiance', cards: 'Cartes', language: 'Langue', sound: 'Son', soundOn: 'Activé', soundOff: 'Coupé', vibration: 'Vibration à ton tour',
  points: 'points', captured: 'cartes', dealer: 'Donne', deck: 'Paquet', discardHere: 'Touche le tapis pour poser ta carte', emptyTable: 'Tapis vide',
  yourTurn: 'À toi de jouer', announceBtn: 'Annoncer {type} {rank}',
  roundOver: 'Fin de la manche', nextRound: 'Manche suivante', quit: 'Quitter', quitAsk: 'Quitter la partie ?', quitInfo: 'Le score de cette partie sera perdu.', keepPlaying: 'Continuer à jouer', yesQuit: 'Oui, quitter',
  victory: 'Bravo, tu gagnes !', defeat: 'Partie perdue', defeatInfo: '{name} gagne cette fois.', victoryInfo: 'Tu gagnes la partie avec {points} points.', again: 'Nouvelle partie', continueAsk: 'On continue ?', testWin: 'Test : commencer à 40 points',
  install: 'Installer Ronda', installInfo: 'Ajoute le jeu à ton écran d’accueil pour jouer en plein écran.',
  installIos1: 'Touche le bouton Partager', installIos2: 'Choisis « Sur l’écran d’accueil »', installAndroid1: 'Ouvre le menu du navigateur', installAndroid2: 'Choisis « Ajouter à l’écran d’accueil »', later: 'Plus tard',
  aboutText: 'Adaptation du jeu de cartes traditionnel marocain, avec la règle élaborée de la dernière main (L9a3a).',
  aboutBy: 'Conçu par TaoX Development. Version bêta {version}',
  credits: 'Cartes modernes : dessin original d’Esteban del Acebo, licence CC BY 4.0. Modifiées par TaoX Development : des chiffres remplacent les lettres.',
  creditsLink: 'Voir l’original', licenseLink: 'Voir la licence',
  // Journal de partie
  log_newGame: 'Nouvelle partie. {name} distribue.', log_newRound: 'Nouvelle manche. {name} distribue.', log_deal: 'Nouvelle donne de {n} cartes.',
  log_announce: '{name} annonce une {type} : +{points}', log_reveal: '{name} montre {type} {rank}', log_takes: '{name} a l’annonce la plus forte et prend {points} points', log_tie: 'Annonces égales : {name} gardent leurs points',
  log_capture: '{name} prend {ranks}', log_discard: '{name} pose {rank} {suit}', log_bouahed: 'Bouahed ! +1 pour {name}', log_missa: 'Missa ! +1 pour {name}', log_bzouje: 'B’Zouje ! +2 pour {name}',
  log_bkhamsa: 'Bkhamsa ! {name} reprend les cartes de {other}, +5', log_baachra: 'Baachra ! {name} reprend les cartes de {other}, +10',
  log_rest: '{name} ramasse les {n} dernières cartes du tapis',
  log_l9_nondealer: 'L9a3a : {name} fait la dernière prise, +5', log_l9_king: 'L9a3a : {name} finit avec un Rey, +5', log_l9_ace: 'L9a3a : {other} finit avec un As, +5 pour {name}', log_l9_none: 'L9a3a : {name} fait la dernière prise, sans bonus', log_l9_nocapture: 'Aucune prise dans cette manche',
  log_cards: '{name} : {n} cartes prises, +{points}', log_cardsTie: 'Personne ne dépasse {n} cartes : aucun point',
};

const en: typeof fr = {
  tagline: 'The Moroccan card game',
  playOnline: 'Play online', online: 'Online', createTable: 'Create a table', joinTable: 'Join a table', join: 'Join', tableCode: 'Table code',
  waitingRoom: 'Waiting room', shareCode: 'Give this code to your friends', invite: 'Invite', copied: 'Link copied', inviteText: 'Come and play Ronda with me! Code: {code}',
  freeSeat: 'Free seat', you: 'you', host: 'host', startWithBots: 'Start with {n} AI', waitingHost: 'Waiting for the host', waitingOthers: 'Waiting for the others…', leaveTable: 'Leave the table',
  rematch: 'Rematch', reconnecting: 'Connecting…', youAreAway: 'The AI is playing for you', awayWarning: 'Come back before the round ends, or you lose by forfeit.', isAway: '{name} is away: an easy AI plays for them until the end of the round.', hasLeft: '{name} has left: an easy AI plays for them until the end of the round.', absentPlays: 'away, AI plays', aiPlays: 'AI plays', aiShort: 'AI', waitingAbsent: '{name} is away. If they don’t return within {n} s, they forfeit and the game stops.', forfeit: 'forfeit', forfeitInfo: '{name} loses by forfeit.', forfeitYou: 'You were away when the round ended: you lose by forfeit.', log_forfeit: '{name} loses by forfeit', imBack: 'I’m back', away: 'away', botName: 'AI', seconds: '{n} s', connecting: 'Connecting to the server…',
  quitOnlineInfo: 'An easy AI will play for you. You can return with the code {code} before the round ends; otherwise you lose by forfeit.',
  err_not_found: 'No table with this code. Check it with your friend.', err_full: 'This table is already full.', err_already_started: 'This game has already started.', err_not_seated: 'You are no longer at this table.', err_busy: 'The server is busy. Try again.', err_network: 'No connection. Check your Internet and try again.', err_server: 'The server has a problem. Try again in a moment.',
  play: 'Play', rules: 'Rules', level: 'Level', style: 'Style', about: 'About',
  close: 'Close', back: 'Back to menu', settings: 'Settings', history: 'Game log',
  yourName: 'Your name', namePlaceholder: 'Type your name', err_no_name: 'Type your name so the others can recognise you.', err_name_taken: 'This name is already taken at this table. Choose another one.', aiName: 'Opponent’s name', me: 'Me', ai: 'AI', aiNumbered: 'AI {n}', playerCount: 'Number of players', playersInfo: 'Every player for themselves.', stealHere: 'Tap the table: {type}!', newGame: 'New game', start: 'Start',
  levelEasy: 'Easy', levelMedium: 'Medium', levelHard: 'Hard',
  levelEasyInfo: 'For learning: the AI plays without thinking ahead.', levelMediumInfo: 'The AI thinks, but still makes mistakes.', levelHardInfo: 'The AI counts cards, guesses your hand and works out the whole deal.',
  ambience: 'Style', cards: 'Cards', language: 'Language', sound: 'Sound', soundOn: 'On', soundOff: 'Off', vibration: 'Vibrate on your turn',
  points: 'points', captured: 'cards', dealer: 'Dealer', deck: 'Deck', discardHere: 'Tap the table to play your card', emptyTable: 'Table is empty',
  yourTurn: 'Your turn', announceBtn: 'Announce {type} {rank}',
  roundOver: 'Round complete', nextRound: 'Next round', quit: 'Quit', quitAsk: 'Quit this game?', quitInfo: 'The score of this game will be lost.', keepPlaying: 'Keep playing', yesQuit: 'Yes, quit',
  victory: 'You win!', defeat: 'Game lost', defeatInfo: '{name} wins this time.', victoryInfo: 'You win the game with {points} points.', again: 'New game', continueAsk: 'Shall we continue?', testWin: 'Test: start at 40 points',
  install: 'Install Ronda', installInfo: 'Add the game to your home screen to play full screen.',
  installIos1: 'Tap the Share button', installIos2: 'Choose “Add to Home Screen”', installAndroid1: 'Open the browser menu', installAndroid2: 'Choose “Add to Home screen”', later: 'Later',
  aboutText: 'An adaptation of the traditional Moroccan card game, with the elaborate last-hand rule (L9a3a).',
  aboutBy: 'Designed by TaoX Development. Beta version {version}',
  credits: 'Modern cards: original design by Esteban del Acebo, licensed under CC BY 4.0. Modified by TaoX Development: numbers replace the letters.',
  creditsLink: 'See the original', licenseLink: 'See the license',
  log_newGame: 'New game. {name} deals.', log_newRound: 'New round. {name} deals.', log_deal: 'New deal of {n} cards.',
  log_announce: '{name} announces a {type}: +{points}', log_reveal: '{name} shows {type} {rank}', log_takes: '{name} has the strongest announcement and takes {points} points', log_tie: 'Equal announcements: {name} keep their points',
  log_capture: '{name} takes {ranks}', log_discard: '{name} plays {rank} {suit}', log_bouahed: 'Bouahed! +1 for {name}', log_missa: 'Missa! +1 for {name}', log_bzouje: 'B’Zouje! +2 for {name}',
  log_bkhamsa: 'Bkhamsa! {name} takes the cards from {other}, +5', log_baachra: 'Baachra! {name} takes the cards from {other}, +10',
  log_rest: '{name} takes the last {n} cards on the table',
  log_l9_nondealer: 'L9a3a: {name} makes the last capture, +5', log_l9_king: 'L9a3a: {name} finishes with a Rey, +5', log_l9_ace: 'L9a3a: {other} finishes with an As, +5 for {name}', log_l9_none: 'L9a3a: {name} makes the last capture, no bonus', log_l9_nocapture: 'No captures this round',
  log_cards: '{name}: {n} cards taken, +{points}', log_cardsTie: 'Nobody has more than {n} cards: no points',
};

// Darija marocaine. Une partie : طرح ; une manche (tout le paquet) : تفريقة ; une donne : pas de mot, « كل مرة » ; le tapis : الزربية.
const ar: typeof fr = {
  tagline: 'لعبة الكارطة المغربية',
  playOnline: 'لعب أونلاين', online: 'أونلاين', createTable: 'صاوب طبلة', joinTable: 'دخل لطبلة', join: 'دخل', tableCode: 'كود الطبلة',
  waitingRoom: 'كنتسناو اللعابة', shareCode: 'عطي هاد الكود لصحابك', invite: 'عيّط لصحابك', copied: 'الرابط تنسخ', inviteText: 'أجي تلعب معايا الروندا! الكود: {code}',
  freeSeat: 'بلاصة خاوية', you: 'نتا', host: 'مول الطبلة', startWithBots: 'بدا مع {n} روبو', waitingHost: 'كنتسناو مول الطبلة', waitingOthers: 'كنتسناو لخرين…', leaveTable: 'خرج من الطبلة',
  rematch: 'طرح آخر', reconnecting: 'كيتكونيكطا…', youAreAway: 'الروبو كيلعب فبلاصتك', awayWarning: 'رجع قبل ما تسالي التفريقة، ولا غادي تخسر بالانسحاب.', isAway: '{name} غايب: روبو ساهل كيلعب فبلاصتو حتى تسالي التفريقة.', hasLeft: '{name} خرج: روبو ساهل كيلعب فبلاصتو حتى تسالي التفريقة.', absentPlays: 'غايب، الروبو كيلعب', aiPlays: 'روبو', aiShort: 'روبو', waitingAbsent: '{name} غايب. إلا ما رجعش ف {n} ثانية، غادي يخسر بالانسحاب والطرح يسالي.', forfeit: 'انسحاب', forfeitInfo: '{name} خسر بالانسحاب.', forfeitYou: 'ما كنتيش حاضر ملي سالات التفريقة: خسرتي بالانسحاب.', log_forfeit: '{name} خسر بالانسحاب', imBack: 'أنا رجعت', away: 'غايب', botName: 'روبو', seconds: '{n} ث', connecting: 'كنتكونيكطاو مع السيرفور…',
  quitOnlineInfo: 'روبو ساهل غادي يلعب فبلاصتك. تقدر ترجع بالكود {code} قبل ما تسالي التفريقة، ولا غادي تخسر بالانسحاب.',
  err_not_found: 'ما كايناش شي طبلة بهاد الكود. تأكد منو مع صاحبك.', err_full: 'هاد الطبلة عامرة.', err_already_started: 'هاد الطرح بدا من قبل.', err_not_seated: 'ما بقيتيش فهاد الطبلة.', err_busy: 'السيرفور مشغول. عاود جرب.', err_network: 'ما كاينش الكونيكسيون. شوف الأنترنيت ديالك وعاود جرب.', err_server: 'كاين مشكل فالسيرفور. عاود جرب من بعد شوية.',
  play: 'لعب', rules: 'القوانين', level: 'المستوى', style: 'الستيل', about: 'على اللعبة',
  close: 'سد', back: 'رجع للقائمة', settings: 'الإعدادات', history: 'آش وقع فالطرح',
  yourName: 'سميتك', namePlaceholder: 'كتب سميتك', err_no_name: 'كتب سميتك باش يعرفوك لخرين.', err_name_taken: 'هاد السمية ديجا كاينة فهاد الطبلة. ختار وحدة خرى.', aiName: 'سمية الخصم', me: 'أنا', ai: 'الروبو', aiNumbered: 'روبو {n}', playerCount: 'شحال من لعاب', playersInfo: 'كل واحد كيلعب على راسو.', stealHere: 'قيس الزربية: {type}!', newGame: 'طرح جديد', start: 'بدا',
  levelEasy: 'ساهل', levelMedium: 'متوسط', levelHard: 'صعيب',
  levelEasyInfo: 'باش تعلم: الروبو كيلعب بلا ما يفكر للقدام.', levelMediumInfo: 'الروبو كيفكر، ولكن باقي كيغلط.', levelHardInfo: 'الروبو كيحسب الكارطات، كيعرف آش عندك وكيحسب اللعب للقدام.',
  ambience: 'الستيل', cards: 'الكارطات', language: 'اللغة', sound: 'الصوت', soundOn: 'خدام', soundOff: 'طافي', vibration: 'الفيبرور ملي تجي نوبتك',
  points: 'نقط', captured: 'كارطة', dealer: 'كيفرق', deck: 'الكارطة', discardHere: 'قيس الزربية باش تحط الكارطة', emptyTable: 'الزربية خاوية',
  yourTurn: 'نوبتك', announceBtn: 'عندي {type} {rank}',
  roundOver: 'سالات التفريقة', nextRound: 'التفريقة الجاية', quit: 'خرج', quitAsk: 'بغيتي تخرج من الطرح؟', quitInfo: 'النقط ديال هاد الطرح غادي يضيعو.', keepPlaying: 'كمل اللعب', yesQuit: 'آه، خرج',
  victory: 'برافو، ربحتي!', defeat: 'خسرتي الطرح', defeatInfo: '{name} ربح هاد المرة.', victoryInfo: 'ربحتي الطرح ب {points} نقطة.', again: 'طرح جديد', continueAsk: 'نكملو؟', testWin: 'تجربة: بدا من 40 نقطة',
  install: 'حط الروندا فالتيليفون', installInfo: 'زيد اللعبة فالشاشة ديال التيليفون باش تلعب فالشاشة كاملة.',
  installIos1: 'ورك على بوطونة البارطاج', installIos2: 'ختار « Sur l’écran d’accueil »', installAndroid1: 'حل القائمة ديال المتصفح', installAndroid2: 'ختار « Ajouter à l’écran d’accueil »', later: 'من بعد',
  aboutText: 'لعبة الكارطة التقليدية المغربية، بالقانون الكامل ديال القاعة (آخر لعبة).',
  aboutBy: 'من تصميم TaoX Development. نسخة بيطا {version}',
  credits: 'الكارطات العصرية: رسم أصلي ديال Esteban del Acebo، رخصة CC BY 4.0. بدلاتها TaoX Development: الأرقام فبلاصة الحروف.',
  creditsLink: 'شوف الأصل', licenseLink: 'شوف الرخصة',
  log_newGame: 'طرح جديد. {name} كيفرق.', log_newRound: 'تفريقة جديدة. {name} كيفرق.', log_deal: 'كل واحد خدا {n} دلورقات.',
  log_announce: '{name} عندو {type}: +{points}', log_reveal: '{name} بيّن {type} {rank}', log_takes: '{name} عندو الكبيرة وخدا {points} نقط', log_tie: 'بحال بحال: {name} كيبقاو بنقطهم',
  log_capture: '{name} كلا {ranks}', log_discard: '{name} حط {rank} {suit}', log_bouahed: 'بواحد! +1 ل {name}', log_missa: 'ميسة! +1 ل {name}', log_bzouje: 'بجوج! +2 ل {name}',
  log_bkhamsa: 'بخمسة! {name} خدا الكارطات من عند {other}، +5', log_baachra: 'بعشرة! {name} خدا الكارطات من عند {other}، +10',
  log_rest: '{name} جمع {n} ديال الكارطات لي بقاو فالزربية',
  log_l9_nondealer: 'القاعة: {name} كلا اللخر، +5', log_l9_king: 'القاعة: {name} سالا ب راي، +5', log_l9_ace: 'القاعة: {other} سالا ب لاص، +5 ل {name}', log_l9_none: 'القاعة: {name} كلا اللخر، بلا زيادة', log_l9_nocapture: 'حتى واحد ما كلا فهاد التفريقة',
  log_cards: '{name}: {n} كارطة، +{points}', log_cardsTie: 'حتى واحد ما فات {n} كارطة: بلا نقط',
};

const DICTIONARIES: Record<Lang, typeof fr> = { fr, en, ar };
export type TextKey = keyof typeof fr;
type Params = LogEntry['p'];

const RANK_NAMES: Partial<Record<Rank, string>> = { [Rank.Ace]: 'As', [Rank.Jack]: 'Sota', [Rank.Knight]: 'Cabal', [Rank.King]: 'Rey' };
const RANK_NAMES_AR: Partial<Record<Rank, string>> = { [Rank.Ace]: 'لاص', [Rank.Jack]: 'السوطة', [Rank.Knight]: 'الكابال', [Rank.King]: 'الراي' };
export const rankName = (rank: Rank, lang: Lang = 'fr'): string => (lang === 'ar' ? RANK_NAMES_AR : RANK_NAMES)[rank] ?? String(rank);

export const suitName = (suit: Suit, lang: Lang): string => (lang === 'ar'
  ? { [Suit.Coins]: 'الذهب', [Suit.Clubs]: 'الكحل', [Suit.Cups]: 'الكوباص', [Suit.Swords]: 'الصباضة' }
  : { [Suit.Coins]: 'Dheb', [Suit.Clubs]: 'Khel', [Suit.Cups]: 'Copas', [Suit.Swords]: 'Sbada' })[suit];

export type EventName = 'Ronda' | 'Tringa' | 'Bouahed' | 'Bkhamsa' | 'Baachra' | 'Missa' | 'B’Zouje';
const EVENTS_AR: Record<EventName, string> = {
  Ronda: 'روندا', Tringa: 'طرينگا', Bouahed: 'بواحد', Bkhamsa: 'بخمسة', Baachra: 'بعشرة', Missa: 'ميسة', 'B’Zouje': 'بجوج',
};
export const eventName = (name: EventName, lang: Lang): string => (lang === 'ar' ? EVENTS_AR[name] : name);

/** Dans un texte arabe, un nom latin ou « +5 » garde son propre sens de lecture. */
const isolate = (text: string) => `\u2068${text}\u2069`;

export const translate = (lang: Lang, key: TextKey, params: Params = {}): string => {
  const text = DICTIONARIES[lang][key].replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = params[name];
    if (name === 'rank') return rankName(value as Rank, lang);
    if (name === 'ranks') return (value as Rank[]).map(r => rankName(r, lang)).join(lang === 'ar' ? '، ' : ', ');
    if (name === 'suit') return suitName(value as Suit, lang);
    if (name === 'type') return eventName(value as EventName, lang);
    return lang === 'ar' && (name === 'name' || name === 'other') ? isolate(String(value ?? '')) : String(value ?? '');
  });
  return lang === 'ar' ? text.replace(/\+\d+/g, sign => `\u2066${sign}\u2069`) : text;
};

/** Nom choisi par le joueur, ou null si c'est un nom par défaut (anciens noms compris). */
export const customAiName = (name: string | null): string | null =>
  name && !['L’ordi', 'Computer', fr.ai, en.ai, ar.ai].includes(name) ? name : null;

/** Noms par défaut des adversaires : « L'IA » seule, ou « IA 1 », « IA 2 »… */
export const defaultAiNames = (lang: Lang, playerCount: number): string[] =>
  playerCount === 2
    ? [translate(lang, 'ai')]
    : Array.from({ length: playerCount - 1 }, (_, i) => translate(lang, 'aiNumbered', { n: i + 1 }));

export const isLang = (value: string | null): value is Lang => LANGUAGES.some(l => l.id === value);
export const detectLanguage = (): Lang => (/^ar/i.test(navigator.language) ? 'ar' : /^fr/i.test(navigator.language) ? 'fr' : 'en');

export const LangContext = createContext<Lang>('fr');
export const useText = () => {
  const lang = useContext(LangContext);
  const t = (key: TextKey, params?: Params) => translate(lang, key, params);
  // Le plateau garde toujours la même disposition ; seuls les textes s'écrivent de droite à gauche.
  const dir: 'rtl' | 'ltr' = lang === 'ar' ? 'rtl' : 'ltr';
  return { lang, dir, t, log: (entry: LogEntry) => t(`log_${entry.k}` as TextKey, entry.p) };
};
