import RealityKit
import UIKit

@MainActor final class SceneLave: SceneDeJeu {
    let racine = Entity()
    private let m: Modele, monde: Monde, eclats = Eclats(), sol = ModelEntity()
    private var cases: [UInt8] = [], refaire: Float = 0, vague = -1, etape = -1, pierres: [(e: Entity, texte: Entity?, v: Int, moi: Bool, saute: Bool)] = [], niveau: Float = -0.15, voile: Float = 0, matiere = UnlitMaterial()
    init(_ m: Modele, _ monde: Monde) {
        self.m = m; self.monde = monde; racine.addChild(sol); racine.addChild(eclats.racine)
        if let i = SceneLave.dessin(), let t = try? TextureResource.generate(from: i, options: .init(semantic: .color)) { matiere.color = .init(tint: .white, texture: .init(t)) } else { matiere.color = .init(tint: Formes.corail) }
    }
    /// De la lave qui se répète sans couture : des ondes dont les fréquences sont entières.
    private static func dessin() -> CGImage? {
        let n = 256; var p = [UInt8](repeating: 255, count: n * n * 4); let k = Float.pi * 2 / Float(n)
        for y in 0..<n { for x in 0..<n {
            let a = Float(x) * k, b = Float(y) * k, u = a + 0.7 * sin(b * 2 + sin(a)) , v = b + 0.7 * sin(a * 3 + cos(b * 2)), f = abs(sin(u * 2 + v)) * 0.55 + abs(sin(v * 3 - u * 2 + 1.3)) * 0.45, c = max(0, min(1, 1.25 - f * 1.5)), i = (y * n + x) * 4
            p[i] = UInt8(70 + 185 * min(1, c * 1.8)); p[i + 1] = UInt8(18 + 205 * c * c); p[i + 2] = UInt8(14 + 60 * c * c * c)
        } }
        return CGDataProvider(data: Data(p) as CFData).flatMap { CGImage(width: n, height: n, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: n * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.noneSkipLast.rawValue), provider: $0, decode: nil, shouldInterpolate: true, intent: .defaultIntent) }
    }
    /// Le sol commun à tous. Avec le lidar, la lave passe aussi sous les meubles : le vrai canapé la cache.
    private func couler(_ plan: PlanVu) {
        var p: [SIMD3<Float>] = [], t: [UInt32] = [], uv: [SIMD2<Float>] = []
        for i in plan.cases.indices { let k = plan.nature(i).0; guard k == .sol || k == .meuble && monde.lidar else { continue }; let c = plan.centre(i), d = plan.pas / 2, n = UInt32(p.count)
            for (a, b): (Float, Float) in [(-1, -1), (-1, 1), (1, 1), (1, -1)] { let q = SIMD3(c.x + a * d, 0, c.y + b * d); p.append(q); uv.append(SIMD2(q.x, q.z) / 1.6) }; t += [n, n + 1, n + 2, n, n + 2, n + 3] }
        if !t.isEmpty, let g = Formes.maille(p, t, uv: uv) { sol.model = ModelComponent(mesh: g, materials: [matiere]) }
    }
    func vivre(_ c: Contexte) {
        let M = c.salon["monde"], T = c.trame; guard !T.nul else { return }
        if c.plan.cases != cases, c.t > refaire { cases = c.plan.cases; refaire = c.t + 4; couler(c.plan) }
        etape = T["e"].i; if T["g"].i != vague, etape != 2 { vague = T["g"].i; semer(M, T, c) }
        // Pendant la marche la lave reste transparente, pour voir où l'on met les pieds. Elle ne devient épaisse que lorsque tout le monde s'est arrêté.
        let voulu: (Float, Float) = etape == 2 ? (0.075, 0.82) : etape == 1 ? (0.045, 0.5) : (0.03, 0.26); niveau += (voulu.0 - niveau) * min(1, c.dt * 3); voile += (voulu.1 - voile) * min(1, c.dt * 3)
        sol.position.y = niveau + 0.006 * sin(c.t * 1.7); matiere.blending = .transparent(opacity: .init(floatLiteral: voile)); if #available(iOS 18.0, *) { matiere.textureCoordinateTransform = .init(offset: [sin(c.t * 0.13) * 0.4, c.t * 0.035]) }; if sol.model != nil { sol.model!.materials = [matiere] }
        for i in pierres.indices {
            let p = pierres[i]; let but: Float = p.saute ? -0.4 : 0.03; p.e.position.y += (but + 0.008 * sin(c.t * 1.4 + Float(i)) - p.e.position.y) * min(1, c.dt * (p.saute ? 5 : 3))
            if let x = p.texte { let d = SIMD2(c.oeil.x - p.e.position.x, c.oeil.z - p.e.position.z); x.isEnabled = simd_length(d) > 0.4 && !p.saute; x.orientation = simd_quatf(angle: atan2(d.x, d.y), axis: [0, 1, 0]); x.position.y = 0.34 + 0.02 * sin(c.t * 2.2 + Float(i)) }
        }
        eclats.vivre(c.dt)
    }
    private func semer(_ M: J, _ T: J, _ c: Contexte) {
        for p in pierres { p.e.removeFromParent() }; pierres = []; let r = M["rayon"].f * 0.9
        for (k, w) in T["w"].l.enumerated() { let moi = M["marcheurs"][k].id == c.moi; for q in w[6].l {
            let v = q[2].i, e = Entity(), teinte = moi ? Formes.pierres[v % 3] : UIColor(white: 0.32, alpha: 1); e.position = [q[0].f / 100, -0.3, q[1].f / 100]
            e.addChild(Formes.objet(Formes.tour([[r * 0.8, -0.05], [r, 0.0], [r * 0.97, 0.045], [r * 0.86, 0.06]], cotes: 11), Formes.matiere(UIColor(red: 0.26, green: 0.27, blue: 0.3, alpha: 1), rugueux: 0.95))); e.addChild(Formes.objet(Formes.tour([[r * 0.86, 0.06], [0.001, 0.064]], cotes: 11), Formes.matiere(teinte, rugueux: 0.75, lueur: moi ? 0.25 : 0)))
            // Des fissures, et la valeur gravée : on la lit encore quand on est debout dessus.
            for f in 0..<5 { let a = Float(f) * 1.256 + Float(k + v), u = Float((f * 7 + v * 3) % 5) / 5, l = r * (0.24 + 0.16 * u), x = Formes.objet(.generateBox(size: [0.012, 0.004, l], cornerRadius: 0.002), Formes.matiere(UIColor(red: 0.2, green: 0.2, blue: 0.23, alpha: 1), rugueux: 1), [sin(a) * (r * 0.84 - l / 2), 0.063, cos(a) * (r * 0.84 - l / 2)]); x.orientation = simd_quatf(angle: a + 0.25 * (u - 0.5), axis: [0, 1, 0]); e.addChild(x) }
            if moi { let g = Entity(); g.addChild(Formes.texte(String(M["valeurs"][v].i), 0.3, Formes.nuit)); g.position.y = 0.062; g.orientation = simd_quatf(angle: atan2(c.oeil.x - e.position.x, c.oeil.z - e.position.z), axis: [0, 1, 0]) * simd_quatf(angle: -.pi / 2, axis: [1, 0, 0]); e.addChild(g) }
            var t: Entity?; if moi { let x = Entity(); x.addChild(Formes.texte(String(M["valeurs"][v].i), 0.26, teinte)); e.addChild(x); t = x }
            racine.addChild(e); pierres.append((e, t, v, moi, false))
        } }
    }
    func evenement(_ e: J, _ c: Contexte) {
        switch e[0].s {
        case "visee": m.sons.jouer(.bois); m.sons.toucher()
        case "marche": m.sons.jouer(.gong); m.sons.cogner(); m.dire("Marche jusqu’à ta pierre !")
        case "lave":
            m.sons.jouer(.lave); m.sons.cogner(); let M = c.salon["monde"]; var n = 0
            for (k, w) in c.trame["w"].l.enumerated() { let saute = w[7][2].i; for _ in w[6].l { defer { n += 1 }; guard n < pierres.count, !w[7].nul, pierres[n].v == saute else { continue }; pierres[n].saute = true; let p = pierres[n].e.position + [0, 0.15, 0]; eclats.lancer(p, [Formes.corail, Formes.beurre, UIColor(red: 0.3, green: 0.1, blue: 0.08, alpha: 1)], nombre: M["marcheurs"][k].id == c.moi ? 46 : 20, force: 3, lueur: 2.2) } }
        case "res" where e[1].id == c.moi:
            let q = e[2].s; if q == "sec" { m.sons.jouer(.bravo); m.sons.prevenir(.success); m.dire("Au sec ! +\(e[3].i)") } else if q != "absent" { m.sons.prevenir(.error); m.dire(q == "brule" ? "Ta pierre a sauté !" : q == "court" ? "Tu as couru : 0" : "Les pieds dans la lave !", bien: false) }
        case "court" where e[1].id == c.moi: monde.prevenir("Trop vite : cette vague ne compte plus", 2.5)
        default: break
        }
    }
}
