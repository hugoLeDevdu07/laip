import RealityKit
import UIKit

/// Le Titan de lave : des blocs de basalte autour d'un cœur en fusion. Il sort du sol pour la dernière vague, et lance le rocher qui fait sauter une pierre.
@MainActor final class Titan {
    let racine = Entity()
    private let buste = Entity(), tete = Entity(), machoire = Entity(), coeur: ModelEntity, lampe = PointLight()
    private var bras: [(epaule: Entity, coude: Entity, cote: Float)] = [], geste: Float = 9
    private(set) var age: Float = 0
    /// 0 : sous le sol. 1 : dressé.
    private(set) var leve: Float = 0; var debout = false

    init() {
        let roche = Formes.matiere(UIColor(red: 0.13, green: 0.1, blue: 0.1, alpha: 1), rugueux: 0.95), feu = Formes.matiere(UIColor(red: 1, green: 0.33, blue: 0.06, alpha: 1), rugueux: 0.6, lueur: 2.6), oeil = Formes.matiere(Formes.beurre, lueur: 3)
        func bloc(_ r: Float, _ g: Int) -> ModelEntity { let e = Formes.objet(Formes.herisson(r, pic: 0.16, graine: g), roche); e.orientation = simd_quatf(angle: Float(g) * 1.7, axis: simd_normalize([1, Float(g % 3), 0.4])); return e }
        coeur = Formes.objet(.generateSphere(radius: 0.34), feu); racine.addChild(buste); buste.addChild(coeur)
        // L'armure laisse des fentes : on voit le feu entre les blocs. Répartis en spirale, ils ne se superposent pas.
        for k in 0..<17 { let y = 1 - 2 * (Float(k) + 0.5) / 17, a = Float(k) * 2.4, d = sqrt(1 - y * y), e = bloc(0.125 + 0.02 * Float(k % 3), 20 + k); e.position = SIMD3(cos(a) * d, y * 1.05, sin(a) * d) * 0.335; buste.addChild(e) }
        // Le socle : la lave dont il sort.
        for k in 0..<7 { let a = Float(k) * 0.9, e = bloc(0.16, 50 + k); e.position = [cos(a) * 0.36, -0.52, sin(a) * 0.36]; buste.addChild(e) }; let tronc = Formes.objet(Formes.tour([[0.36, -0.9], [0.27, -0.5], [0.24, -0.2]], cotes: 16), feu); buste.addChild(tronc)
        tete.position = [0, 0.56, 0.12]; buste.addChild(tete); tete.addChild(Formes.objet(.generateSphere(radius: 0.15), feu)); let crane = bloc(0.17, 71); crane.position = [0, 0.075, -0.03]; crane.scale = [1.1, 0.75, 1]; tete.addChild(crane)
        for c: Float in [-1, 1] {
            tete.addChild(Formes.objet(.generateSphere(radius: 0.034), oeil, [c * 0.07, 0.035, 0.145])); let s = bloc(0.06, c > 0 ? 73 : 74); s.position = [c * 0.075, 0.095, 0.135]; s.scale = [1.3, 0.5, 0.8]; s.orientation = simd_quatf(angle: c * 0.45, axis: [0, 0, 1]); tete.addChild(s)
            let corne = Formes.objet(Formes.cone(0.05, 0.24), roche, [c * 0.13, 0.13, -0.02]); corne.orientation = simd_quatf(angle: -c * 0.75, axis: [0, 0, 1]); tete.addChild(corne)
            // Un bras : l'épaule, l'avant-bras, le poing.
            let epaule = Entity(), coude = Entity(); epaule.position = [c * 0.42, 0.24, 0.02]; buste.addChild(epaule); let h = bloc(0.15, c > 0 ? 80 : 81); epaule.addChild(h); let b = bloc(0.1, c > 0 ? 82 : 83); b.position = [c * 0.1, -0.2, 0.02]; epaule.addChild(b)
            coude.position = [c * 0.15, -0.34, 0.03]; epaule.addChild(coude); coude.addChild(Formes.objet(.generateSphere(radius: 0.075), feu)); let av = bloc(0.115, c > 0 ? 84 : 85); av.position = [0, -0.13, 0.08]; coude.addChild(av); let poing = bloc(0.165, c > 0 ? 86 : 87); poing.position = [0, -0.27, 0.2]; coude.addChild(poing); bras.append((epaule, coude, c))
        }
        tete.addChild(machoire); machoire.position = [0, -0.05, 0.05]; let m = bloc(0.11, 90); m.scale = [1.15, 0.45, 0.9]; m.position = [0, -0.05, 0.06]; machoire.addChild(m)
        for k in 0..<4 { let d = Formes.objet(Formes.cone(0.016, 0.05), oeil, [(Float(k) - 1.5) * 0.045, -0.025, 0.14]); machoire.addChild(d) }
        lampe.light.color = UIColor(red: 1, green: 0.45, blue: 0.15, alpha: 1); lampe.light.intensity = 0; lampe.light.attenuationRadius = 3; lampe.position = [0, 0.5, 0.7]; racine.addChild(lampe); racine.isEnabled = false
    }
    func lancer() { geste = 0 }
    /// D'où part le rocher : au-dessus de sa tête.
    var main: SIMD3<Float> { racine.position + [0, 1.75, 0] }
    func vivre(_ t: Float, _ dt: Float, regarde: SIMD3<Float>) {
        leve += ((debout ? 1 : 0) - leve) * min(1, dt * (debout ? 1.5 : 2.2)); racine.isEnabled = leve > 0.01; guard racine.isEnabled else { age = 0; return }; age += dt; geste += dt
        let d = regarde - racine.position; racine.orientation = simd_slerp(racine.orientation, simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]), min(1, dt * 2))
        // Il rugit en sortant : la tête en arrière, la mâchoire ouverte.
        let cri = max(0, 1 - abs(age - 1.9) / 1.1), souffle = sin(t * 1.9), secoue = (1 - leve) * 0.03 * sin(t * 47)
        buste.position = [secoue, -1.7 + 2.55 * leve + 0.025 * souffle, 0]; buste.orientation = simd_quatf(angle: 0.05 * sin(t * 0.8), axis: [0, 0, 1])
        tete.orientation = simd_quatf(angle: -0.45 * cri + 0.06 * souffle, axis: [1, 0, 0]); machoire.orientation = simd_quatf(angle: 0.55 * cri + 0.08 + 0.05 * souffle, axis: [1, 0, 0]); coeur.scale = .init(repeating: 1 + 0.05 * sin(t * 5)); lampe.light.intensity = 9000 * leve * (1 + 0.15 * sin(t * 9))
        // Le lancer : les bras montent d'un coup, puis s'abattent.
        let haut: Float = geste < 0.16 ? geste / 0.16 : geste < 0.5 ? 1 - (geste - 0.16) / 0.34 * 1.3 : max(-0.3, 0) - 0.3 * max(0, 1 - (geste - 0.5) / 0.8)
        for b in bras { let leveBras = max(cri * 0.7, haut); b.epaule.orientation = simd_quatf(angle: b.cote * (0.12 + 0.05 * souffle + 0.35 * cri), axis: [0, 0, 1]) * simd_quatf(angle: -2.6 * leveBras, axis: [1, 0, 0]); b.coude.orientation = simd_quatf(angle: -0.45 - 0.1 * souffle, axis: [1, 0, 0]) }
    }
}

/// Un rocher en feu et sa traînée. Il tombe en un tiers de seconde sur la pierre condamnée.
@MainActor final class Meteore {
    static let duree: Float = 0.38
    let racine = Entity(); private let boule: ModelEntity; private var trainee: [ModelEntity] = [], de = SIMD3<Float>.zero, vers = SIMD3<Float>.zero, t: Float = 9
    init() {
        boule = Formes.objet(Formes.herisson(0.12, pic: 0.25, graine: 5), Formes.matiere(UIColor(red: 0.3, green: 0.1, blue: 0.05, alpha: 1), rugueux: 0.9, lueur: 0.8)); racine.addChild(boule); boule.addChild(Formes.objet(.generateSphere(radius: 0.116), Formes.matiere(Formes.corail, lueur: 3)))
        for k in 0..<9 { let u = Float(k) / 9, e = Formes.objet(.generateSphere(radius: 0.115 * (1 - u)), Formes.voile(k < 3 ? Formes.beurre : Formes.corail, 0.75 * (1 - u) + 0.1)); racine.addChild(e); trainee.append(e) }; racine.isEnabled = false
    }
    func tomber(_ a: SIMD3<Float>, _ b: SIMD3<Float>) { de = a; vers = b; t = 0; racine.isEnabled = true }
    private func lieu(_ u: Float) -> SIMD3<Float> { let k = max(0, u); return de + (vers - de) * k + [0, 0.5 * sin(k * .pi), 0] }
    func vivre(_ dt: Float) { guard racine.isEnabled else { return }; t += dt; let u = t / Meteore.duree; if u >= 1 { racine.isEnabled = false; return }; boule.position = lieu(u); boule.orientation *= simd_quatf(angle: dt * 14, axis: [0.7, 0.3, 0.6]); for (k, e) in trainee.enumerated() { e.position = lieu(u - Float(k + 1) * 0.045) } }
}
