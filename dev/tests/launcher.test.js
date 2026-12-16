// Tests du Brumaria Launcher (node --test dev/tests) : sans Electron, sans réseau.
'use strict'
const test = require('node:test')
const assert = require('node:assert')
const fs = require('fs')
const path = require('path')
const { mcVersionAtLeast } = require('helios-core/common')
const { HeliosDistribution } = require('helios-core/common')

const RACINE = path.join(__dirname, '..', '..')

test('Helios compare bien le numéro de version « 26.3 »', () => {
    assert.ok(mcVersionAtLeast('1.13', '26.3'))
    assert.ok(mcVersionAtLeast('1.17', '26.3'))
    assert.ok(mcVersionAtLeast('1.20', '26.3'))
    assert.ok(mcVersionAtLeast('1.20.5', '26.3'))
    assert.ok(mcVersionAtLeast('26.3', '26.3'))
    assert.ok(!mcVersionAtLeast('26.4', '26.3'))
})

test('distribution.json : Quarantaine seul (Brumaria retiré jusqu\'à son ouverture), adresse, Java 25 Temurin', () => {
    const raw = JSON.parse(fs.readFileSync(path.join(RACINE, 'dev', 'fichiers', 'distribution.json'), 'utf8'))
    const d = new HeliosDistribution(raw, '/tmp/commun', '/tmp/instances')
    assert.deepStrictEqual(d.servers.map(s => s.rawServer.id), ['quarantaine'])
    const q = d.getServerById('quarantaine')
    assert.strictEqual(q.hostname, 'play.brumaria.fr')
    assert.strictEqual(q.port, 25567)
    assert.strictEqual(q.rawServer.minecraftVersion, '26.3')
    for(const s of d.servers){
        assert.strictEqual(s.effectiveJavaOptions.supported, '>=25')
        assert.strictEqual(s.effectiveJavaOptions.suggestedMajor, 25)
        assert.strictEqual(String(s.effectiveJavaOptions.distribution), 'TEMURIN')
    }
})

test('aucun mod tiers rehébergé : Sodium, Iris, Lithium, LambDynamicLights, Fabric API viennent de Modrinth', () => {
    const raw = JSON.parse(fs.readFileSync(path.join(RACINE, 'dev', 'fichiers', 'distribution.json'), 'utf8'))
    for(const s of raw.servers){
        for(const m of s.modules){
            if(m.id.startsWith('modrinth.')) assert.match(m.artifact.url, /^https:\/\/cdn\.modrinth\.com\//)
        }
    }
})

test('un seul fichier de réglages : ID client Azure, dossier de données', () => {
    const cfg = require(path.join(RACINE, 'app', 'assets', 'js', 'brumariaconfig.js'))
    assert.strictEqual(cfg.AZURE_CLIENT_ID, '6eaf89c1-9e20-4797-be79-1d11ebd3a2af')
    assert.strictEqual(cfg.DATA_FOLDER, '.brumaria-launcher')
    const ipc = require(path.join(RACINE, 'app', 'assets', 'js', 'ipcconstants.js'))
    assert.strictEqual(ipc.AZURE_CLIENT_ID, cfg.AZURE_CLIENT_ID)
})

test('les textes français existent pour le refus 403 de Mojang', () => {
    const toml = require('toml')
    const fr = toml.parse(fs.readFileSync(path.join(RACINE, 'app', 'assets', 'lang', 'fr_FR.toml'), 'utf8'))
    assert.strictEqual(fr.js.auth.microsoft.error.notApprovedTitle, 'Connexion Microsoft pas encore autorisée par Mojang')
    const en = toml.parse(fs.readFileSync(path.join(RACINE, 'app', 'assets', 'lang', 'en_US.toml'), 'utf8'))
    // toutes les clés anglaises « js » de l'accueil et de la connexion ont une traduction
    for(const k of Object.keys(en.js.landing.dlAsync)) assert.ok(fr.js.landing.dlAsync[k], 'manque js.landing.dlAsync.' + k)
    for(const k of Object.keys(en.ejs.settings)) if(!/Link$/.test(k)) assert.ok(k in fr.ejs.settings || k.startsWith('source') || k === 'support', 'manque ejs.settings.' + k)
})

test('les images en couches et les positions des fenêtres existent', () => {
    const img = path.join(RACINE, 'app', 'assets', 'images', 'brumaria')
    for(const f of ['q/ciel.jpg', 'q/asile.png', 'q/fenetres.png', 'q/premier-plan.png', 'q/brouillard-1.png', 'q/nuages.png', 'q/masque-grille.png', 'b/eclat/couches.json', 'b/logo.png', 'b/vignette.jpg']){
        assert.ok(fs.existsSync(path.join(img, f)), f)
    }
    const fen = JSON.parse(fs.readFileSync(path.join(img, 'q', 'fenetres.json'), 'utf8'))
    assert.ok(fen.fenetres.length >= 10)
    const couches = JSON.parse(fs.readFileSync(path.join(img, 'b', 'eclat', 'couches.json'), 'utf8')).couches
    for(const c of couches) if(c.fichier) assert.ok(fs.existsSync(path.join(img, 'b', 'eclat', c.fichier)), c.fichier)
    assert.ok(couches.some(c => c.type === 'nuages') && couches.some(c => c.type === 'poussiere'))
})
