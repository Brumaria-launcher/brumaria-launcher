# Brumaria Launcher

Launcher **non officiel** (ni approuvé par Mojang ni associé à Mojang) pour nos deux jeux : **Quarantaine** et **Brumaria**.
Il télécharge le jeu chez Mojang, Java 25 (Temurin), Fabric et les mods, puis rejoint le bon serveur. Compte Microsoft acheté obligatoire.
État : compilé sous Linux (AppImage), **pas encore testé par Tom**. Essai pas à pas : `docs/tests/16-checklist.md`.

**Base : [HeliosLauncher](https://github.com/dscalzi/HeliosLauncher) de Daniel Scalzi, licence MIT** (copie du 03/05/2026, commit 86e4316). Son texte de licence est gardé dans `LICENSE.txt` et doit rester joint au launcher.

## Où changer quoi
- `app/assets/js/brumariaconfig.js` : **le seul fichier de réglages** (ID client Azure, adresse du `distribution.json`, des actualités, dépôt GitHub des mises à jour).
- `dev/jeux.json` : les 2 jeux (version, adresse, mods). Puis `npm run distribution` écrit `dev/fichiers/distribution.json`.
- `dev/fichiers/actualites.json` : actualités par jeu. Sans ce fichier, des exemples s'affichent.
- `app/assets/musique/quarantaine.ogg` et `brumaria.ogg` : musique de l'accueil (à créer ; absente = pas de son, pas d'erreur).
- Accueil : `app/landing.ejs`, `app/assets/css/brumaria.css`, `app/assets/js/scripts/brumaria-accueil.js`.
- Images en couches du fond animé : `python art/src/16_launcher_couches.py` (écrit `app/assets/images/brumaria/`). Brumaria = l'Éclat du Cœur : couches de l'artiste (`art/apercus/16/couches-eclat/`) si elles existent, sinon couches de secours ; liste dans `b/eclat/couches.json`.
- Textes français : `app/assets/lang/fr_FR.toml`.

## Commandes (dans ce dossier)
- `npm install` · `npm start` (lancer) · `npm run serveur` (fichiers de test, port 8080 ; essai local sous PowerShell : `$env:BRUMARIA_FICHIERS_URL="http://localhost:8080"; npm run distribution`, puis `$env:BRUMARIA_DISTRO_URL="http://localhost:8080/distribution.json"; $env:BRUMARIA_NEWS_URL="http://localhost:8080/actualites.json"; npm start` ; **ne pas commiter ni envoyer** le `distribution.json` fait en local, il contient des adresses `localhost`) · `npm test` · `npm run lint`
- `npm run dist:win` (installeur Windows, à faire sous Windows) · `npm run dist:linux`
- Captures de vérification : `xvfb-run -a node dev/capture-accueil.js` (Playwright requis).

## À savoir
- Mojang doit autoriser notre ID client : d'ici là, la connexion affiche « Connexion Microsoft pas encore autorisée par Mojang ».
- Mods tiers (Sodium, Iris, Lithium, LambDynamicLights, Fabric API) : téléchargés **chez Modrinth** par le joueur, jamais rehébergés.
- En ligne : fichiers du jeu à `https://brumaria.fr/launcher/` (dossier `/opt/brumaria/launcher/` du VPS, servi par Caddy) ; installeurs et mises à jour : releases de `github.com/Brumaria-launcher/brumaria-launcher`.
- Dépôt GitHub `brumaria-launcher` : copie de ce dossier `launcher/` (sans les captures). Le dossier d'origine reste dans le projet Quarantaine : `npm run distribution` s'y lance, car il va chercher le mod dans `../mods/quarantaine/build/libs`.
- Brumaria (RPG) **retiré du launcher** jusqu'à son ouverture (Tom, 16/12) : il attend dans `_jeux_plus_tard` de `dev/jeux.json`. Actualités retirées aussi (panneau caché dans `brumaria.css`).
- Polices libres (SIL OFL) : Inter, JetBrains Mono, Caladea (licences dans `app/assets/fonts/`).
