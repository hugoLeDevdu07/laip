import RealityKit
import UIKit
import simd

/// La Nuit des Minuscules, vue par le géant : les étoiles à décrocher, les deux peuples à ses pieds, le chat et la Lune.
/// Les règles sont sur le PC (lib/ar-minuscules.js) ; la trame est décrite dans lib/ar-nuit.js.
@MainActor final class SceneNuit: SceneDeJeu {
    let racine = Entity()
    private let m: Modele, monde: Monde, eclats = Eclats(), viseur = Entity(), anneau: ModelEntity
    private var villages: [Village] = [], petits: [Monture] = [], chouettes: [Int: Chouette] = [:], astres: [Int: Astre] = [:], gouttes: [Int: (e: Entity, bille: ModelEntity, halo: ModelEntity)] = [:], balises: [(e: ModelEntity, k: Int)] = [], chat: ChatNoir?, lune: LuneTombee?, fleche: ModelEntity
    init(_ m: Modele, _ monde: Monde) {
        self.m = m; self.monde = monde; anneau = Formes.objet(Formes.tour([[0.145, 0.004], [0.13, 0.004]], cotes: 36), Formes.matiere(Formes.beurre, lueur: 2.5)); anneau.orientation = simd_quatf(angle: .pi / 2, axis: [1, 0, 0]); viseur.addChild(anneau); viseur.isEnabled = false
        fleche = Formes.objet(Formes.cone(0.09, 0.2), Formes.matiere(Formes.beurre, lueur: 2)); fleche.orientation = simd_quatf(angle: .pi, axis: [1, 0, 0]); fleche.isEnabled = false
        racine.addChild(viseur); racine.addChild(fleche); racine.addChild(eclats.racine)
    }
    /// Son rang parmi les géants, et son clan.
    private func rang(_ c: Contexte) -> Int? { c.salon["monde"]["geants"].l.firstIndex { $0[0].id == c.moi } }
    private func clan(_ c: Contexte) -> Int { rang(c).map { c.salon["monde"]["geants"][$0][1].i } ?? 0 }
    private func sol(_ x: J, _ z: J) -> SIMD3<Float> { SIMD3<Float>(x.f / 100, 0, z.f / 100) }

    func vivre(_ c: Contexte) {
        let M = c.salon["monde"], T = c.trame; guard !T.nul else { return }
        installer(c, M); let k = rang(c), mien = clan(c), vise = k.map { T["g"][$0][7].s } ?? "", rit = k.map { T["g"][$0][5].i > 0 } ?? false
        for (i, v) in villages.enumerated() { v.vivre(c.t, c.dt, lumieres: T["s"][i].i, but: M["but"].f, aube: T["a"].b, oeil: c.oeil) }
        for (i, p) in T["p"].l.enumerated() where i < petits.count { petits[i].vivre(c.t + Float(i) * 0.37, c.dt, vers: sol(p[0], p[1]), charge: p[2].i, dos: p[3].i > 0, plume: p[5].b, oeil: c.oeil) }
        for (i, e) in chouettes { let g = T["g"][i], a = g[3].f / 57.3; e.vivre(c.t + Float(i), c.dt, vers: SIMD3<Float>(g[0].f / 100, g[1].f / 100, g[2].f / 100), cap: atan2(cos(a), sin(a)), rit: g[5].i > 0) }
        briller(T, c, vise); allumer(T, c); veiller(T, c, vise); appeler(T, c, mien)
        // Une nuit douce : on voit où l'on marche. À l'aube, les bords rosissent.
        monde.lumiere = .init(halo: 1.3, chaleur: 0, bord: rit ? [1, 0.42, 0.3, 0.35] : T["a"].b ? [1, 0.55, 0.35, 0.18] : [0.1, 0.12, 0.4, 0.22], nuit: 0.45); eclats.vivre(c.dt)
    }
    private func installer(_ c: Contexte, _ M: J) {
        if villages.isEmpty { for k in 0..<2 { let v = Village(clan: k), n = M["nids"][k]; v.racine.position = sol(n[0], n[1]); racine.addChild(v.racine); villages.append(v) } }
        while petits.count < M["petits"].l.count { let p = M["petits"][petits.count], j = m.joueur(p[0].id), seul = j.nul; let e = Monture(clan: p[1].i, nom: seul ? "" : j["nom"].s, couleur: seul ? Formes.os : UIColor(hexa: j["couleur"].s)); racine.addChild(e.racine); petits.append(e) }
        for (i, g) in M["geants"].l.enumerated() where chouettes[i] == nil && (g[2].b || c.salon["demo"].b) && g[0].id != c.moi { let e = Chouette(clan: g[1].i); racine.addChild(e.racine); chouettes[i] = e }
    }
    private func briller(_ T: J, _ c: Contexte, _ vise: String) {
        var la = Set<Int>(); for e in T["e"].l {
            let n = e[0].i; la.insert(n); let a: Astre; if let x = astres[n] { a = x } else { a = Astre(or: e[4].b); racine.addChild(a.racine); astres[n] = a }
            a.vivre(c.t + Float(n), c.dt, SIMD3<Float>(e[1].f / 100, e[2].f / 100, e[3].f / 100), coups: e[5].f / 100, vise: vise == "e\(n)", oeil: c.oeil)
        }
        for (n, a) in astres where !la.contains(n) { a.racine.removeFromParent(); astres[n] = nil }
    }
    private func allumer(_ T: J, _ c: Contexte) {
        var la = Set<Int>(); for q in T["q"].l {
            let n = q[0].i, or = q[3].i > 1; la.insert(n)
            if gouttes[n] == nil { let e = Entity(), b = Formes.objet(.generateSphere(radius: or ? 0.045 : 0.034), or ? Peuple.or : Peuple.lueur), h = Peuple.halo(or ? 0.26 : 0.2, or ? Formes.beurre : Peuple.lune, 0.75); e.addChild(h); e.addChild(b); e.addChild(Peuple.anneau(0.075, 0.012, Formes.voile(or ? Formes.beurre : Peuple.lune, 0.6))); e.position = sol(q[1], q[2]); b.position.y = q[4].f / 100; racine.addChild(e); gouttes[n] = (e, b, h) }
            guard let g = gouttes[n] else { continue }; g.e.position += (sol(q[1], q[2]) - g.e.position) * min(1, c.dt * 12); let y = q[4].f / 100 + 0.055 + 0.012 * sin(c.t * 4 + Float(n)); g.bille.position.y += (y - g.bille.position.y) * min(1, c.dt * 10); g.bille.isEnabled = !q[5].b || sin(c.t * 16) > -0.2; g.halo.isEnabled = g.bille.isEnabled; g.halo.position = g.bille.position; g.halo.orientation = Peuple.faceA(c.oeil, g.e.position + g.bille.position) // elle clignote avant de s'éteindre
        }
        for (n, g) in gouttes where !la.contains(n) { g.e.removeFromParent(); gouttes[n] = nil }
    }
    private func veiller(_ T: J, _ c: Contexte, _ vise: String) {
        let q = T["c"]; if q.nul { chat?.racine.isEnabled = false } else { if chat == nil { let e = ChatNoir(); racine.addChild(e.racine); chat = e }; chat?.racine.isEnabled = true; chat?.vivre(c.t, c.dt, vers: sol(q[0], q[1]), etat: q[2].i, oeil: c.oeil) }
        let l = T["l"]; if l.nul { lune?.racine.removeFromParent(); lune = nil } else { if lune == nil { let e = LuneTombee(); racine.addChild(e.racine); lune = e }; lune?.vivre(c.t, c.dt, sol(l[0], l[1]), faits: [l[2].i, l[3].i], tenue: [l[5].b, l[6].b], angle: vise == "lune" ? m.roue.angle : 0.35, oeil: c.oeil) }
        // Un cercle entoure ce que la prochaine tape touchera.
        let p = lieu(vise, T); viseur.isEnabled = p != nil && vise != "lune"; if let p { let g: Float = vise.hasPrefix("e") ? 1.25 : vise == "chat" ? 2 : 1.3, d = c.oeil - p; viseur.look(at: p - d, from: p, relativeTo: racine); viseur.scale = SIMD3<Float>(repeating: g * (1 + 0.06 * sin(c.t * 9))); anneau.model?.materials = [vise.hasPrefix("m") ? SceneNuit.rouge : SceneNuit.jaune] }
    }
    private static let rouge = Formes.matiere(Formes.corail, lueur: 2.5), jaune = Formes.matiere(Formes.beurre, lueur: 2.5)
    private func lieu(_ nom: String, _ T: J) -> SIMD3<Float>? {
        if nom.isEmpty { return nil }; if nom == "chat" { return chat.map { $0.lieu + [0, 0.17, 0] } }; if nom == "lune" { return lune.map { $0.racine.position + [0, 0.27, 0] } }
        guard let n = Int(nom.dropFirst()) else { return nil }; if nom.hasPrefix("e") { return astres[n]?.lieu }; return n < petits.count ? petits[n].lieu + [0, 0.12, 0] : nil
    }
    /// Un Minuscule de son clan appelle : des ronds au sol, une flèche au-dessus, et une autre à l'écran s'il est derrière soi.
    private func appeler(_ T: J, _ c: Contexte, _ mien: Int) {
        let l = T["b"].l.filter { $0[2].i == mien }, b = l.first; if balises.isEmpty { for k in 0..<3 { let e = Peuple.anneau(0.12, 0.02, Formes.matiere(Peuple.clans[mien], lueur: 2)); e.isEnabled = false; racine.addChild(e); balises.append((e, k)) } }
        let p = b.map { sol($0[0], $0[1]) }; for x in balises { x.e.isEnabled = p != nil; if let p { let u = (c.t * 1.1 + Float(x.k) / 3).truncatingRemainder(dividingBy: 1), g = 0.5 + u * 2.4; x.e.position = p; x.e.scale = [g, 1, g] } }
        fleche.isEnabled = p != nil; if let p { fleche.position = p + [0, 0.75 + 0.06 * sin(c.t * 7), 0] }
        let cote = p.map { Regard.cote(c.oeil, c.regard, $0) }.flatMap { abs($0) > 0.45 ? $0 : nil }; if m.fleche != cote { m.fleche = cote }
    }

    /// Ce qu'il y a au bout du viseur, avec les règles du PC (`cibles` et `atteint` dans lib/ar-minuscules.js) : 3,2 m au plus, 30 cm d'écart, rien devant.
    func viser(_ T: J, _ M: J, moi: String, _ oeil: SIMD3<Float>, _ regard: SIMD3<Float>, visible: (SIMD3<Float>) -> Bool) -> String? {
        let mien = M["geants"].l.first { $0[0].id == moi }.map { $0[1].i } ?? 0; var l: [(String, SIMD3<Float>)] = []
        for e in T["e"].l { l.append(("e\(e[0].i)", SIMD3<Float>(e[1].f / 100, e[2].f / 100, e[3].f / 100))) }
        for (i, p) in T["p"].l.enumerated() { let q = M["petits"][i], a = sol(p[0], p[1]), n = M["nids"][q[1].i]; if q[1].i == mien || p[3].i > 0 || simd_distance(a, sol(n[0], n[1])) < M["halo"].f { continue }; l.append(("m\(i)", a + [0, 0.12, 0])) }
        let c = T["c"], u = T["l"]; if !c.nul, c[2].i != 2 { l.append(("chat", sol(c[0], c[1]) + [0, 0.2, 0])) }; if !u.nul { l.append(("lune", sol(u[0], u[1]) + [0, 0.25, 0])) }
        var mieux: (String, Float)?; for (nom, p) in l {
            let d = simd_distance(oeil, p); guard d > 0.15, d < 3.2 else { continue }; let a = Regard.angle(oeil, regard, p); guard a <= max(7, atan(0.3 / d) * 57.3), a < mieux?.1 ?? 999, visible(p) else { continue }; mieux = (nom, a)
        }
        return mieux?.0
    }

    func evenement(_ e: J, _ c: Contexte) {
        let M = c.salon["monde"], moi = c.moi, G = M["geants"].l, P = M["petits"].l, mien = clan(c), rangP = { (id: String) -> Int? in P.firstIndex { $0[0].id == id }.flatMap { $0 < self.petits.count ? $0 : nil } }, nom = { (j: J) -> String in let n = self.m.joueur(j.id)["nom"].s; return n.isEmpty ? "Un Minuscule" : n }
        func ici(_ p: SIMD3<Float>) -> SIMD3<Float> { monde.versMonde(p) }
        switch e[0].s {
        case "tinte": if let a = astres[e[1].i] { a.tinter(); m.sons.jouer(.bip, ici: ici(a.lieu), volume: 0.7) }
        case "tombe":
            let or = e[3].i > 1; if let a = astres[e[1].i] ?? astres.values.min(by: { simd_distance($0.lieu, c.oeil + c.regard * 1.5) < simd_distance($1.lieu, c.oeil + c.regard * 1.5) }), e[2].id == moi { eclats.lancer(a.lieu, [or ? Formes.beurre : Peuple.lune, Formes.os], nombre: or ? 34 : 18, force: 1.8, lueur: 2.5, forme: Peuple.paillette) }
            if e[2].id == moi { m.sons.jouer(.cale); m.sons.prevenir(.success); if or { m.dire("Une dorée ! Elle vaut 2") } }
        case "prend": if let k = rangP(e[1].id) { m.sons.jouer(.miam, ici: ici(petits[k].lieu), volume: 0.6) }
        case "livre":
            guard let k = rangP(e[1].id) else { return }; let q = P[k][1].i; guard q < villages.count else { return }; let p = villages[q].racine.position; villages[q].feter(); eclats.lancer(p + [0, 0.3, 0], [Peuple.clans[q], Formes.beurre], nombre: 14 + 5 * e[2].i, force: 1.8, lueur: 2, forme: Peuple.paillette); m.sons.jouer(q == mien ? .bravo : .bois, ici: ici(p), volume: q == mien ? 0.9 : 0.5); if q == mien { m.dire("\(nom(e[1])) : +\(e[2].i)") }
        case "tremble": if let k = rangP(e[1].id) { petits[k].trembler(); m.sons.jouer(.bois, ici: ici(petits[k].lieu), volume: 0.7) }
        case "renverse", "patte":
            guard let k = rangP(e[1].id) else { return }; let p = petits[k].lieu; petits[k].trembler(); eclats.lancer(p + [0, 0.1, 0], [Peuple.lune, Peuple.clans[P[k][1].i]], nombre: 16, force: 1.6, lueur: 2, forme: Peuple.paillette); m.sons.jouer(e[0].s == "patte" ? .griffe : .filet, ici: ici(p)); if e[2].id == moi, e[0].s == "renverse" { m.sons.prevenir(.success); m.dire("Renversé ! Sa lumière est par terre") } else if P[k][1].i == mien { m.dire("\(nom(e[1])) est renversé", bien: false) }
        case "chatouille": if e[1].id == moi { m.sons.prevenir(.error); m.sons.cogner() } else if let i = G.firstIndex(where: { $0[0].id == e[1].id }) { chouettes[i]?.tinter() }
        case "calme": if e[1].id == moi { m.sons.jouer(.cale) }
        case "coussin": chat?.cogner(); if let p = chat?.lieu { m.sons.jouer(.bois, ici: ici(p)) }
        case "dodo": m.sons.jouer(.cale); if e[1].id == moi { m.dire("Le chat dort") }
        case "miaou": if let k = rangP(e[1].id) { m.sons.jouer(.gratte, ici: chat.map { ici($0.lieu) }); if P[k][1].i == mien { m.dire("Le chat court après \(nom(e[1])) !", bien: false) } }
        case "lune": m.sons.jouer(.gong); m.dire("La Lune est tombée !")
        case "cran": lune?.tourner(); m.sons.jouer(.bois)
        case "ouverte": if let p = lune?.racine.position { eclats.lancer(p + [0, 0.3, 0], [Formes.beurre, Formes.os, Peuple.lune], nombre: 44, force: 2.6, lueur: 3, forme: Peuple.paillette) }; m.sons.jouer(.bravo); if G.contains(where: { $0[0].id == e[1].id && $0[1].i == mien }) { m.dire("La Lune s’ouvre ! 4 lumières") } else { m.dire("Les \(Peuple.noms[1 - mien]) ouvrent la Lune", bien: false) }
        case "partie": m.sons.jouer(.spectre, volume: 0.5)
        case "appel": if let k = rangP(e[1].id), P[k][1].i == mien { m.sons.jouer(.miam, ici: ici(petits[k].lieu)); m.sons.toucher(1); m.dire("\(nom(e[1])) t’appelle") }
        case "aube": m.sons.jouer(.gong); m.dire("L’aube ! Tout compte double")
        default: break
        }
    }
}
