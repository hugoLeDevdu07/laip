import RealityKit
import UIKit

@MainActor final class SceneTresor: SceneDeJeu {
    let racine = Entity()
    private let m: Modele, monde: Monde, eclats = Eclats()
    private var coffres: [String: (c: Coffre, vu: Float, mord: Float)] = [:], fantome: Coffre?, anneau: ModelEntity?, bip: Float = 0, dernier: SIMD3<Float>?
    private let fantome3D = Fantome(), appel: ModelEntity, serrure: String; private var suivi = Suivi(), present = false, plainte: Float = 3, appelT: Float = 9
    private var parchemins: [String: Parchemin] = [:], pistes: [String: Piste] = [:], gloires: [String: Gloire] = [:], cierges: [Cierge] = [], cailloux: [ModelEntity] = [], grains: [(e: ModelEntity, t: Float, d: SIMD3<Float>)] = [], caseVue: [UInt8] = []
    init(_ m: Modele, _ monde: Monde) {
        self.m = m; self.monde = monde; serrure = m.salon["monde"]["serrure"].s; appel = Formes.objet(Formes.tour([[0.3, 0.004], [0.24, 0.006]], cotes: 30), Formes.voile(Fantome.teinte, 0.8)); appel.isEnabled = false
        for e in [eclats.racine, fantome3D.racine, appel] { racine.addChild(e) }
    }

    func vivre(_ c: Contexte) {
        let M = c.salon["monde"], T = c.trame; guard !T.nul else { return }; let cache = M["moi"].s == "cache", phase = T["e"].i
        if cache && phase == 0 { placer(c) } else if let f = fantome { f.racine.removeFromParent(); anneau?.removeFromParent(); fantome = nil }
        for x in T["x"].l {
            let cle = "\(x[0].i),\(x[2].i)", p = SIMD3(x[0].f / 100, x[1].f / 100, x[2].f / 100)
            if coffres[cle] == nil { let k = Coffre(); k.racine.position = p; k.racine.orientation = simd_quatf(angle: atan2(c.oeil.x - p.x, c.oeil.z - p.z), axis: [0, 1, 0]); racine.addChild(k.racine); coffres[cle] = (k, c.t, 0); if !cache { m.sons.jouer(.bois, ici: monde.versMonde(p)); m.sons.toucher() } }
            coffres[cle]!.vu = c.t; let k = coffres[cle]!.c; if x[3].i == 1, !cache { k.but = 1; k.sable = 0; if gloires[cle] == nil { let g = Gloire(); g.racine.position = p; racine.addChild(g.racine); gloires[cle] = g } } else if !k.mord { if serrure == "sable" { k.sable = cache ? 0.25 : 1 - T["l"].f / 100 * (Regard.angle(c.oeil, c.regard, p) < 50 ? 1 : 0) }; let pres = Regard.angle(c.oeil, c.regard, p + [0, 0.15, 0]) < 30 && simd_distance(SIMD2(p.x, p.z), SIMD2(c.oeil.x, c.oeil.z)) < 1.2; k.but = pres ? T["l"].f / 100 * 0.35 : 0 }
        }
        for (cle, x) in coffres { let age = min(1, (c.t - x.vu) * 3), k = x.c; k.vivre(c.t, c.dt); if x.mord > 0 { if c.t > x.mord { k.racine.removeFromParent(); coffres[cle] = nil } } else if age >= 1 { k.racine.removeFromParent(); coffres[cle] = nil } else { k.racine.scale = .init(repeating: 1 - age) } }
        // Le détecteur : plus on approche, plus il bat vite. Le corps le sent avant que l'oreille compte.
        if !cache, phase == 1, !T["h"].nul, !T["b"].b, T["x"].l.allSatisfy({ $0[3].i == 0 }) {
            bip -= c.dt; let h = T["h"].f / 100; if bip <= 0, h > 0.02 { bip = 1.1 - 0.95 * h; m.sons.jouer(.bip, volume: 0.35 + 0.5 * h); m.sons.toucher(CGFloat(0.25 + 0.75 * h)) }
        }
        hanter(c, cache, phase); decorer(c); eclats.vivre(c.dt)
    }
    /// Le fantôme, les parchemins, et la trace de tout ce que le détecteur a déjà dit.
    private func hanter(_ c: Contexte, _ cache: Bool, _ phase: Int) {
        let T = c.trame, g = T["g"]; if g.nul { present = false; suivi.vu = false } else { present = true; suivi.vers([g[0].f / 100, 0, g[1].f / 100], c.dt) }
        fantome3D.vivre(c.t, c.dt, present: present, ou: suivi.p, regarde: c.oeil); appelT += c.dt; appel.isEnabled = appelT < 1.5; appel.scale = .init(repeating: 1 + 0.4 * sin(appelT * 9))
        if present { plainte -= c.dt; if plainte <= 0 { plainte = Float.random(in: 3...6); m.sons.jouer(.spectre, ici: monde.versMonde(suivi.p + [0, 0.75, 0])) } }
        var la = Set<String>(); for q in T["i"].l { let cle = "\(q[0].i),\(q[1].i)"; la.insert(cle); if parchemins[cle] == nil { let p = Parchemin(); p.racine.position = [q[0].f / 100, 0, q[1].f / 100]; racine.addChild(p.racine); parchemins[cle] = p }; parchemins[cle]!.vivre(c.t) }
        for (cle, p) in parchemins where !la.contains(cle) { p.racine.removeFromParent(); parchemins[cle] = nil }
        for d in T["d"].l { let cle = "\(d[0].i),\(d[1].i)"; if pistes[cle] == nil { let p = Piste([d[0].f / 100, 0, d[1].f / 100], d[2].f / 57.3); racine.addChild(p.racine); pistes[cle] = p }; pistes[cle]!.vivre(c.t, age: d[3].f / 10) }
        for g in gloires.values { g.vivre(c.t, c.dt) }
        // Des cailloux de couleur tombent derrière soi : bleu, c'était froid ; rouge, c'était brûlant. On lit sa propre carte au sol.
        guard !cache, phase == 1, !T["h"].nul, !T["b"].b, gloires.isEmpty else { return }; let ici = SIMD3(c.oeil.x, Float(0.018), c.oeil.z)
        if c.plan.en(ici.x, ici.z).0 == .sol, cailloux.allSatisfy({ simd_distance($0.position, ici) > 0.55 }) {
            let e = Formes.objet(Formes.dalle(0.045, 0.02, graine: cailloux.count), Formes.matiere(UIColor(hue: CGFloat(0.56 * (1 - T["h"].f / 100)), saturation: 0.8, brightness: 1, alpha: 1), rugueux: 0.3, lueur: 1.4), ici); racine.addChild(e); cailloux.append(e); if cailloux.count > 40 { cailloux.removeFirst().removeFromParent() }
        }
    }
    /// Le lieu de la manche : le grand jour, la tempête de sable, ou la crypte aux cierges.
    private func decorer(_ c: Contexte) {
        let brouille = c.trame["b"].b; monde.lumiere = .init(halo: serrure == "roue" ? 1.3 : 0.8, chaleur: serrure == "sable" ? 0.35 : 0, bord: brouille ? [0.4, 1, 0.9, 0.28] : serrure == "sable" ? [0.95, 0.72, 0.35, 0.18] : [0, 0, 0, 0], nuit: serrure == "roue" ? 0.75 : 0)
        if serrure == "roue" {
            if c.plan.cases != caseVue { caseVue = c.plan.cases; for x in cierges { x.racine.removeFromParent() }; cierges = []; var pris: [SIMD2<Float>] = []
                // Au pied des murs et sur les meubles bas, jamais au milieu du passage.
                for i in c.plan.cases.indices where pris.count < 12 { let (n, h) = c.plan.nature(i), p = c.plan.centre(i); guard n == .meuble && h < 1.2 || n == .sol && [SIMD2<Float>(0.2, 0), [-0.2, 0], [0, 0.2], [0, -0.2]].contains(where: { c.plan.en(p.x + $0.x, p.y + $0.y).0 == .mur }) else { continue }; if pris.contains(where: { simd_distance($0, p) < 1.1 }) { continue }; pris.append(p); let x = Cierge(0.09 + 0.05 * Float(i % 4), Float(i)); x.racine.position = [p.x, h, p.y]; racine.addChild(x.racine); cierges.append(x) } }
            for x in cierges { x.vivre(c.t) }
        }
        if serrure == "sable" {
            if grains.isEmpty { let g = MeshResource.generateBox(size: [0.05, 0.004, 0.004]), x = Formes.voile(UIColor(red: 0.95, green: 0.82, blue: 0.55, alpha: 1), 0.75); for k in 0..<44 { let e = Formes.objet(g, x); racine.addChild(e); grains.append((e, -Float(k) * 0.05, .zero)) } }
            for i in grains.indices { grains[i].t += c.dt; if grains[i].t > 1.6 || grains[i].d == .zero && grains[i].t > 0 { grains[i].t = 0; grains[i].d = [c.oeil.x + Float.random(in: -3...1.5), Float.random(in: 0.05...1.7), c.oeil.z + Float.random(in: -2.5...2.5)] }; let e = grains[i].e, u = grains[i].t; e.isEnabled = u > 0; e.position = grains[i].d + [u * 2.2, 0.08 * sin(u * 6 + Float(i)), u * 0.35] }
        }
    }
    /// Le cacheur vient d'envoyer son fantôme ici.
    func appeler(_ p: SIMD3<Float>) { appel.position = [p.x, 0, p.z]; appelT = 0 }
    /// Le cacheur voit le coffre au bout de son viseur, et sait tout de suite si l'endroit est permis. Le PC a le dernier mot.
    private func placer(_ c: Contexte) {
        if fantome == nil { let f = Coffre(), a = Formes.objet(Formes.tour([[0.3, 0.004], [0.24, 0.006]], cotes: 36), Formes.voile(Formes.menthe, 0.8)); fantome = f; anneau = a; racine.addChild(f.racine); racine.addChild(a) }
        let faux = c.trame["n"].i == 1; guard let f = fantome, let a = anneau else { return }; f.mord = faux; f.but = faux ? 0.5 : 0; f.vivre(c.t, c.dt)
        guard let p = monde.surface(), simd_distance(p, c.oeil) < 3.5 else { dernier = nil; f.racine.isEnabled = false; a.isEnabled = false; if m.pose.ok || m.pose.texte != "Vise le sol ou un meuble" { m.pose = (false, "Vise le sol ou un meuble") }; return }
        let premier = c.trame["x"].l.first.map { SIMD2($0[0].f / 100, $0[2].f / 100) }, q: (ok: Bool, texte: String) = p.y > 1.3 ? (false, "Trop haut : personne ne doit grimper") : premier.map({ simd_distance($0, SIMD2(p.x, p.z)) < 1 }) ?? false ? (false, "Trop près du vrai coffre") : (true, faux ? "Poser celui qui mord" : "Cacher le trésor ici")
        dernier = q.ok ? p : nil; if q.ok != m.pose.ok || q.texte != m.pose.texte { m.pose = q; a.model?.materials = [Formes.voile(q.ok ? Formes.menthe : Formes.corail, 0.8)] }
        f.racine.isEnabled = true; a.isEnabled = true; f.racine.position = p; a.position = p; f.racine.orientation = simd_quatf(angle: atan2(c.oeil.x - p.x, c.oeil.z - p.z), axis: [0, 1, 0])
    }
    var cachette: [Double]? { dernier.map { [Double($0.x), Double($0.z), Double(max(0, $0.y))] } }

    func evenement(_ e: J, _ c: Contexte) {
        let moi = e[1].id == c.moi
        switch e[0].s {
        case "pose": m.sons.jouer(.bois); m.sons.toucher(1)
        case "chasse": m.sons.jouer(.gong); m.sons.cogner(); m.dire(c.salon["monde"]["moi"].s == "cache" ? "Ils cherchent…" : "Cherche !")
        case "fantome": m.sons.jouer(.spectre); if c.salon["monde"]["moi"].s != "cache" { m.dire("Un fantôme rôde…", bien: false) }
        case "bouh": fantome3D.sursauter(); m.sons.jouer(.filet, ici: monde.versMonde(suivi.p))
        case "fuit": eclats.lancer(suivi.p + [0, 0.75, 0], [Fantome.teinte, Formes.os], nombre: 34, force: 2.4, lueur: 2); m.sons.jouer(.spectre, ici: monde.versMonde(suivi.p)); if moi { m.sons.prevenir(.success); m.dire("Fantôme chassé !") } else if c.salon["monde"]["moi"].s == "cache" { m.dire("Ils ont chassé ton fantôme", bien: false) }
        case "lu": if moi { m.sons.jouer(.cale); m.sons.prevenir(.success); m.dire("Suis les pas dorés !") }
        case "mordu":
            guard moi else { return }; m.sons.jouer(.griffe); m.sons.prevenir(.error); m.sons.cogner(); m.dire("Il te mord !", bien: false)
            if let k = coffres.min(by: { simd_distance($0.value.c.racine.position, c.oeil) < simd_distance($1.value.c.racine.position, c.oeil) })?.key { coffres[k]!.c.mord = true; coffres[k]!.c.but = 1; coffres[k]!.mord = c.t + 2.2 }
        case "trouve":
            if moi { m.sons.jouer(.bravo); m.sons.prevenir(.success); m.dire("Trésor trouvé !"); if let k = coffres.values.filter({ !$0.c.mord }).min(by: { simd_distance($0.c.racine.position, c.oeil) < simd_distance($1.c.racine.position, c.oeil) }) { eclats.lancer(k.c.racine.position + [0, 0.2, 0], [Formes.beurre, Formes.os, Formes.corail], nombre: 50, force: 3) } }
            else { m.dire("\(m.joueur(e[1].id)["nom"].s) a trouvé", bien: false) }
        default: break
        }
    }
}
