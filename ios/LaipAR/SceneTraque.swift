import RealityKit
import UIKit

@MainActor final class SceneTraque: SceneDeJeu {
    let racine = Entity()
    private let m: Modele, monde: Monde, eclats = Eclats(), filet = Filet(), etoiles = Entity(), nuit: Bool, rage: Bool, bete: Bestiole, dore = Bestiole(rayon: 0.13, couleur: Formes.beurre, graine: 41, bete: false, yeux: 2, metal: 0.9)
    private var petits: [(b: Bestiole, s: Suivi, signe: Entity)] = [], croquettes: [Int: ModelEntity] = [:], suiviBete = Suivi(), suiviDore = Suivi(), vise = -1, bip: Float = 0, traine: Float = 0
    init(_ m: Modele, _ monde: Monde) {
        self.m = m; self.monde = monde; let a = m.salon["monde"]["ambiance"].s; nuit = a == "nuit"; rage = a == "rage"
        bete = Bestiole(rayon: rage ? 0.45 : 0.38, couleur: rage ? UIColor(red: 0.86, green: 0.13, blue: 0.16, alpha: 1) : Formes.corail, graine: 3, bete: true, yeux: nuit ? 3 : rage ? 1.5 : 0)
        for e in [bete.racine, dore.racine, filet.racine, etoiles, eclats.racine] { racine.addChild(e) }; dore.racine.isEnabled = false; etoiles.isEnabled = false
        for k in 0..<5 { let a = Float(k) * 1.257, e = Entity(); e.addChild(Formes.texte("★", 0.13, Formes.beurre)); e.position = [cos(a) * 0.36, 0, sin(a) * 0.36]; e.orientation = simd_quatf(angle: .pi / 2 - a, axis: [0, 1, 0]); etoiles.addChild(e) }
    }

    func vivre(_ c: Contexte) {
        let M = c.salon["monde"], T = c.trame, l = T["p"].l; guard !l.isEmpty else { return }
        while petits.count < l.count {
            let sorte = M["petits"][petits.count][1].i, b = Bestiole(rayon: 0.135, couleur: Formes.petits[sorte % 8], graine: sorte + 5, bete: false, yeux: nuit ? 3.5 : 0), s = Formes.objet(Formes.cone(0.06, 0.13), Formes.matiere(Formes.corail, lueur: 1.5)); s.orientation = simd_quatf(angle: .pi, axis: [1, 0, 0]); s.isEnabled = false
            racine.addChild(b.racine); racine.addChild(s); petits.append((b, Suivi(), s))
        }
        let rang = M["chasseurs"].l.firstIndex { $0.id == c.moi }, moi = rang.map { T["c"][$0] } ?? J(nil); vise = moi.nul || moi[4].i == -1 ? -1 : abs(moi[4].i); let charge = moi[5].f / 100
        for i in l.indices where i < petits.count {
            let p = l[i], dehors = p[0].i > -5000; petits[i].b.racine.isEnabled = dehors; petits[i].signe.isEnabled = dehors && p[3].b; guard dehors else { petits[i].s.vu = false; continue }
            petits[i].s.vers([p[0].f / 100, 0, p[1].f / 100], c.dt); let s = petits[i].s, q = petits[i].b; q.racine.position = s.p; q.colere = i == vise && moi[4].i >= 0 ? 0.3 + charge * 0.7 : p[3].b ? 0.6 : 0
            q.vivre(c.t + Float(i), c.dt, cap: s.vitesse > 0.1 ? s.cap : atan2(c.oeil.x - s.p.x, c.oeil.z - s.p.z), marche: s.vitesse, cible: c.oeil)
            // Sous son meuble on ne le voit pas : une flèche rouge danse au-dessus quand il gratte.
            petits[i].signe.position = [s.p.x, c.plan.en(s.p.x, s.p.z).1 + 0.5 + 0.05 * sin(c.t * 9), s.p.z]
        }
        // Le filet se tend : des petits coups de plus en plus serrés.
        if vise >= 0 { bip -= c.dt; if bip <= 0 { bip = 0.28 - 0.2 * charge; m.sons.toucher(CGFloat(0.35 + 0.6 * charge)) } }
        var la = Set<Int>()
        for q in T["q"].l {
            let n = q[0].i; la.insert(n); if croquettes[n] == nil { let e = Formes.objet(.generateBox(size: 0.075, cornerRadius: 0.026), Formes.matiere(Formes.beurre, rugueux: 0.3, metal: 0.4, lueur: q[3].b ? 2.5 : 0.7)); if q[3].b { e.scale = .init(repeating: 1.7) }; e.addChild(Formes.ombre(0.04)); racine.addChild(e); croquettes[n] = e }
            croquettes[n]!.position = [q[1].f / 100, 0.07 + 0.025 * sin(c.t * 3 + Float(n)), q[2].f / 100]; croquettes[n]!.orientation = simd_quatf(angle: c.t * 1.6 + Float(n), axis: [0, 1, 0])
        }
        for (n, e) in croquettes where !la.contains(n) { e.removeFromParent(); croquettes[n] = nil }
        let b = T["b"]; suiviBete.vers([b[0].f / 100, 0, b[1].f / 100], c.dt); let gronde = b[2].i == 2, sonnee = b[2].i == 3; bete.sonnee = sonnee; etoiles.isEnabled = sonnee; etoiles.position = suiviBete.p + [0, rage ? 1.15 : 1, 0]; etoiles.orientation = simd_quatf(angle: c.t * 2.6, axis: [0, 1, 0]); bete.racine.position = suiviBete.p; bete.colere = gronde ? 1 : rage && !sonnee ? 0.35 : 0
        bete.vivre(c.t, c.dt, cap: gronde || suiviBete.vitesse < 0.1 ? atan2(c.oeil.x - suiviBete.p.x, c.oeil.z - suiviBete.p.z) : suiviBete.cap, marche: suiviBete.vitesse, cible: c.oeil)
        // La flèche montre la Bête qui charge, puis la Bête sonnée si on lui tourne le dos.
        let menace = gronde && rang != nil && b[3].i == rang, cote = Regard.cote(c.oeil, c.regard, suiviBete.p); let f: Float? = menace || sonnee && rang != nil && abs(cote) > 0.42 ? cote : nil; if f != m.fleche { m.fleche = f }
        let o = T["o"]; dore.racine.isEnabled = !o.nul
        if o.nul { suiviDore.vu = false } else {
            suiviDore.vers([o[0].f / 100, 0, o[1].f / 100], c.dt); dore.racine.position = suiviDore.p; dore.colere = moi[4].i == -2 ? 0.3 + charge * 0.7 : 0; dore.vivre(c.t, c.dt, cap: suiviDore.cap, marche: suiviDore.vitesse, cible: c.oeil)
            traine -= c.dt; if traine <= 0 { traine = 0.12; eclats.lancer(suiviDore.p + [0, 0.12, 0], [Formes.beurre, Formes.os], nombre: 2, force: 0.8, lueur: 3) }
        }
        filet.vivre(c.dt); eclats.vivre(c.dt)
        monde.lumiere = .init(halo: nuit ? 1.3 : 0.9, chaleur: 0, bord: [1, 0.12, 0.1, menace ? 0.3 : rage ? 0.12 : 0], nuit: nuit ? 1 : 0)
    }
    func evenement(_ e: J, _ c: Contexte) {
        let M = c.salon["monde"], lieu = { (id: String) -> SIMD3<Float>? in M["petits"].l.firstIndex { $0[0].id == id }.flatMap { $0 < self.petits.count && self.petits[$0].s.vu ? self.petits[$0].s.p + [0, 0.15, 0] : nil } }, moi = e[1].id == c.moi
        switch e[0].s {
        case "pris":
            let p = lieu(e[1].id); if let p { eclats.lancer(p, [Formes.menthe, Formes.beurre, Formes.os]) }; m.sons.jouer(.filet, ici: p.map(monde.versMonde))
            if e[2].id == c.moi { m.sons.prevenir(.success); m.dire("Attrapé ! +1"); if let p { filet.lancer(c.oeil + c.regard * 0.4 - [0, 0.15, 0], p) } }
        case "or": m.sons.jouer(.cale); m.dire("Un petit doré ! Il vaut 2")
        case "prisor":
            let p = suiviDore.p + [0, 0.15, 0]; eclats.lancer(p, [Formes.beurre, Formes.os], nombre: 44, force: 3, lueur: 3); m.sons.jouer(.filet, ici: monde.versMonde(p))
            if moi { filet.lancer(c.oeil + c.regard * 0.4 - [0, 0.15, 0], p); m.sons.jouer(.bravo); m.sons.prevenir(.success); m.dire("Le doré ! +2") }
        case "coup": bete.cogner(); let p = suiviBete.p + [0, 0.5, 0]; eclats.lancer(p, [Formes.beurre, Formes.corail], nombre: 6, force: 1.8, lueur: 2); m.sons.jouer(.bois, ici: monde.versMonde(p))
        case "assomme":
            let p = suiviBete.p + [0, 0.5, 0]; eclats.lancer(p, [Formes.corail, Formes.beurre, Formes.menthe], nombre: 40, force: 3, lueur: 2); if e.l.dropFirst().contains(where: { $0.id == c.moi }) { m.sons.jouer(.bravo); m.sons.prevenir(.success); m.dire("Elle s’enfuit ! +1") }
        case "miam": m.sons.jouer(.miam, ici: lieu(e[1].id).map(monde.versMonde), volume: 0.8)
        case "gratte": m.sons.jouer(.gratte, ici: lieu(e[1].id).map(monde.versMonde)); m.dire("Ça gratte sous un meuble")
        case "gronde": m.sons.jouer(.grogne, ici: monde.versMonde(suiviBete.p + [0, 0.5, 0]), volume: moi ? 1 : 0.5); if moi { m.sons.cogner() }
        case "repousse": if moi { m.sons.prevenir(.success); m.dire("Repoussée ! +1") }
        case "griffe": m.sons.jouer(.griffe, ici: monde.versMonde(suiviBete.p)); if moi { m.sons.prevenir(.error); m.sons.cogner(); m.dire("Griffé ! −1, filet coincé", bien: false) }
        default: break
        }
    }
}
