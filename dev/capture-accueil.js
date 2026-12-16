#!/usr/bin/env node
/**
 * Captures de vérification (pour les sessions de travail, pas pour Tom) :
 * lance le VRAI launcher (Electron) avec Playwright, dans un dossier de données jetable
 * contenant un faux compte « Tom » (aucune connexion réelle), puis écrit :
 *   dev/capture-accueil.png      accueil Quarantaine
 *   dev/capture-brumaria.png     accueil Brumaria (après clic sur la carte)
 *   dev/capture-reglages.png     réglages
 *   dev/apercu-anime.webm        vidéo Playwright : ~10 s Quarantaine puis ~10 s Brumaria, souris en mouvement
 *   (dev/video-tmp/debut.txt : secondes où commencent les deux extraits, pour ffmpeg -ss … -t 10)
 * Sous Linux sans écran : xvfb-run -a node dev/capture-accueil.js
 * Playwright n'est pas une dépendance du launcher : PLAYWRIGHT=/chemin/vers/playwright si besoin.
 */
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawn } = require('child_process')

const pw = require(process.env.PLAYWRIGHT || 'playwright')
const ICI = __dirname
const RACINE = path.join(ICI, '..')
const attendre = ms => new Promise(r => setTimeout(r, ms))

async function lancer(home, video){
    return pw._electron.launch({
        executablePath: require(path.join(RACINE, 'node_modules', 'electron')),
        args: [RACINE, '--no-sandbox'],
        cwd: RACINE,
        env: { ...process.env, HOME: home, APPDATA: '', ELECTRON_IS_DEV: '1', ELECTRON_DISABLE_SECURITY_WARNINGS: '1' },
        recordVideo: video ? { dir: video, size: { width: 1280, height: 720 } } : undefined
    })
}

async function main(){
    const serveur = spawn(process.execPath, [path.join(ICI, 'serveur-fichiers.js')], { stdio: 'ignore' })
    const home = fs.mkdtempSync(path.join(os.tmpdir(), 'brumaria-capture-'))
    try {
        await attendre(800)
        // 1) faux compte local, dans la config d'Electron (userData). Jamais envoyé nulle part :
        //    en mode dév., Helios ne revalide pas les comptes.
        const cfgPath = path.join(home, '.config', 'Brumaria Launcher', 'config.json')
        fs.mkdirSync(path.dirname(cfgPath), { recursive: true })
        const uuid = '00000000000000000000000000000000'
        const cfg = {
            authenticationDatabase: { [uuid]: { type: 'microsoft', accessToken: 'faux', username: 'Tom', uuid, displayName: 'Tom', expiresAt: Date.now() + 864e5, microsoft: { access_token: 'faux', refresh_token: 'faux', expires_at: Date.now() + 864e5 } } },
            selectedAccount: uuid,
            selectedServer: 'quarantaine'
        }
        fs.writeFileSync(cfgPath, JSON.stringify(cfg, null, 4))

        // 2) lancement, filmé
        const dossierVideo = path.join(ICI, 'video-tmp')
        fs.rmSync(dossierVideo, { recursive: true, force: true })
        const tLancement = Date.now()
        const app = await lancer(home, dossierVideo)
        const win = await app.firstWindow()
        win.on('console', m => { if(m.type() === 'error') console.log('[console]', m.text()) })
        win.on('pageerror', e => console.log('[erreur page]', e.message))
        win.on('console', m => { if(/Landing|Uibinder|Preloader|DistroAPI|ERROR|error/i.test(m.text())) console.log('[log]', m.text().slice(0, 200)) })
        await app.evaluate(({ BrowserWindow }) => { const w = BrowserWindow.getAllWindows()[0]; w.setContentSize(1280, 720); w.center() })
        try {
            await win.waitForSelector('#landingContainer', { state: 'visible', timeout: 60000 })
        } catch(e){
            await win.screenshot({ path: path.join(ICI, 'capture-echec.png') })
            throw e
        }
        await attendre(2500)
        // mouvement de souris léger pendant ~10 s (parallaxe)
        const t0 = Date.now()
        const debutVideo = (t0 - tLancement) / 1000
        while(Date.now() - t0 < 10000){
            const k = (Date.now() - t0) / 10000 * Math.PI * 2
            await win.mouse.move(640 + Math.cos(k) * 380, 360 + Math.sin(k * 2) * 160)
            await attendre(50)
            if(Date.now() - t0 > 4000 && !fs.existsSync(path.join(ICI, '.capture-faite'))){
                await win.screenshot({ path: path.join(ICI, 'capture-accueil.png') })
                fs.writeFileSync(path.join(ICI, '.capture-faite'), '')
            }
        }
        fs.rmSync(path.join(ICI, '.capture-faite'), { force: true })
        await win.click('.brCarte[data-id="brumaria"]')
        await attendre(2000)
        // ~10 s d'accueil Brumaria, souris en mouvement
        const t1 = Date.now()
        const debutBrumaria = (t1 - tLancement) / 1000
        while(Date.now() - t1 < 10000){
            const k = (Date.now() - t1) / 10000 * Math.PI * 2
            await win.mouse.move(640 - Math.cos(k) * 380, 360 + Math.sin(k * 2) * 160)
            await attendre(50)
        }
        await win.screenshot({ path: path.join(ICI, 'capture-brumaria.png') })
        await win.click('#settingsMediaButton')
        await attendre(2500)
        await win.screenshot({ path: path.join(ICI, 'capture-reglages.png') })
        await win.click('.settingsNavItem[rSc="settingsTabJava"]')
        await attendre(1200)
        await win.screenshot({ path: path.join(ICI, 'capture-reglages-java.png') })
        await win.click('.settingsNavItem[rSc="settingsTabMinecraft"]')
        await attendre(1200)
        await win.screenshot({ path: path.join(ICI, 'capture-reglages-jeu.png') })
        const video = win.video()
        await app.close()
        if(video){
            const p = await video.path()
            fs.copyFileSync(p, path.join(ICI, 'apercu-anime.webm'))
            // repère pour couper la vidéo sur les 10 s d'accueil Quarantaine (ffmpeg -ss)
            fs.writeFileSync(path.join(ICI, 'video-tmp', 'debut.txt'), debutVideo.toFixed(2) + ' ' + debutBrumaria.toFixed(2))
        }
        console.log('Captures écrites dans dev/')
    } finally {
        serveur.kill()
        fs.rmSync(home, { recursive: true, force: true })
    }
}

main().catch(e => { console.error(e); process.exit(1) })
