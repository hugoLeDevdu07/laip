import RealityKit
import UIKit

@MainActor final class SceneTresor: SceneDeJeu {
    let racine = Entity()
    private let m: Modele, monde: Monde, eclats = Eclats()
    private var coffres: [String: (c: Coffre, vu: Float, mord: Float)] = [:], fantome: Coffre?, anneau: ModelEntity?, bip: Float = 0, dernier: SIMD3<Float>?
    init(_ m: Modele, _ monde: Monde) { self.m = m; self.monde = monde; racine.addChild(eclats.racine) }

    func vivre(_ c: Contexte) {
        let M = c.salon["monde"], T = c.trame; guard !T.nul else { return }; let cache = M["moi"].s == "cache", phase = T["e"].i
        if cache && phase == 0 { placer(c) } else if let f = fantome { f.racine.removeFromParent(); anneau?.removeFromParent(); fantome = nil }
        for x in T["x"].l {
            let cle = "\(x[0].i),\(x[2].i)", p = SIMD3(x[0].f / 100, x[1].f / 100, x[2].f / 100)
            if coffres[cle] == nil { let k = Coffre(); k.racine.position = p; k.racine.orientation = simd_quatf(angle: atan2(c.oeil.x - p.x, c.oeil.z - p.z), axis: [0, 1, 0]); racine.addChild(k.racine); coffres[cle] = (k, c.t, 0); if !cache { m.sons.jouer(.bois, ici: monde.versMonde(p)); m.sons.toucher() } }
            coffres[cle]!.vu = c.t; let k = coffres[cle]!.c; if x[3].i == 1, !cache { k.but = 1 } else if !k.mord { let pres = Regard.angle(c.oeil, c.regard, p + [0, 0.15, 0]) < 30 && simd_distance(SIMD2(p.x, p.z), SIMD2(c.oeil.x, c.oeil.z)) < 1.2; k.but = pres ? T["l"].f / 100 * 0.35 : 0 }
        }
        for (cle, x) in coffres { let age = min(1, (c.t - x.vu) * 3), k = x.c; k.vivre(c.t, c.dt); if x.mord > 0 { if c.t > x.mord { k.racine.removeFromParent(); coffres[cle] = nil } } else if age >= 1 { k.racine.removeFromParent(); coffres[cle] = nil } else { k.racine.scale = .init(repeating: 1 - age) } }
        // Le détecteur : plus on approche, plus il bat vite. Le corps le sent avant que l'oreille compte.
        if !cache, phase == 1, !T["h"].nul, T["x"].l.allSatisfy({ $0[3].i == 0 }) {
            bip -= c.dt; let h = T["h"].f / 100; if bip <= 0, h > 0.02 { bip = 1.1 - 0.95 * h; m.sons.jouer(.bip, volume: 0.35 + 0.5 * h); m.sons.toucher(CGFloat(0.25 + 0.75 * h)) }
        }
        eclats.vivre(c.dt)
    }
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
        case "mordu":
            guard moi else { return }; m.sons.jouer(.griffe); m.sons.prevenir(.error); m.sons.cogner(); m.dire("Il mord ! Attends un peu", bien: false)
            if let k = coffres.min(by: { simd_distance($0.value.c.racine.position, c.oeil) < simd_distance($1.value.c.racine.position, c.oeil) })?.key { coffres[k]!.c.mord = true; coffres[k]!.c.but = 1; coffres[k]!.mord = c.t + 2.2 }
        case "trouve":
            if moi { m.sons.jouer(.bravo); m.sons.prevenir(.success); m.dire("Trésor trouvé !"); if let k = coffres.values.filter({ !$0.c.mord }).min(by: { simd_distance($0.c.racine.position, c.oeil) < simd_distance($1.c.racine.position, c.oeil) }) { eclats.lancer(k.c.racine.position + [0, 0.2, 0], [Formes.beurre, Formes.os, Formes.corail], nombre: 50, force: 3) } }
            else { m.dire("\(m.joueur(e[1].id)["nom"].s) a trouvé", bien: false) }
        default: break
        }
    }
}
