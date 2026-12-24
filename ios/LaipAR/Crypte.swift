import RealityKit
import UIKit
import simd

/// Le fantôme : un drap qui ondule, deux yeux de braise. Il flotte à hauteur de table et traverse tout.
@MainActor final class Fantome {
    let racine = Entity(); private let corps = Entity(), yeux = Entity(); private var volants: [ModelEntity] = [], choc: Float = 0, la: Float = 0
    static let teinte = UIColor(red: 0.62, green: 0.95, blue: 0.9, alpha: 1)
    init() {
        racine.addChild(corps); let drap = Formes.voile(Fantome.teinte, 0.42), coeur = Formes.voile(Formes.os, 0.3)
        corps.addChild(Formes.objet(Formes.tour([[0.17, -0.12], [0.19, 0], [0.18, 0.12], [0.13, 0.22], [0.06, 0.28], [0.001, 0.295]], cotes: 26), drap)); corps.addChild(Formes.objet(.generateSphere(radius: 0.1), coeur, [0, 0.06, 0]))
        // La traîne : quatre anneaux de plus en plus fins, qui suivent avec du retard.
        for k in 0..<4 { let r = 0.17 - Float(k) * 0.035, e = Formes.objet(Formes.tour([[r * 0.72, -0.1], [r, 0]], cotes: 22), Formes.voile(Fantome.teinte, 0.36 - Float(k) * 0.07), [0, -0.12 - Float(k) * 0.095, 0]); corps.addChild(e); volants.append(e) }
        let braise = Formes.matiere(Formes.beurre, lueur: 4), nuit = Formes.voile(Formes.nuit, 0.85)
        for x: Float in [-0.06, 0.06] { let o = Formes.objet(.generateSphere(radius: 0.034), nuit, [x, 0.1, 0.155]); o.scale = [1, 1.35, 0.5]; yeux.addChild(o); yeux.addChild(Formes.objet(.generateSphere(radius: 0.014), braise, [x, 0.1, 0.176])) }
        let b = Formes.objet(.generateSphere(radius: 0.03), nuit, [0, 0.005, 0.172]); b.scale = [1, 1.6, 0.5]; yeux.addChild(b); corps.addChild(yeux); racine.isEnabled = false
    }
    func sursauter() { choc = 1 }
    func vivre(_ t: Float, _ dt: Float, present: Bool, ou p: SIMD3<Float>, regarde: SIMD3<Float>) {
        la += ((present ? 1 : 0) - la) * min(1, dt * 5); choc = max(0, choc - dt * 4); racine.isEnabled = la > 0.03; guard racine.isEnabled else { return }
        racine.position = p + [0.03 * sin(t * 1.3), 0.75 + 0.07 * sin(t * 1.9) + (1 - la) * 0.9, 0]; racine.orientation = simd_slerp(racine.orientation, simd_quatf(angle: atan2(regarde.x - p.x, regarde.z - p.z), axis: [0, 1, 0]), min(1, dt * 3))
        corps.scale = [la * (1 + 0.35 * choc), la * (1 - 0.3 * choc) * (1 + 0.03 * sin(t * 3.1)), la * (1 + 0.35 * choc)]; corps.orientation = simd_quatf(angle: 0.35 * sin(t * 34) * choc, axis: [0, 0, 1])
        for (k, e) in volants.enumerated() { let r = Float(k + 1); e.position.x = 0.018 * r * sin(t * 2.4 - r * 0.7); e.position.z = 0.014 * r * cos(t * 2 - r * 0.8) }
    }
}

/// Un parchemin roulé qui tourne au-dessus du sol, sous un fil de lumière.
@MainActor final class Parchemin {
    let racine = Entity(); private let rouleau = Entity()
    init() {
        let papier = Formes.matiere(UIColor(red: 0.93, green: 0.8, blue: 0.55, alpha: 1), rugueux: 0.9, lueur: 0.35), ruban = Formes.matiere(Formes.corail, rugueux: 0.4, lueur: 0.5); racine.addChild(rouleau); rouleau.position.y = 0.55
        let r = Entity(); r.orientation = simd_quatf(angle: .pi / 2 - 0.35, axis: [0, 0, 1]); rouleau.addChild(r)
        r.addChild(Formes.objet(Formes.tour([[0.001, -0.13], [0.026, -0.13], [0.026, 0.13], [0.001, 0.13]], cotes: 18), papier)); r.addChild(Formes.objet(Formes.tour([[0.001, -0.02], [0.03, -0.02], [0.03, 0.02], [0.001, 0.02]], cotes: 18), ruban))
        for y: Float in [-0.13, 0.13] { r.addChild(Formes.objet(.generateSphere(radius: 0.02), ruban, [0, y, 0])) }
        racine.addChild(Formes.objet(Formes.tour([[0.05, 0], [0.012, 1.5]], cotes: 16), Formes.voile(Formes.beurre, 0.22))); racine.addChild(Formes.objet(Formes.tour([[0.2, 0.004], [0.16, 0.006]], cotes: 30), Formes.voile(Formes.beurre, 0.7)))
    }
    func vivre(_ t: Float) { rouleau.position.y = 0.55 + 0.05 * sin(t * 2); rouleau.orientation = simd_quatf(angle: t * 1.3, axis: [0, 1, 0]) }
}

/// Ce que dit un parchemin lu : une file de pas dorés qui part dans la bonne direction, à peu près.
@MainActor final class Piste {
    let racine = Entity(); private var pas: [ModelEntity] = []
    init(_ p: SIMD3<Float>, _ angle: Float) {
        racine.position = p; racine.orientation = simd_quatf(angle: angle, axis: [0, 1, 0]); let or = Formes.matiere(Formes.beurre, rugueux: 0.4, lueur: 2.5), g = MeshResource.generateBox(size: [0.07, 0.006, 0.15], cornerRadius: 0.003)
        for k in 0..<9 { let e = Formes.objet(g, or, [k % 2 == 0 ? -0.07 : 0.07, 0.006, 0.25 + Float(k) * 0.32]); pas.append(e); racine.addChild(e) }
    }
    /// `age` en secondes. La lumière court le long de la piste, puis les pas restent, plus petits.
    func vivre(_ t: Float, age: Float) { for (k, e) in pas.enumerated() { let ne = min(1, max(0, age * 5 - Float(k) * 0.8)), onde = pow(max(0, sin(t * 3 - Float(k) * 0.55)), 6); e.scale = .init(repeating: max(0.001, ne * (0.6 + 0.6 * onde))) } }
}

/// Un cierge : cire, mèche, flamme qui tremble. Le halo de l'écran fait la lumière autour.
@MainActor final class Cierge {
    let racine = Entity(); private let flamme: ModelEntity, graine: Float
    init(_ h: Float, _ graine: Float) {
        self.graine = graine; flamme = Formes.objet(.generateSphere(radius: 0.017), Formes.matiere(UIColor(red: 1, green: 0.72, blue: 0.32, alpha: 1), lueur: 6), [0, h + 0.03, 0]); racine.addChild(flamme)
        racine.addChild(Formes.objet(Formes.tour([[0.05, 0], [0.034, 0.012], [0.028, 0.03], [0.026, h], [0.001, h]], cotes: 16), Formes.matiere(Formes.os, rugueux: 0.6, lueur: 0.12))); racine.addChild(Formes.objet(Formes.tour([[0.24, 0.003], [0.001, 0.004]], cotes: 24), Formes.voile(UIColor(red: 1, green: 0.6, blue: 0.2, alpha: 1), 0.16)))
    }
    func vivre(_ t: Float) { let v = sin(t * 11 + graine) * 0.5 + sin(t * 17.3 + graine * 2) * 0.5; flamme.scale = [1 - 0.1 * v, 1.9 + 0.35 * v, 1 - 0.1 * v]; flamme.position.x = 0.003 * v }
}

/// La gloire du vrai trésor : une colonne d'or qui tourne et des pièces qui jaillissent du coffre.
@MainActor final class Gloire {
    let racine = Entity(); private let rayons = Entity(); private var pieces: [(e: ModelEntity, t: Float, v: SIMD3<Float>)] = [], age: Float = 0
    init() {
        racine.addChild(rayons); for (r, a) in [(Float(0.16), Float(0.2)), (0.3, 0.1)] { rayons.addChild(Formes.objet(Formes.tour([[r * 0.55, 0], [r, 1.2], [r * 1.5, 2.6]], cotes: 26), Formes.voile(Formes.beurre, a))) }
        for k in 0..<8 { let a = Float(k) * .pi / 4, e = Formes.objet(.generateBox(size: [0.018, 0.005, 0.5]), Formes.voile(Formes.beurre, 0.75), [sin(a) * 0.5, 0.008, cos(a) * 0.5]); e.orientation = simd_quatf(angle: a, axis: [0, 1, 0]); rayons.addChild(e) }
        let or = Formes.matiere(Formes.beurre, rugueux: 0.22, metal: 0.85, lueur: 0.8), g = Formes.tour([[0.001, 0], [0.022, 0], [0.022, 0.006], [0.001, 0.006]], cotes: 14)
        for k in 0..<34 { let e = Formes.objet(g, or); e.isEnabled = false; racine.addChild(e); pieces.append((e, -Float(k) * 0.05, .zero)) }
    }
    func vivre(_ t: Float, _ dt: Float) {
        age += dt; let u = min(1, age * 2.5); rayons.scale = [u, u, u]; rayons.orientation = simd_quatf(angle: t * 0.7, axis: [0, 1, 0])
        for i in pieces.indices {
            pieces[i].t += dt; if pieces[i].t > 1.25 || pieces[i].t >= 0 && pieces[i].v == .zero { let a = Float.random(in: 0...(2 * .pi)), h = Float.random(in: 0.25...0.8); pieces[i].t = 0; pieces[i].v = [cos(a) * h, Float.random(in: 2.2...3.2), sin(a) * h] }
            let q = pieces[i].t, p = pieces[i].v * q + [0, 0.18 - 4.9 * q * q, 0], e = pieces[i].e; e.isEnabled = q >= 0 && p.y > 0; e.position = p; e.orientation = simd_quatf(angle: q * 11 + Float(i), axis: simd_normalize([1, 0.3, Float(i % 3) - 1]))
        }
    }
}

/// La roue d'une serrure : on tourne le téléphone comme une clé, on s'arrête sur le cran. Trois crans ouvrent le coffre.
struct Roue: Equatable {
    var angle: Float = 0, but: Float = 0.75, tenue: Float = 0
    static let jeu: Float = 0.17, temps: Float = 0.35
    var dessus: Bool { abs(angle - but) < Roue.jeu }
    /// `vitesse` : rotation du téléphone autour de l'écran, en radians par seconde. Répond vrai quand un cran saute.
    mutating func tourner(_ vitesse: Float, _ dt: Float) -> Bool {
        angle = max(-1.5, min(1.5, angle + vitesse * dt)); tenue = dessus ? tenue + dt : 0; guard tenue >= Roue.temps else { return false }
        // Le cran suivant est toujours de l'autre côté : le poignet revient, il ne se tord pas.
        tenue = 0; but = (but > 0 ? -1 : 1) * Float.random(in: 0.35...0.85); return true
    }
}
