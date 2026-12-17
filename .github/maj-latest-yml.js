// Après la signature, l'installeur a changé : latest.yml (lu par electron-updater) doit avoir sa nouvelle
// empreinte sha512 (base64) et sa nouvelle taille. Usage : node .github/maj-latest-yml.js dist
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const dossier = process.argv[2] || 'dist';
const yml = path.join(dossier, 'latest.yml');
let texte = fs.readFileSync(yml, 'utf8');
const nom = (texte.match(/^path:\s*(.+)$/m) || [])[1];
if (!nom) throw new Error('latest.yml sans « path: »');
const exe = fs.readFileSync(path.join(dossier, nom.trim()));
const sha = crypto.createHash('sha512').update(exe).digest('base64');
texte = texte.replace(/^(\s*-?\s*sha512:\s*).+$/gm, '$1' + sha)
             .replace(/^(\s*size:\s*)\d+$/gm, '$1' + exe.length);
fs.writeFileSync(yml, texte);
console.log('latest.yml mis à jour :', nom.trim(), exe.length, 'octets');
