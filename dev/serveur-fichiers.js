#!/usr/bin/env node
/**
 * Petit serveur de fichiers pour les essais : sert dev/fichiers/ sur http://localhost:8080
 * (distribution.json, actualites.json, profil Fabric, notre mod). Aucune dépendance.
 *   npm run serveur        puis, dans une autre fenêtre :   npm start
 * Ctrl + C pour l'arrêter. Port modifiable : PORT=8081 npm run serveur
 */
'use strict'
const http = require('http')
const fs = require('fs')
const path = require('path')

const RACINE = path.join(__dirname, 'fichiers')
const PORT = Number(process.env.PORT) || 8080
const TYPES = { '.json': 'application/json; charset=utf-8', '.jar': 'application/java-archive', '.png': 'image/png', '.jpg': 'image/jpeg', '.ogg': 'audio/ogg', '.xml': 'application/xml', '.zip': 'application/zip' }

http.createServer((req, res) => {
    let chemin
    try { chemin = decodeURIComponent(new URL(req.url, 'http://x').pathname) } catch(_e){ res.writeHead(400); return res.end() }
    const fichier = path.normalize(path.join(RACINE, chemin))
    if(!fichier.startsWith(RACINE + path.sep) && fichier !== RACINE){ res.writeHead(403); return res.end('interdit') }
    fs.stat(fichier, (err, st) => {
        if(err || !st.isFile()){
            console.log(`404 ${chemin}`)
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
            return res.end('introuvable')
        }
        console.log(`200 ${chemin}`)
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(fichier)] || 'application/octet-stream', 'Content-Length': st.size, 'Cache-Control': 'no-cache' })
        fs.createReadStream(fichier).pipe(res)
    })
}).listen(PORT, () => {
    console.log(`Serveur de fichiers prêt : http://localhost:${PORT}/distribution.json  (dossier ${RACINE})`)
    if(!fs.existsSync(path.join(RACINE, 'distribution.json'))) console.log('Attention : pas de distribution.json. Lance d\'abord : npm run distribution')
})
