#!/usr/bin/env node
/**
 * Fabrique dev/fichiers/distribution.json (format HeliosLauncher) à partir de dev/jeux.json.
 *
 *   npm run distribution            (il faut Internet : Fabric et Modrinth)
 *
 * - Fabric : le profil (version.json) vient de meta.fabricmc.net, recopié dans dev/fichiers/fabric/ ;
 *   le chargeur et ses bibliothèques restent téléchargés depuis maven.fabricmc.net (leur adresse officielle).
 * - Mods tiers (Sodium, Iris, Lithium, LambDynamicLights, Fabric API) : adresse du CDN de Modrinth.
 *   On les télécharge UNE fois ici seulement pour calculer taille et MD5 (Helios en a besoin), on ne les garde pas.
 * - Notre mod : copié depuis mods/quarantaine/build/libs dans dev/fichiers/mods/ (servi par serveur-fichiers.js).
 * Ce qui échoue (pas de réseau, version introuvable, jar absent) est sauté, noté dans « _non_resolus »
 * du serveur et affiché : le launcher démarre quand même, mais JOUER ne marchera pas sans ces fichiers.
 */
'use strict'
const fs = require('fs')
const path = require('path')
const crypto = require('crypto')

const ICI = __dirname
const FICHIERS = path.join(ICI, 'fichiers')
const UA = { 'User-Agent': 'brumaria-launcher-dev/0.1 (generateur de distribution)' }
const source = JSON.parse(fs.readFileSync(path.join(ICI, 'jeux.json'), 'utf8'))
const BASE = (process.env.BRUMARIA_FICHIERS_URL || source.adresseFichiers).replace(/\/$/, '')

const md5 = buf => crypto.createHash('md5').update(buf).digest('hex')

async function lire(url){
    try { return await fetch(url, { headers: UA }) } catch(e){ throw new Error(`réseau injoignable pour ${new URL(url).host} (${e.cause ? e.cause.code || e.message : e.message})`) }
}
async function telecharger(url){
    const rep = await lire(url)
    if(!rep.ok) throw new Error(`HTTP ${rep.status} pour ${url}`)
    return Buffer.from(await rep.arrayBuffer())
}
async function json(url){
    const rep = await lire(url)
    if(!rep.ok) throw new Error(`HTTP ${rep.status} pour ${url}`)
    return rep.json()
}

/** « groupe:nom:version » -> « groupe/en/dossiers/nom/version/nom-version.jar » */
function cheminMaven(nom){
    const [g, a, v, classif] = nom.split(':')
    return `${g.replace(/\./g, '/')}/${a}/${v}/${a}-${v}${classif ? '-' + classif : ''}.jar`
}

async function artefactDistant(url, md5Connu, tailleConnue){
    if(md5Connu && tailleConnue) return { size: tailleConnue, MD5: md5Connu, url }
    const buf = await telecharger(url)
    return { size: buf.length, MD5: md5(buf), url }
}

async function moduleFabric(jeu){
    const mc = jeu.minecraftVersion, loader = jeu.fabricLoader
    const profil = await json(`https://meta.fabricmc.net/v2/versions/loader/${encodeURIComponent(mc)}/${encodeURIComponent(loader)}/profile/json`)
    const dossier = path.join(FICHIERS, 'fabric', 'versions', profil.id)
    fs.mkdirSync(dossier, { recursive: true })
    const texte = JSON.stringify(profil, null, 2)
    fs.writeFileSync(path.join(dossier, profil.id + '.json'), texte)
    const sous = [{
        id: profil.id,
        name: 'Fabric (version.json)',
        type: 'VersionManifest',
        artifact: { size: Buffer.byteLength(texte), MD5: md5(Buffer.from(texte)), url: `${BASE}/fabric/versions/${profil.id}/${profil.id}.json` }
    }]
    let chargeur = null
    for(const lib of profil.libraries){
        const url = (lib.url || 'https://maven.fabricmc.net/').replace(/\/?$/, '/') + cheminMaven(lib.name)
        const art = await artefactDistant(url, lib.md5, lib.size)
        if(lib.name.startsWith('net.fabricmc:fabric-loader:')){ chargeur = art; continue }
        sous.push({ id: lib.name, name: `Bibliothèque (${lib.name.split(':')[1]})`, type: 'Library', artifact: art })
        process.stdout.write('.')
    }
    if(!chargeur){
        chargeur = await artefactDistant(`https://maven.fabricmc.net/${cheminMaven('net.fabricmc:fabric-loader:' + loader)}`)
    }
    return { id: `net.fabricmc:fabric-loader:${loader}`, name: `Fabric (fabric-loader ${loader})`, type: 'Fabric', artifact: chargeur, subModules: sous }
}

async function moduleModrinth(jeu, mod){
    const q = `loaders=${encodeURIComponent('["fabric"]')}&game_versions=${encodeURIComponent(JSON.stringify([jeu.minecraftVersion]))}`
    const versions = await json(`https://api.modrinth.com/v2/project/${mod.modrinth}/version?${q}`)
    const v = mod.version ? versions.find(x => x.version_number === mod.version) : versions[0]
    if(!v) throw new Error(`aucune version ${mod.version || ''} de ${mod.modrinth} pour Minecraft ${jeu.minecraftVersion}`)
    const f = v.files.find(x => x.primary) || v.files[0]
    const art = await artefactDistant(f.url)       // téléchargé pour le MD5 seulement, pas gardé
    const m = { id: `modrinth.${mod.modrinth}:${mod.modrinth}:${v.version_number}`, name: `${mod.nom} ${v.version_number}`, type: 'FabricMod', artifact: art }
    if(mod.facultatif) m.required = { value: false, def: mod.parDefaut !== false }
    return m
}

function moduleLocal(mod){
    const dossier = path.resolve(ICI, mod.local)
    if(!fs.existsSync(dossier)) throw new Error(`dossier ${dossier} absent (mod pas encore construit)`)
    const jar = fs.readdirSync(dossier).filter(n => n.endsWith('.jar') && !/-(sources|dev|javadoc)\.jar$/.test(n)).sort().pop()
    if(!jar) throw new Error(`aucun .jar dans ${dossier}`)
    const buf = fs.readFileSync(path.join(dossier, jar))
    fs.mkdirSync(path.join(FICHIERS, 'mods'), { recursive: true })
    fs.copyFileSync(path.join(dossier, jar), path.join(FICHIERS, 'mods', jar))
    const version = (jar.match(/-(\d[^-]*)\.jar$/) || [null, '0.0.0'])[1]
    return { id: `${mod.id}:${version}`, name: `${mod.nom} ${version}`, type: 'FabricMod',
        artifact: { size: buf.length, MD5: md5(buf), url: `${BASE}/mods/${encodeURIComponent(jar)}` } }
}

async function main(){
    const servers = []
    fs.mkdirSync(FICHIERS, { recursive: true })
    let manques = 0
    for(const jeu of source.jeux){
        console.log(`\n== ${jeu.name} (Minecraft ${jeu.minecraftVersion}, Fabric ${jeu.fabricLoader})`)
        const modules = []
        const nonResolus = []
        try { modules.push(await moduleFabric(jeu)); console.log(' Fabric : ok') } catch(e){ nonResolus.push(`Fabric ${jeu.fabricLoader} : ${e.message}`) }
        for(const mod of jeu.mods){
            try {
                modules.push(mod.modrinth ? await moduleModrinth(jeu, mod) : moduleLocal(mod))
                console.log(` ${mod.nom} : ok`)
            } catch(e){
                nonResolus.push(`${mod.nom} : ${e.message}`)
            }
        }
        for(const n of nonResolus) console.warn(' SAUTÉ  ' + n)
        manques += nonResolus.length
        const vignette = path.join(ICI, '..', 'app', 'assets', 'images', 'brumaria', jeu.id === 'brumaria' ? 'b' : 'q', 'vignette.jpg')
        if(fs.existsSync(vignette)) fs.copyFileSync(vignette, path.join(FICHIERS, `${jeu.id}.jpg`))
        const s = {
            id: jeu.id, name: jeu.name, description: jeu.description, icon: `${BASE}/${jeu.id}.jpg`,
            version: jeu.version, address: jeu.address, minecraftVersion: jeu.minecraftVersion,
            mainServer: !!jeu.mainServer, autoconnect: jeu.autoconnect !== false,
            javaOptions: source.java,
            modules
        }
        if(jeu._A_REMPLIR) s._A_REMPLIR = jeu._A_REMPLIR
        if(nonResolus.length) s._non_resolus = nonResolus
        servers.push(s)
    }
    fs.mkdirSync(FICHIERS, { recursive: true })
    const sortie = path.join(FICHIERS, 'distribution.json')
    fs.writeFileSync(sortie, JSON.stringify({ version: '1.0.0', _genere: new Date().toISOString(), servers }, null, 2) + '\n')
    console.log(`\nÉcrit : ${path.relative(process.cwd(), sortie)}${manques ? `  (${manques} élément(s) sauté(s) : voir « _non_resolus »)` : ''}`)
}

main().catch(e => { console.error(e); process.exit(1) })
