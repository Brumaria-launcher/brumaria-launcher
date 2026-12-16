/**
 * Brumaria Launcher : accueil refait (sélecteur des 2 jeux, DA par jeu, actualités, musique)
 * et scène animée en couches (Quarantaine : brouillard, gyrophare, fenêtres, silhouette, nuages, parallaxe ;
 * Brumaria, l'Éclat du Cœur : nuages qui défilent, rayon du Portail qui pulse, poussière de lumière,
 * Échardes et Seuil qui flottent ; couches lues dans b/eclat/couches.json).
 *
 * Chargé après landing.js (mêmes variables globales : ConfigManager, DistroAPI, getServerStatus,
 * updateSelectedServer, refreshServerStatus, shell). Tout est dans une fonction pour ne rien redéclarer.
 */
(function(){
    'use strict'

    const brConfig = require('./assets/js/brumariaconfig')
    const IMG = 'assets/images/brumaria/'

    // ------------------------------------------------------------------ jeux connus (habillage)
    const THEMES = {
        quarantaine: { genre: 'Extraction · PvPvE de nuit', vignette: IMG + 'q/vignette.jpg' },
        brumaria:    { genre: 'MMORPG · médiéval-fantastique', vignette: IMG + 'b/vignette.jpg' }
    }
    function themeDe(serv){
        const id = serv ? String(serv.rawServer.id).toLowerCase() : ''
        return id.indexOf('brumaria') !== -1 ? 'brumaria' : 'quarantaine'
    }

    // Actualités retirées du launcher à la demande de Tom (16/12) : panneau caché (brumaria.css), plus d'exemples ni de chargement.
    const ACTUS_EXEMPLE = { quarantaine: [], brumaria: [] }
    let actus = ACTUS_EXEMPLE

    const el = id => document.getElementById(id)
    const echap = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' }[c]))

    // ------------------------------------------------------------------ thème + fondu
    let themeActuel = null
    function appliquerTheme(theme, instantane){
        if(theme === themeActuel) return
        themeActuel = theme
        document.body.setAttribute('data-jeu', theme)
        afficherActus(theme, instantane)
        majDernierePartie()
        Musique.jouer(theme)
        Scene.choisir(theme)
    }

    function afficherActus(theme, instantane){
        const liste = el('brActusListe')
        const remplir = () => {
            liste.innerHTML = (actus[theme] || []).slice(0, 3).map(a => `
                <div class="brActu">
                    <img src="${echap(a.image || (IMG + (theme === 'brumaria' ? 'b' : 'q') + '/vignette.jpg'))}" alt="" draggable="false">
                    <div class="brActuCorps">
                        <div class="brActuMeta"><span class="brActuCat${a.alerte ? ' brAlerte' : ''}">${echap(a.categorie)}</span><span class="brActuDate">${echap(a.date)}</span></div>
                        <div class="brActuTitre">${echap(a.titre)}</div>
                        <div class="brActuTexte">${echap(a.texte)}</div>
                    </div>
                </div>`).join('')
            liste.classList.remove('brCache')
        }
        if(instantane){ remplir(); return }
        liste.classList.add('brCache')
        setTimeout(remplir, 300)
    }

    async function chargerActus(){
        try {
            const rep = await fetch(brConfig.NEWS_URL, { cache: 'no-store' })
            if(!rep.ok) return
            const json = await rep.json()
            if(json && typeof json === 'object'){
                actus = Object.assign({}, ACTUS_EXEMPLE, json)
                if(themeActuel) afficherActus(themeActuel, true)
            }
        } catch(e){
            // Pas de fichier d'actualités : on garde les exemples.
        }
    }

    el('brActusTout').addEventListener('click', e => {
        e.preventDefault()
        const lien = (actus[themeActuel] || []).find(a => a.lien)
        // Lien venu du fichier distant : seulement http(s), jamais file:// ni autre protocole.
        if(lien && /^https?:\/\//i.test(String(lien.lien))) shell.openExternal(String(lien.lien))
    })

    // ------------------------------------------------------------------ dernière partie (par jeu)
    function majDernierePartie(){
        const t = Number(localStorage.getItem('brDernierePartie.' + ConfigManager.getSelectedServer()) || 0)
        const zone = el('brDernier')
        if(!t){ zone.textContent = 'Première partie : bienvenue !'; return }
        const d = new Date(t)
        const maintenant = new Date()
        const jour = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate())
        const ecart = Math.round((jour - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000)
        const quand = ecart === 0 ? 'aujourd\'hui' : ecart === 1 ? 'hier' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })
        zone.textContent = `Dernière partie : ${quand}, ${d.getHours()} h ${String(d.getMinutes()).padStart(2, '0')}`
    }
    el('launch_button').addEventListener('click', () => {
        localStorage.setItem('brDernierePartie.' + ConfigManager.getSelectedServer(), String(Date.now()))
    }, true)

    // ------------------------------------------------------------------ sélecteur des jeux
    let serveurs = []
    function dessinerCartes(){
        const choisi = ConfigManager.getSelectedServer()
        el('brNbJeux').textContent = serveurs.length + (serveurs.length > 1 ? ' jeux' : ' jeu')
        el('brCartes').innerHTML = serveurs.map(s => {
            const th = themeDe(s)
            const id = s.rawServer.id
            return `<button class="brCarte${id === choisi ? ' brChoisi' : ''}" data-id="${echap(id)}" data-theme="${th}">
                <img src="${echap(THEMES[th].vignette)}" alt="" draggable="false">
                <div class="brCarteCorps">
                    <div class="brCarteNom">${echap(String(s.rawServer.name).toUpperCase())}</div>
                    <div class="brCarteGenre">${echap(s.rawServer.description || THEMES[th].genre)}</div>
                    <div class="brCarteEtat" data-etat="${echap(id)}"><span class="brPastille"></span>…</div>
                </div>
                <span class="brCoche"><svg viewBox="0 0 12 12"><polyline points="2,6.5 5,9.2 10,3"/></svg></span>
            </button>`
        }).join('')
        el('brCartes').querySelectorAll('.brCarte').forEach(b => b.addEventListener('click', () => choisirJeu(b.getAttribute('data-id'))))
        majEtats()
    }

    function chargementEnCours(){
        return el('launch_details').style.display === 'flex'
    }

    function choisirJeu(id){
        if(chargementEnCours()) return            // pas de changement de jeu pendant un téléchargement
        if(id === ConfigManager.getSelectedServer()) return
        const serv = serveurs.find(s => s.rawServer.id === id)
        if(!serv) return
        updateSelectedServer(serv)                // fonction de Helios (landing.js) : enregistre le choix
        refreshServerStatus(true)
    }

    // On enveloppe updateSelectedServer : tout changement de jeu (même par Helios) met à jour la DA.
    const updateSelectedServerHelios = window.updateSelectedServer
    window.updateSelectedServer = function(serv){
        updateSelectedServerHelios(serv)
        document.querySelectorAll('.brCarte').forEach(b => b.classList.toggle('brChoisi', serv != null && b.getAttribute('data-id') === serv.rawServer.id))
        if(serv != null){
            el('brVersion').textContent = `${serv.rawServer.version ? 'Modpack ' + serv.rawServer.version + ' · ' : ''}${serv.rawServer.minecraftVersion}`
        }
        appliquerTheme(themeDe(serv), false)
    }

    async function majEtats(){
        for(const s of serveurs){
            const zone = document.querySelector(`.brCarteEtat[data-etat="${CSS.escape(s.rawServer.id)}"]`)
            if(!zone) continue
            try {
                const st = await getServerStatus(47, s.hostname, s.port)
                zone.innerHTML = `<span class="brPastille brOk"></span>En ligne · ${st.players.online} joueur${st.players.online > 1 ? 's' : ''}`
            } catch(e){
                zone.innerHTML = '<span class="brPastille brKo"></span>Hors ligne'
            }
        }
    }
    setInterval(majEtats, 60000)

    // Verrouille le sélecteur pendant un téléchargement (la zone de chargement de Helios est visible).
    new MutationObserver(() => el('brSelecteur').classList.toggle('brVerrou', chargementEnCours()))
        .observe(el('launch_details'), { attributes: true, attributeFilter: ['style'] })

    async function initJeux(){
        try {
            const distro = await DistroAPI.getDistribution()
            if(!distro) return
            serveurs = distro.servers
            dessinerCartes()
            const serv = distro.getServerById(ConfigManager.getSelectedServer())
            if(serv) el('brVersion').textContent = `${serv.rawServer.version ? 'Modpack ' + serv.rawServer.version + ' · ' : ''}${serv.rawServer.minecraftVersion}`
            appliquerTheme(themeDe(serv), true)
        } catch(e){
            console.warn('[Brumaria] distribution pas encore chargée', e)
        }
    }

    // ------------------------------------------------------------------ musique par jeu
    const Musique = (function(){
        const audio = el('brMusique')
        let coupe = localStorage.getItem('brSonCoupe') === '1'
        let theme = null
        let absente = false
        const bouton = el('brSon')
        function majBouton(){
            bouton.querySelector('.brSonOn').style.display = coupe ? 'none' : ''
            bouton.querySelector('.brSonOff').style.display = coupe ? '' : 'none'
            bouton.title = absente ? 'Pas encore de musique pour ce jeu (fichier assets/musique/' + theme + '.ogg absent)'
                : coupe ? 'Remettre la musique' : 'Couper la musique'
        }
        function fondu(cible, duree, fin){
            const depart = audio.volume, t0 = performance.now()
            const pas = () => {
                const k = Math.min(1, (performance.now() - t0) / duree)
                audio.volume = depart + (cible - depart) * k
                if(k < 1) requestAnimationFrame(pas); else if(fin) fin()
            }
            pas()
        }
        audio.addEventListener('error', () => {
            // Fichier manquant ou illisible : pas de plantage, on le dit seulement dans l'infobulle.
            absente = true
            majBouton()
        })
        bouton.addEventListener('click', () => {
            coupe = !coupe
            localStorage.setItem('brSonCoupe', coupe ? '1' : '0')
            if(coupe){ fondu(0, 400, () => audio.pause()) } else { lancer() }
            majBouton()
        })
        function lancer(){
            if(coupe || absente || !theme) return
            audio.volume = 0
            const p = audio.play()
            if(p && p.catch) p.catch(() => {})
            fondu(0.45, 1200)
        }
        majBouton()
        return {
            jouer(nouveau){
                theme = nouveau
                absente = false
                const changer = () => {
                    const src = `assets/musique/${nouveau}.ogg`
                    // Fichier absent : on ne tente même pas de le lire (pas d'erreur dans la console).
                    try {
                        if(!require('fs').existsSync(require('url').fileURLToPath(new URL(src, location.href)))){
                            absente = true
                            audio.removeAttribute('src')
                            majBouton()
                            return
                        }
                    } catch(_e){ /* on tente quand même */ }
                    audio.src = src
                    lancer()
                    majBouton()
                }
                if(!audio.paused) fondu(0, 600, changer); else changer()
            },
            couper(){ if(!audio.paused) fondu(0, 800, () => audio.pause()) }
        }
    })()

    // ------------------------------------------------------------------ scène animée
    const Scene = (function(){
        let plans = Array.from(document.querySelectorAll('.brPlan'))
        let actif = 'quarantaine'
        let changement = 0
        const souris = { x: 0, y: 0, lx: 0, ly: 0 }

        function redimensionner(){
            const k = Math.max(window.innerWidth / 1280, window.innerHeight / 720) * 1.06
            document.documentElement.style.setProperty('--br-k', k.toFixed(4))
            for(const c of document.querySelectorAll('#brScene canvas')){
                const r = Math.min(2, k * (window.devicePixelRatio || 1))
                c.width = Math.round(1280 * r)
                c.height = Math.round(720 * r)
                c.dataset.r = r
            }
        }
        window.addEventListener('resize', redimensionner)
        window.addEventListener('mousemove', e => {
            souris.x = e.clientX / window.innerWidth * 2 - 1
            souris.y = e.clientY / window.innerHeight * 2 - 1
        })
        document.addEventListener('mouseleave', () => { souris.x = 0; souris.y = 0 })

        const charger = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src })

        // ---------------- Quarantaine : fenêtres qui grésillent et silhouette
        const Q = { pret: false }
        async function initQ(){
            const [fen, grille, flaques] = await Promise.all([charger(IMG + 'q/fenetres.png'), charger(IMG + 'q/masque-grille.png'), charger(IMG + 'q/masque-flaques.png')])
            let donnees = { fenetres: [] }
            try { donnees = await (await fetch(IMG + 'q/fenetres.json')).json() } catch(e){ /* pas de grésillement */ }
            Q.fen = fen; Q.grille = grille; Q.flaques = flaques
            Q.k = fen ? fen.width / 1280 : 1.5
            Q.fenetres = donnees.fenetres.map((f, i) => ({
                ...f, etat: 1, cible: 1, mode: 'stable', fin: performance.now() + 2000 + Math.random() * 12000,
                capricieuse: i % 5 === 2                     // quelques fenêtres grésillent bien plus souvent
            }))
            Q.silhouette = null
            Q.prochaineSilhouette = performance.now() + 4000 + Math.random() * 6000
            Q.off = document.createElement('canvas')
            Q.pret = true
        }

        function vieFenetre(f, t){
            if(t >= f.fin){
                const r = Math.random()
                if(f.mode === 'stable'){
                    if(r < (f.capricieuse ? 0.75 : 0.35)){ f.mode = 'gresille'; f.fin = t + 300 + Math.random() * 1400 }
                    else if(r < 0.55){ f.mode = 'eteinte'; f.fin = t + 1500 + Math.random() * 7000 }
                    else { f.fin = t + 3000 + Math.random() * 14000 }
                } else if(f.mode === 'gresille'){
                    f.mode = Math.random() < 0.25 ? 'eteinte' : 'stable'
                    f.fin = t + (f.mode === 'eteinte' ? 1200 + Math.random() * 5000 : 2500 + Math.random() * 12000)
                } else {
                    f.mode = 'rallume'; f.fin = t + 250 + Math.random() * 600
                }
            }
            if(f.mode === 'stable') f.cible = 1
            else if(f.mode === 'eteinte') f.cible = 0
            else if(f.mode === 'gresille' || f.mode === 'rallume'){
                if(Math.random() < 0.35) f.cible = Math.random() < 0.5 ? 0.08 + Math.random() * 0.3 : 0.75 + Math.random() * 0.25
                if(f.mode === 'rallume' && t > f.fin - 60){ f.mode = 'stable'; f.fin = t + 3000 + Math.random() * 12000 }
            }
            f.etat += (f.cible - f.etat) * (f.mode === 'eteinte' ? 0.18 : 0.6)
        }

        function dessinerFenetres(t){
            const c = el('brQFenetres'), r = Number(c.dataset.r || 1), ctx = c.getContext('2d')
            ctx.setTransform(r, 0, 0, r, 0, 0)
            ctx.clearRect(0, 0, 1280, 720)
            if(!Q.pret || !Q.fen) return
            let total = 0
            for(const f of Q.fenetres){
                vieFenetre(f, t)
                total += f.etat
                if(f.etat < 0.02) continue
                const m = 1.2
                ctx.globalAlpha = Math.min(1, f.etat)
                ctx.globalCompositeOperation = 'source-over'
                ctx.drawImage(Q.fen, (f.x - m) * Q.k, (f.y - m) * Q.k, (f.w + 2 * m) * Q.k, (f.h + 2 * m) * Q.k, f.x - m, f.y - m, f.w + 2 * m, f.h + 2 * m)
                // halo propre à chaque fenêtre (disparaît avec elle)
                const cx = f.x + f.w / 2, cy = f.y + f.h / 2, rr = Math.max(f.w, f.h) * 1.6
                const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rr)
                g.addColorStop(0, f.c + '55'); g.addColorStop(1, f.c + '00')
                ctx.globalCompositeOperation = 'lighter'
                ctx.globalAlpha = Math.min(1, f.etat) * 0.8
                ctx.fillStyle = g
                ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2)
            }
            el('brQLueur').style.opacity = (0.25 + 0.35 * total / Math.max(1, Q.fenetres.length)).toFixed(3)
            dessinerSilhouette(ctx, t)
            ctx.globalAlpha = 1
            ctx.globalCompositeOperation = 'source-over'
        }

        function dessinerSilhouette(ctx, t){
            if(!Q.silhouette && t > Q.prochaineSilhouette){
                const candidates = Q.fenetres.filter(f => f.w >= 12 && f.w <= 20 && f.mode === 'stable' && f.etat > 0.9)
                if(candidates.length){
                    const f = candidates[Math.floor(Math.random() * candidates.length)]
                    Q.silhouette = { f, debut: t, duree: 2600 + Math.random() * 3000, sens: Math.random() < 0.5 ? -1 : 1 }
                }
                Q.prochaineSilhouette = t + 9000 + Math.random() * 14000
            }
            const s = Q.silhouette
            if(!s) return
            const k = (t - s.debut) / s.duree
            if(k >= 1 || s.f.etat < 0.3){ Q.silhouette = null; return }
            const a = Math.min(1, k / 0.18, (1 - k) / 0.22)
            const f = s.f
            const cx = f.x + f.w / 2 + s.sens * (k - 0.5) * f.w * 0.35
            ctx.save()
            ctx.beginPath(); ctx.rect(f.x, f.y, f.w, f.h); ctx.clip()
            ctx.globalCompositeOperation = 'source-over'
            ctx.globalAlpha = a * 0.92
            ctx.fillStyle = '#120c08'
            ctx.beginPath(); ctx.ellipse(cx, f.y + f.h * 0.42 + 2.6, 2.7, 3.1, 0, 0, Math.PI * 2); ctx.fill()
            ctx.beginPath()
            ctx.moveTo(cx - 5.5, f.y + f.h + 1); ctx.lineTo(cx - 4.5, f.y + f.h * 0.64); ctx.quadraticCurveTo(cx, f.y + f.h * 0.55, cx + 4.5, f.y + f.h * 0.64); ctx.lineTo(cx + 5.5, f.y + f.h + 1)
            ctx.fill()
            ctx.restore()
        }

        // ---------------- Quarantaine : gyrophare qui tourne et balaie la grille et les flaques
        const GX = 605, GY = 542
        function cone(ctx, ang, longueur, ouverture, intensite){
            const dx = Math.cos(ang), dy = Math.sin(ang)
            const px = -dy, py = dx
            const fx = GX + dx * longueur, fy = GY + dy * longueur
            const g = ctx.createLinearGradient(GX, GY, fx, fy)
            g.addColorStop(0, `rgba(255,80,66,${0.55 * intensite})`)
            g.addColorStop(0.35, `rgba(240,60,50,${0.22 * intensite})`)
            g.addColorStop(1, 'rgba(230,50,40,0)')
            ctx.fillStyle = g
            ctx.beginPath()
            ctx.moveTo(GX + px * 2, GY + py * 2)
            ctx.lineTo(fx + px * longueur * ouverture, fy + py * longueur * ouverture)
            ctx.lineTo(fx - px * longueur * ouverture, fy - py * longueur * ouverture)
            ctx.lineTo(GX - px * 2, GY - py * 2)
            ctx.closePath()
            ctx.fill()
        }
        function faisceaux(ctx, phi, force){
            // deux lampes opposées ; phi = angle de rotation (0 = vers la droite, pi/2 = vers nous)
            for(const decal of [0, Math.PI]){
                const a = phi + decal
                const versNous = Math.sin(a)                 // 1 = face à nous (flash), -1 = dos
                const intensite = force * (versNous > 0 ? 0.55 + 0.45 * versNous : 0.35 + 0.25 * (1 + versNous))
                const ang = Math.atan2(0.10 + 0.22 * Math.max(0, versNous), Math.cos(a))   // plonge un peu vers le sol en face
                const longueur = 160 + 520 * Math.abs(Math.cos(a))
                const ouverture = 0.09 + 0.22 * Math.max(0, versNous)
                cone(ctx, ang, longueur, ouverture, intensite)
            }
        }
        function dessinerGyro(t){
            const c = el('brQGyro'), r = Number(c.dataset.r || 1), ctx = c.getContext('2d')
            ctx.setTransform(r, 0, 0, r, 0, 0)
            ctx.clearRect(0, 0, 1280, 720)
            const phi = (t / 1700) * Math.PI * 2
            const flash = Math.max(0, Math.sin(phi), Math.sin(phi + Math.PI)) ** 6     // pic quand une lampe nous fait face
            ctx.globalCompositeOperation = 'lighter'
            // lueur rouge diffuse sur toute la scène quand la lampe est face à nous
            let g = ctx.createRadialGradient(GX, GY, 0, GX, GY, 620)
            g.addColorStop(0, `rgba(232,70,60,${0.10 + 0.18 * flash})`)
            g.addColorStop(1, 'rgba(232,70,60,0)')
            ctx.fillStyle = g; ctx.fillRect(0, 0, 1280, 720)
            // faisceaux dans le brouillard
            faisceaux(ctx, phi, 0.75)
            // la grille s'allume là où passe le faisceau (masque de la grille)
            if(Q.grille){
                const o = Q.off, oc = o.getContext('2d')
                if(o.width !== c.width){ o.width = c.width; o.height = c.height }
                oc.setTransform(r, 0, 0, r, 0, 0)
                oc.globalCompositeOperation = 'source-over'
                oc.clearRect(0, 0, 1280, 720)
                oc.globalCompositeOperation = 'lighter'
                faisceaux(oc, phi, 1.8)
                g = oc.createRadialGradient(GX, GY, 0, GX, GY, 140)
                g.addColorStop(0, `rgba(255,90,70,${0.5 + 0.5 * flash})`); g.addColorStop(1, 'rgba(255,90,70,0)')
                oc.fillStyle = g; oc.fillRect(0, 0, 1280, 720)
                oc.globalCompositeOperation = 'destination-in'
                oc.drawImage(Q.grille, 0, 0, 1280, 720)
                // reflets dans les flaques : traînée verticale sous la lampe + reflet du faisceau au sol
                oc.globalCompositeOperation = 'source-over'
                ctx.setTransform(1, 0, 0, 1, 0, 0)
                ctx.drawImage(o, 0, 0)
                ctx.setTransform(r, 0, 0, r, 0, 0)
                oc.clearRect(0, 0, 1280, 720)
                oc.globalCompositeOperation = 'lighter'
                const ry = 690
                g = oc.createRadialGradient(GX, ry, 0, GX, ry, 60)
                g.addColorStop(0, `rgba(255,80,66,${0.35 + 0.65 * flash})`); g.addColorStop(1, 'rgba(255,80,66,0)')
                oc.save(); oc.translate(GX, ry); oc.scale(0.5, 1.6); oc.translate(-GX, -ry)
                oc.fillStyle = g; oc.fillRect(GX - 80, ry - 80, 160, 160); oc.restore()
                for(const decal of [0, Math.PI]){
                    const a = phi + decal
                    const x = GX + Math.cos(a) * 420 * (0.4 + 0.6 * Math.abs(Math.cos(a)))
                    const inten = 0.25 + 0.5 * Math.max(0, Math.sin(a))
                    g = oc.createRadialGradient(x, 680, 0, x, 680, 150)
                    g.addColorStop(0, `rgba(240,70,56,${0.45 * inten})`); g.addColorStop(1, 'rgba(240,70,56,0)')
                    oc.save(); oc.translate(x, 680); oc.scale(1.8, 0.35); oc.translate(-x, -680)
                    oc.fillStyle = g; oc.fillRect(x - 160, 520, 320, 320); oc.restore()
                }
                if(Q.flaques){
                    oc.globalCompositeOperation = 'destination-in'
                    oc.drawImage(Q.flaques, 0, 0, 1280, 720)
                }
                ctx.setTransform(1, 0, 0, 1, 0, 0)
                ctx.drawImage(o, 0, 0)
                ctx.setTransform(r, 0, 0, r, 0, 0)
            }
            // tête du gyrophare
            g = ctx.createRadialGradient(GX, GY, 0, GX, GY, 16 + 26 * flash)
            g.addColorStop(0, 'rgba(255,220,210,0.95)'); g.addColorStop(0.25, `rgba(255,80,66,${0.7 + 0.3 * flash})`); g.addColorStop(1, 'rgba(255,60,50,0)')
            ctx.fillStyle = g; ctx.fillRect(GX - 60, GY - 60, 120, 120)
            ctx.globalCompositeOperation = 'source-over'
        }

        // ---------------- Brumaria (l'Éclat du Cœur) : couches décrites par b/eclat/couches.json
        async function initB(){
            const monde = el('brMondeB')
            let manif = { couches: [] }
            try { manif = await (await fetch(IMG + 'b/eclat/couches.json')).json() } catch(_e){ return }
            let flottes = 0
            for(const c of manif.couches){
                const plan = document.createElement('div')
                plan.className = 'brPlan'
                plan.dataset.prof = c.prof || 0
                if(c.type === 'poussiere'){
                    const cv = document.createElement('canvas')
                    cv.className = 'brPlein brEcran'
                    cv.id = 'brBPoussiere'
                    plan.appendChild(cv)
                } else if(c.type === 'nuages'){
                    const bande = document.createElement('div')
                    bande.className = 'brDefile'
                    const haut = c.haut != null ? c.haut : 0, bas = c.bas != null ? c.bas : 720
                    // largeur d'une tuile à l'écran = largeur de l'image ramenée à la hauteur de la bande
                    const tuile = c.largeur && c.hauteur ? Math.round(c.largeur * (bas - haut) / c.hauteur) : 2560
                    Object.assign(bande.style, { top: haut + 'px', height: (bas - haut) + 'px', backgroundImage: `url('${IMG}b/eclat/${c.fichier}')`,
                        backgroundSize: `${tuile}px 100%`, animationDuration: (c.duree || 180) + 's' })
                    bande.style.setProperty('--br-tuile', tuile + 'px')
                    if(c.sens === 1) bande.style.animationDirection = 'reverse'          // vers la droite
                    bande.classList.add('brDefileTuile')
                    plan.appendChild(bande)
                } else {
                    const img = document.createElement('img')
                    img.className = 'brPlein'
                    img.draggable = false
                    img.src = `${IMG}b/eclat/${c.fichier}`
                    if(c.type === 'rayon') img.classList.add('brRayon', 'brEcran')    // lueur : en « screen », pas posée
                    if(c.type === 'fond' && c.respire) img.style.animation = `brRespire ${c.respire / 2}s ease-in-out infinite alternate`
                    if(c.type === 'flotte'){
                        img.style.setProperty('--br-amp', (c.amplitude || 4) + 'px')
                        const demi = (c.periode || 8) / 2
                        const retard = -(c.phase != null ? c.phase : flottes * 1.3)
                        img.style.animation = `brFlotte ${demi}s ease-in-out ${retard}s infinite alternate`
                            + (c.scintille ? ', brScintille 1.7s ease-in-out infinite alternate' : '')
                        img.classList.add('brFlotte')
                        flottes++
                    }
                    if(c.type === 'voile'){ monde.appendChild(img); continue }   // le voile ne bouge pas
                    plan.appendChild(img)
                }
                monde.appendChild(plan)
            }
            plans = Array.from(document.querySelectorAll('.brPlan'))
            redimensionner()
        }

        // poussière de lumière qui monte doucement et scintille
        const grains = Array.from({ length: 90 }, () => ({
            x: Math.random() * 1280, y: Math.random() * 720, v: 5 + Math.random() * 14, derive: Math.random() * Math.PI * 2,
            ph: Math.random() * Math.PI * 2, f: 0.5 + Math.random() * 1.5, taille: 0.6 + Math.random() * 1.9
        }))
        function dessinerPoussiere(t, dt){
            const c = el('brBPoussiere')
            if(!c) return
            const r = Number(c.dataset.r || 1), ctx = c.getContext('2d')
            ctx.setTransform(r, 0, 0, r, 0, 0)
            ctx.clearRect(0, 0, 1280, 720)
            ctx.globalCompositeOperation = 'lighter'
            for(const g of grains){
                g.derive += (Math.random() - 0.5) * 0.05
                g.x += Math.cos(g.derive) * 4 * dt
                g.y -= g.v * dt
                if(g.y < -10){ g.y = 730; g.x = Math.random() * 1280 }
                if(g.x < -10) g.x = 1290; if(g.x > 1290) g.x = -10
                const a = 0.35 + 0.65 * Math.max(0, Math.sin(t / 1000 * g.f + g.ph)) ** 2
                const rr = g.taille * 4
                const gr = ctx.createRadialGradient(g.x, g.y, 0, g.x, g.y, rr)
                gr.addColorStop(0, `rgba(255,252,236,${0.85 * a})`); gr.addColorStop(0.3, `rgba(255,226,160,${0.35 * a})`); gr.addColorStop(1, 'rgba(255,220,150,0)')
                ctx.fillStyle = gr
                ctx.fillRect(g.x - rr, g.y - rr, rr * 2, rr * 2)
            }
            ctx.globalCompositeOperation = 'source-over'
        }

        // ---------------- boucle
        let avant = performance.now()
        function image(t){
            const dt = Math.min(0.1, (t - avant) / 1000)
            avant = t
            if(!document.hidden){
                souris.lx += (souris.x - souris.lx) * 0.05
                souris.ly += (souris.y - souris.ly) * 0.05
                for(const p of plans){
                    const prof = Number(p.dataset.prof || 0)
                    p.style.transform = `translate3d(${(-souris.lx * 22 * prof).toFixed(2)}px, ${(-souris.ly * 12 * prof).toFixed(2)}px, 0)`
                }
                const fondu = t - changement < 1000     // pendant le fondu, les deux mondes bougent
                if(actif === 'quarantaine' || fondu){
                    dessinerFenetres(t)
                    dessinerGyro(t)
                }
                if(actif === 'brumaria' || fondu) dessinerPoussiere(t, dt)
            }
            requestAnimationFrame(image)
        }

        redimensionner()
        initQ()
        initB()
        requestAnimationFrame(image)
        document.addEventListener('visibilitychange', () => document.body.classList.toggle('brPause', document.hidden))

        return {
            choisir(theme){ if(theme !== actif){ actif = theme; changement = performance.now() } },
            souris
        }
    })()

    // ------------------------------------------------------------------ démarrage
    appliquerTheme(themeDe(null), true)
    // chargerActus() : actualités retirées (Tom, 16/12)
    // La distribution est chargée par uibinder.js ; on réessaie jusqu'à l'avoir.
    let essais = 0
    const attendre = setInterval(async () => {
        essais++
        try {
            const d = await DistroAPI.getDistribution()
            if(d && d.servers && d.servers.length){
                clearInterval(attendre)
                await initJeux()
            }
        } catch(e){ /* pas encore */ }
        if(essais > 60) clearInterval(attendre)
    }, 500)

    // Coupe la musique quand le jeu se lance (la fenêtre du launcher se cache ou passe derrière).
    window.addEventListener('blur', () => { if(chargementEnCours()) Musique.couper() })

    // Pour les captures de test (dev/capture-accueil.js) : choisir un jeu sans cliquer.
    window.brumariaApercu = { choisirJeu, appliquerTheme, souris: Scene.souris }
})()
