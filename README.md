# Ronda

Jeu de cartes marocain (React, TypeScript, Vite).

- `npm install` : installer
- `npm run dev` : lancer le jeu en local
- `npm test` : vérifier les règles
- `npm run build` : préparer la version à publier (dossier `dist`)
- `npm run build:preview` : tout le jeu dans un seul fichier (dossier `dist-preview`)

## Organisation

- `services/gameReducer.ts` : déroulement de la partie
- `services/announcements.ts` : règles Ronda et Tringa
- `services/gameLogic.ts` : prises et calcul de fin de manche
- `services/aiPlayer.ts` : l'ordinateur
- `cardSets.ts` et `assets/cards/` : jeux de cartes
