/**
 * Brumaria Launcher : LE fichier de réglages du launcher (un seul endroit).
 *
 * Rien ici n'est secret : l'ID client Azure est public (il identifie l'appli,
 * il ne donne aucun accès). Aucun mot de passe, aucune clé ne doit être mis ici.
 */

// Application Azure (Entra ID) de Tom. Mojang doit l'autoriser : tant que ce n'est pas
// fait, l'API répond 403 et le launcher affiche « Connexion Microsoft pas encore autorisée par Mojang ».
exports.AZURE_CLIENT_ID = '6eaf89c1-9e20-4797-be79-1d11ebd3a2af'

// Nom du dossier de données (dans %APPDATA% sous Windows, ~ sous Linux).
exports.DATA_FOLDER = '.brumaria-launcher'

// Adresse du distribution.json.
// En ligne : le dossier /opt/brumaria/launcher/ du VPS, servi par Caddy (étape 35).
// En test local : BRUMARIA_DISTRO_URL=http://localhost:8080/distribution.json (avec `npm run serveur`).
exports.DISTRO_URL = process.env.BRUMARIA_DISTRO_URL || 'https://brumaria.fr/launcher/distribution.json'

// Actualités par jeu (fichier JSON à côté du distribution.json). Repli : textes d'exemple intégrés.
// En test local : BRUMARIA_NEWS_URL=http://localhost:8080/actualites.json
exports.NEWS_URL = process.env.BRUMARIA_NEWS_URL || 'https://brumaria.fr/launcher/actualites.json'

// Dépôt GitHub du launcher (installeurs et mises à jour automatiques), organisation Brumaria-launcher.
exports.GITHUB_REPO = 'Brumaria-launcher/brumaria-launcher'
