import RealityKit
import UIKit
import simd

extension UIColor { convenience init(hexa: String) { let v = Int(hexa.dropFirst(), radix: 16) ?? 0xf6efdc; self.init(red: CGFloat(v >> 16 & 255) / 255, green: CGFloat(v >> 8 & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1) } }

/// Les habitants de La Nuit des Minuscules, fabriqués par le code : les mêmes formes que sur la maquette de la télé (public/nuit-dessin.js).
@MainActor enum Peuple {
    nonisolated static let braise = UIColor(red: 1, green: 0.478, blue: 0.322, alpha: 1), rosee = UIColor(red: 0.373, green: 0.851, blue: 0.651, alpha: 1), lune = UIColor(red: 0.875, green: 0.91, blue: 1, alpha: 1)
    static let clans: [UIColor] = [braise, rosee], noms = ["Braises", "Rosées"]
    static let encre = Formes.matiere(UIColor(red: 0.063, green: 0.075, blue: 0.18, alpha: 1), rugueux: 0.3), blanc = Formes.matiere(Formes.os, rugueux: 0.25), peau = Formes.matiere(UIColor(red: 1, green: 0.89, blue: 0.77, alpha: 1))
    static let lueur = Formes.matiere(lune, rugueux: 0.3, lueur: 2.2), or = Formes.matiere(Formes.beurre, rugueux: 0.25, lueur: 2.2)

    /// Un halo doux : un disque qui s'efface vers le bord. Il fait face au joueur, `faceA` le tourne.
    private static let degrade: TextureResource? = {
        let n = 128; var p = [UInt8](repeating: 0, count: n * n * 4)
        for y in 0..<n { for x in 0..<n { let u = (Float(x) + 0.5) / Float(n) * 2 - 1, v = (Float(y) + 0.5) / Float(n) * 2 - 1, k = max(0, 1 - (u * u + v * v).squareRoot()), a = UInt8(k * k * 255), i = (y * n + x) * 4; p[i] = a; p[i + 1] = a; p[i + 2] = a; p[i + 3] = a } }
        guard let f = CGDataProvider(data: Data(p) as CFData), let c = CGColorSpace(name: CGColorSpace.sRGB), let g = CGImage(width: n, height: n, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: n * 4, space: c, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: f, decode: nil, shouldInterpolate: true, intent: .defaultIntent) else { return nil }
        return try? TextureResource.generate(from: g, options: .init(semantic: .color))
    }()
    static func halo(_ r: Float, _ c: UIColor, _ force: Float) -> ModelEntity {
        var m = UnlitMaterial(color: c); if let t = degrade { m.color = .init(tint: c, texture: .init(t)) }; m.blending = .transparent(opacity: .init(floatLiteral: degrade == nil ? 0 : force)); return Formes.objet(.generatePlane(width: r * 2, height: r * 2), m)
    }
    /// L'orientation d'un objet plat posé en `p`, tourné vers l'œil, hauteur comprise.
    static func faceA(_ oeil: SIMD3<Float>, _ p: SIMD3<Float>) -> simd_quatf {
        let d = oeil - p; return simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]) * simd_quatf(angle: -atan2(d.y, simd_length(SIMD2<Float>(d.x, d.z))), axis: [1, 0, 0])
    }
    static let paillette = etoile(0.032, 0.011)
    /// Une boule étirée : le corps de presque tout le monde ici.
    static func oeuf(_ a: Float, _ b: Float, _ c: Float, _ m: RealityKit.Material, _ p: SIMD3<Float>) -> ModelEntity {
        let e = Formes.objet(.generateSphere(radius: 1), m, p); e.scale = SIMD3<Float>(a, b, c); return e
    }
    static func anneau(_ r: Float, _ l: Float, _ m: RealityKit.Material) -> ModelEntity { Formes.objet(Formes.tour([[r + l, 0.004], [r, 0.004]], cotes: 44), m) }
    /// Une forme plate à facettes, bombée au milieu : l'étoile et le croissant.
    static func etoile(_ r: Float, _ e: Float) -> MeshResource {
        var p: [SIMD3<Float>] = [], t: [UInt32] = []
        func bord(_ i: Int) -> SIMD3<Float> { let a = Float(i) * Float.pi / 5 + Float.pi / 2, d = i % 2 == 0 ? r : r * 0.5; return SIMD3<Float>(cos(a) * d, sin(a) * d, 0) }
        for i in 0..<10 { for z in [e, -e] {
            let n = UInt32(p.count), a = bord(i), b = bord(i + 1); p.append(SIMD3<Float>(0, 0, z)); if z > 0 { p.append(a); p.append(b) } else { p.append(b); p.append(a) }; t.append(contentsOf: [n, n + 1, n + 2])
        } }
        return Formes.maille(p, t) ?? .generateSphere(radius: r)
    }
    static func croissant(_ r: Float, _ e: Float) -> MeshResource {
        var p: [SIMD3<Float>] = [], t: [UInt32] = []; let n = 24
        /// `k` : 0 sur le bord dehors, 1 sur le bord dedans, 0,5 sur l'arête du milieu.
        func point(_ i: Int, _ k: Float, _ z: Float) -> SIMD3<Float> {
            let u = Float(i) / Float(n), a: Float = 0.9 + u * 4.48, creux: Float = sin(u * Float.pi) * 0.72 * k
            return SIMD3<Float>((cos(a) + creux) * r, sin(a) * (1 - creux * 0.25) * r, z)
        }
        for i in 0..<n { for z in [e, -e] { for (k0, k1) in [(Float(0), Float(0.5)), (0.5, 1)] {
            let z0: Float = k0 == 0 ? 0 : z, z1: Float = k1 == 1 ? 0 : z, k = UInt32(p.count); p.append(contentsOf: [point(i, k0, z0), point(i + 1, k0, z0), point(i + 1, k1, z1), point(i, k1, z1)])
            if z > 0 { t.append(contentsOf: [k, k + 1, k + 2, k, k + 2, k + 3]) } else { t.append(contentsOf: [k, k + 2, k + 1, k, k + 3, k + 2]) }
        } } }
        return Formes.maille(p, t) ?? .generateSphere(radius: r)
    }
}

/// Un Minuscule et sa monture : un scarabée pour les Braises, une grenouille pour les Rosées. Il regarde vers +z.
@MainActor final class Monture {
    let racine = Entity()
    private let corps = Entity(), plume = Entity(), sac: [ModelEntity], halo: ModelEntity, nom: ModelEntity, porteNom = Entity(), vertiges = Entity(), clan: Int
    private var pattes: [ModelEntity] = [], choc: Float = 0, renverse: Float = 0, suivi = Suivi()
    var lieu: SIMD3<Float> { suivi.p }
    func trembler() { choc = 1 }

    init(clan: Int, nom texte: String, couleur: UIColor) {
        self.clan = clan; let teinte = Peuple.clans[clan]; halo = Peuple.halo(0.26, Peuple.lune, 0.6); sac = (0..<3).map { k in Formes.objet(.generateSphere(radius: 0.027), Peuple.lueur, [k == 1 ? 0.016 : -0.008, 0.13 + Float(k) * 0.043, -0.075]) }
        nom = Formes.texte(texte, 0.055, teinte); porteNom.addChild(nom); racine.addChild(Formes.ombre(0.095)); racine.addChild(corps); racine.addChild(porteNom); racine.addChild(halo); for s in sac { corps.addChild(s) }
        if clan == 0 { scarabee(teinte) } else { grenouille(teinte) }; cavalier(couleur)
        let hampe = Formes.objet(.generateBox(size: [0.006, 0.13, 0.006]), Peuple.blanc, [0, 0.06, 0]); plume.addChild(hampe); plume.addChild(Peuple.oeuf(0.02, 0.042, 0.007, Peuple.blanc, [0, 0.15, 0])); plume.position = [0.055, 0.12, 0.01]; plume.orientation = simd_quatf(angle: -0.4, axis: [0, 0, 1]); corps.addChild(plume)
        let or = Peuple.etoile(0.026, 0.008); for k in 0..<3 { let a = Float(k) * 2.094; vertiges.addChild(Formes.objet(or, Peuple.or, [cos(a) * 0.09, 0, sin(a) * 0.09])) }; vertiges.position.y = 0.24; vertiges.isEnabled = false; racine.addChild(vertiges)
    }
    private func scarabee(_ c: UIColor) {
        let sombre = Formes.matiere(UIColor(red: 0.3, green: 0.1, blue: 0.157, alpha: 1), rugueux: 0.4), carapace = Formes.matiere(c, rugueux: 0.2, metal: 0.35)
        corps.addChild(Peuple.oeuf(0.075, 0.058, 0.095, carapace, [0, 0.055, -0.005])); corps.addChild(Formes.objet(.generateBox(size: [0.004, 0.05, 0.15], cornerRadius: 0.002), sombre, [0, 0.09, -0.02])); corps.addChild(Peuple.oeuf(0.045, 0.036, 0.04, sombre, [0, 0.05, 0.09]))
        let bas = Formes.objet(Formes.tour([[0.013, 0], [0.009, 0.06]], cotes: 10), sombre, [0, 0.06, 0.115]); bas.orientation = simd_quatf(angle: 0.8, axis: [1, 0, 0]); corps.addChild(bas); let haut = Formes.objet(Formes.cone(0.011, 0.055), sombre, [0, 0.1, 0.155]); haut.orientation = simd_quatf(angle: -0.35, axis: [1, 0, 0]); corps.addChild(haut)
        for x: Float in [-1, 1] { corps.addChild(Formes.objet(.generateSphere(radius: 0.012), Peuple.blanc, [x * 0.028, 0.066, 0.115])); corps.addChild(Formes.objet(.generateSphere(radius: 0.007), Peuple.encre, [x * 0.029, 0.068, 0.124]))
            for k in 0..<3 { let z = Float(k - 1) * 0.055, p = Formes.objet(.generateBox(size: [0.05, 0.01, 0.01], cornerRadius: 0.004), sombre, [x * 0.085, 0.024, z]); p.orientation = simd_quatf(angle: -x * 0.75, axis: [0, 0, 1]); corps.addChild(p); pattes.append(p) } }
    }
    private func grenouille(_ c: UIColor) {
        let vert = Formes.matiere(c, rugueux: 0.35), fonce = Formes.matiere(UIColor(red: 0.18, green: 0.6, blue: 0.45, alpha: 1), rugueux: 0.4), ventre = Formes.matiere(UIColor(red: 0.79, green: 0.96, blue: 0.85, alpha: 1), rugueux: 0.5)
        corps.addChild(Peuple.oeuf(0.068, 0.055, 0.085, vert, [0, 0.055, -0.01])); corps.addChild(Peuple.oeuf(0.056, 0.04, 0.05, ventre, [0, 0.043, 0.05])); corps.addChild(Peuple.oeuf(0.06, 0.036, 0.05, vert, [0, 0.082, 0.065]))
        for x: Float in [-1, 1] {
            corps.addChild(Formes.objet(.generateSphere(radius: 0.024), vert, [x * 0.034, 0.116, 0.07])); corps.addChild(Formes.objet(.generateSphere(radius: 0.017), Peuple.blanc, [x * 0.036, 0.12, 0.082])); corps.addChild(Formes.objet(.generateSphere(radius: 0.009), Peuple.encre, [x * 0.037, 0.122, 0.093]))
            let cuisse = Peuple.oeuf(0.026, 0.03, 0.05, fonce, [x * 0.07, 0.034, -0.045]), pied = Peuple.oeuf(0.02, 0.01, 0.034, fonce, [x * 0.058, 0.01, 0.075]); corps.addChild(cuisse); corps.addChild(pied); pattes.append(cuisse); pattes.append(pied)
        }
    }
    private func cavalier(_ couleur: UIColor) {
        let habit = Formes.matiere(couleur, rugueux: 0.8), c = Entity(); c.position = [0, 0.1, -0.015]; corps.addChild(c)
        c.addChild(Formes.objet(Formes.tour([[0.036, 0], [0.03, 0.03], [0.016, 0.055]], cotes: 16), habit)); c.addChild(Formes.objet(.generateSphere(radius: 0.027), Peuple.peau, [0, 0.07, 0.006])); let capuche = Formes.objet(Formes.tour([[0.034, 0], [0.031, 0.022], [0.016, 0.055], [0.0005, 0.085]], cotes: 16), habit, [0, 0.072, -0.004]); capuche.orientation = simd_quatf(angle: -0.32, axis: [1, 0, 0]); c.addChild(capuche)
        for x: Float in [-0.009, 0.009] { c.addChild(Formes.objet(.generateSphere(radius: 0.0042), Peuple.encre, [x, 0.071, 0.032])) }
    }
    /// `sur` : la hauteur du sol là où il est. `cible` : il est au bout du viseur d'un géant rival.
    func vivre(_ t: Float, _ dt: Float, vers p: SIMD3<Float>, charge: Int, dos: Bool, plume a: Bool, oeil: SIMD3<Float>) {
        suivi.vers(p, dt); let v = min(1, suivi.vitesse * 2.2); racine.position = suivi.p; for (k, s) in sac.enumerated() { s.isEnabled = k < charge }; halo.isEnabled = charge > 0; plume.isEnabled = a && !dos
        choc = max(0, choc - dt * 4); renverse += ((dos ? 1 : 0) - renverse) * min(1, dt * 9); vertiges.isEnabled = dos; vertiges.orientation = simd_quatf(angle: t * 4, axis: [0, 1, 0])
        let saut: Float = clan == 1 ? abs(sin(t * 9)) * 0.055 * v : abs(sin(t * 20)) * 0.006 * v, respire: Float = 0.003 * sin(t * 3); corps.position = [choc * 0.012 * sin(t * 60), saut + respire + renverse * 0.1, 0]
        let cap = simd_quatf(angle: suivi.cap, axis: [0, 1, 0]), tour = simd_quatf(angle: renverse * Float.pi + (dos ? 0.2 * sin(t * 12) : 0), axis: [0, 0, 1]); corps.orientation = simd_slerp(corps.orientation, cap * tour, min(1, dt * 10)); let g: Float = 1 + choc * 0.15; corps.scale = [g, 2 - g, g]
        for (k, q) in pattes.enumerated() { let b = sin(t * (dos ? 16 : 20) + Float(k) * 2.1) * (dos ? 1 : v); q.position.y = clan == 0 ? 0.024 + max(0, b) * 0.014 : (k % 2 == 0 ? 0.034 : 0.01) + max(0, b) * 0.01 }
        let d = oeil - suivi.p; porteNom.position.y = dos ? 0.36 : 0.35; halo.position = [0, 0.15, 0]; halo.orientation = Peuple.faceA(oeil, suivi.p + [0, 0.15, 0]); halo.scale = SIMD3<Float>(repeating: 0.75 + 0.2 * Float(charge)); porteNom.orientation = simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]); let loin = simd_length(d); porteNom.scale = SIMD3<Float>(repeating: max(0.8, min(2, loin * 0.6)))
    }
}

/// Un village : cinq maisons dont les fenêtres s'allument une à une à mesure que la lumière rentre.
@MainActor final class Village {
    let racine = Entity(); private var fenetres: [(e: ModelEntity, halo: ModelEntity)] = [], fumees: [(e: ModelEntity, k: Int)] = [], maisons: [Entity] = [], cercle: ModelEntity, compte = Entity(), clan: Int, affiche = -1, allumees = -1, joie: Float = 0
    private static let eteinte = Formes.matiere(UIColor(red: 0.165, green: 0.14, blue: 0.25, alpha: 1), rugueux: 0.4), allumee = Formes.matiere(UIColor(red: 1, green: 0.82, blue: 0.42, alpha: 1), rugueux: 0.4, lueur: 2.6)
    func feter() { joie = 1 }
    init(clan: Int) {
        self.clan = clan; let c = Peuple.clans[clan]; cercle = Peuple.anneau(0.4, 0.022, Formes.matiere(c, lueur: 1.6)); racine.addChild(cercle); racine.addChild(Peuple.anneau(0.73, 0.012, Formes.voile(c, 0.4))); racine.addChild(Formes.objet(Formes.tour([[0.4, 0.002], [0.001, 0.003]], cotes: 40), Formes.voile(c, 0.2))); compte.position.y = 0.52; racine.addChild(compte)
        let places: [(Float, Float, Float)] = [(0, -0.12, 0.3), (-0.23, 0.02, 0.19), (0.23, 0.04, 0.18), (-0.1, 0.2, 0.15), (0.13, 0.21, 0.14)]
        for (k, p) in places.enumerated() { let m = Entity(); m.position = [p.0, 0, p.1]; m.addChild(Formes.ombre(p.2 * 0.5)); if clan == 0 { theiere(m, p.2, k) } else { champignon(m, p.2, k) }; racine.addChild(m); maisons.append(m) }
    }
    private func fenetre(_ m: Entity, _ s: Float, _ y: Float, _ z: Float) {
        let f = Peuple.oeuf(s * 0.11, s * 0.13, s * 0.04, Village.eteinte, [0, y, z]), h = Peuple.halo(s * 0.5, Formes.beurre, 0.75); h.position = [0, y, z + s * 0.09]; h.isEnabled = false; m.addChild(f); m.addChild(h); fenetres.append((f, h))
        m.addChild(Formes.objet(.generateBox(size: [s * 0.018, s * 0.26, s * 0.012]), Peuple.encre, [0, y, z + s * 0.045])); m.addChild(Formes.objet(.generateBox(size: [s * 0.22, s * 0.018, s * 0.012]), Peuple.encre, [0, y, z + s * 0.045]))
    }
    /// Une théière de terre cuite. Le bec fume quand le feu est allumé.
    private func theiere(_ m: Entity, _ s: Float, _ k: Int) {
        let terre = Formes.matiere(UIColor(red: 0.77, green: 0.385, blue: 0.247, alpha: 1), rugueux: 0.6), sombre = Formes.matiere(UIColor(red: 0.54, green: 0.23, blue: 0.17, alpha: 1), rugueux: 0.6)
        let profil: [SIMD2<Float>] = [[0.001, 0], [s * 0.28, 0], [s * 0.42, s * 0.16], [s * 0.45, s * 0.34], [s * 0.38, s * 0.54], [s * 0.24, s * 0.68], [s * 0.2, s * 0.7]]; m.addChild(Formes.objet(Formes.tour(profil, cotes: 28), terre))
        m.addChild(Formes.objet(Formes.tour([[s * 0.24, s * 0.69], [s * 0.2, s * 0.77], [0.001, s * 0.8]], cotes: 24), sombre)); m.addChild(Formes.objet(.generateSphere(radius: s * 0.065), sombre, [0, s * 0.85, 0]))
        let bec = Formes.objet(Formes.tour([[s * 0.1, 0], [s * 0.065, s * 0.26], [s * 0.07, s * 0.36]], cotes: 14), sombre, [s * 0.38, s * 0.24, 0]); bec.orientation = simd_quatf(angle: -0.75, axis: [0, 0, 1]); m.addChild(bec)
        for i in 0..<7 { let a = Float.pi * (Float(0.55) + Float(i) * Float(0.15)), x = -s * 0.42 + cos(a) * s * 0.18, y = s * 0.38 + sin(a) * s * 0.2; m.addChild(Formes.objet(.generateSphere(radius: s * 0.045), sombre, [x, y, 0])) }
        fenetre(m, s, s * 0.32, s * 0.43)
        for i in 0..<2 { let f = Formes.objet(.generateSphere(radius: s * 0.08), Formes.voile(Formes.os, 0.3), [s * 0.66, s * 0.55, 0]); f.isEnabled = false; m.addChild(f); fumees.append((f, k * 2 + i)) }
    }
    private func champignon(_ m: Entity, _ s: Float, _ k: Int) {
        let teintes = [UIColor(red: 0.25, green: 0.68, blue: 0.54, alpha: 1), UIColor(red: 0.33, green: 0.78, blue: 0.61, alpha: 1), UIColor(red: 0.18, green: 0.56, blue: 0.525, alpha: 1)], pied = Formes.matiere(UIColor(red: 0.94, green: 0.9, blue: 0.81, alpha: 1), rugueux: 0.8), chapeau = Formes.matiere(teintes[k % 3], rugueux: 0.45), tache = Formes.matiere(UIColor(red: 0.85, green: 0.97, blue: 0.89, alpha: 1), rugueux: 0.6)
        m.addChild(Formes.objet(Formes.tour([[s * 0.29, 0], [s * 0.22, s * 0.16], [s * 0.19, s * 0.36], [s * 0.21, s * 0.5]], cotes: 24), pied))
        let profil: [SIMD2<Float>] = [[s * 0.2, s * 0.47], [s * 0.5, s * 0.44], [s * 0.53, s * 0.52], [s * 0.46, s * 0.72], [s * 0.3, s * 0.9], [s * 0.12, s * 0.98], [0.001, s * 0.99]]; m.addChild(Formes.objet(Formes.tour(profil, cotes: 28), chapeau))
        for i in 0..<7 { let a = Float(i) * 0.9 + Float(k), haut = i % 2 == 0, r: Float = haut ? 0.29 : 0.455, y: Float = haut ? 0.9 : 0.71; let e = Peuple.oeuf(s * 0.075, s * 0.05, s * 0.075, tache, [cos(a) * r * s, y * s, sin(a) * r * s]); m.addChild(e) }
        fenetre(m, s, s * 0.25, s * 0.21)
    }
    func vivre(_ t: Float, _ dt: Float, lumieres n: Int, but: Float, aube: Bool, oeil: SIMD3<Float>) {
        joie = max(0, joie - dt * 1.6); if n != affiche { affiche = n; compte.children.removeAll(); compte.addChild(Formes.texte("\(n)", 0.15, Peuple.clans[clan])) }
        let plein = min(1, Float(n) / max(1, but)), k = min(5, Int((plein * 5).rounded(.up))); if k != allumees { allumees = k; for (i, f) in fenetres.enumerated() { f.e.model?.materials = [i < k ? Village.allumee : Village.eteinte]; f.halo.isEnabled = i < k } }
        for (i, m) in maisons.enumerated() { let g = 0.82 + 0.18 * plein + joie * 0.16 * abs(sin(t * 11 + Float(i))); m.scale = [g, g + joie * 0.1, g] }
        for f in fumees { let i = f.k / 2; f.e.isEnabled = i < allumees; guard f.e.isEnabled else { continue }; let u = (t * 0.45 + Float(f.k) * 0.5 + Float(i) * 0.23).truncatingRemainder(dividingBy: 1); f.e.position.y = 0.09 + Float(maisons.count - i) * 0.012 + u * 0.2; f.e.scale = SIMD3<Float>(repeating: (0.5 + u) * (1 - u * u)) }
        let bat: Float = 1 + 0.03 * sin(t * (aube ? 9 : 2)); cercle.scale = [bat, 1, bat]; let d = oeil - racine.position; compte.orientation = simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]); compte.scale = SIMD3<Float>(repeating: 1 + joie * 0.5)
    }
}

/// Une étoile qui flotte, avec le fil de lumière qui dit où elle tombera.
@MainActor final class Astre {
    let racine = Entity(); private let corps = Entity(), fil: ModelEntity, sol: ModelEntity, or: Bool; private var choc: Float = 0, y: Float = 0
    private static let blanche = Peuple.etoile(0.1, 0.035), doree = Peuple.etoile(0.125, 0.045)
    var lieu: SIMD3<Float> { racine.position + [0, y, 0] }
    func tinter() { choc = 1 }
    init(or: Bool) {
        self.or = or; let c = or ? Formes.beurre : Peuple.lune; corps.addChild(Formes.objet(or ? Astre.doree : Astre.blanche, Formes.matiere(c, rugueux: 0.25, lueur: or ? 1.5 : 1.1))); let h = Peuple.halo(0.3, c, or ? 0.85 : 0.6); h.position.z = -0.05; corps.addChild(h)
        for x: Float in [-0.024, 0.024] { corps.addChild(Formes.objet(.generateSphere(radius: 0.0095), Peuple.encre, [x, 0.01, 0.034])) }; corps.addChild(Peuple.oeuf(0.014, 0.006, 0.005, Peuple.encre, [0, -0.016, 0.035]))
        fil = Formes.objet(.generateBox(size: [0.006, 1, 0.006]), Formes.voile(c, 0.35)); sol = Peuple.anneau(0.07, 0.016, Formes.voile(c, 0.7)); racine.addChild(fil); racine.addChild(sol); racine.addChild(corps)
    }
    func vivre(_ t: Float, _ dt: Float, _ p: SIMD3<Float>, coups: Float, vise: Bool, oeil: SIMD3<Float>) {
        if y == 0 { racine.position = [p.x, 0, p.z]; y = p.y }; let u = min(1, dt * 8), q = racine.position; racine.position = [q.x + (p.x - q.x) * u, 0, q.z + (p.z - q.z) * u]; y += (p.y - y) * u; choc = max(0, choc - dt * 5)
        corps.position = [choc * 0.02 * sin(t * 70), y, 0]; fil.position.y = y / 2 - 0.05; fil.scale.y = max(0.05, y - 0.12); let d = oeil - lieu; corps.orientation = simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]) * simd_quatf(angle: 0.18 * sin(t * 1.7 + racine.position.x), axis: [0, 0, 1])
        corps.scale = SIMD3<Float>(repeating: 1 + (vise ? 0.18 : 0) + choc * 0.25 + 0.04 * sin(t * 3 + racine.position.z)); fil.position.x = coups * 0.01 * sin(t * 40)
    }
}

/// La grande chouette remplace un géant absent.
@MainActor final class Chouette {
    let racine = Entity(); private let corps = Entity(); private var ailes: [Entity] = [], yeux: [Entity] = [], suivi = Suivi(), choc: Float = 0
    func tinter() { choc = 1 }
    init(clan: Int) {
        let plumes = Formes.matiere(UIColor(red: 0.5, green: 0.42, blue: 0.63, alpha: 1), rugueux: 0.9), ventre = Formes.matiere(UIColor(red: 0.79, green: 0.733, blue: 0.88, alpha: 1), rugueux: 0.9), c = Formes.matiere(Peuple.clans[clan], rugueux: 0.6, lueur: 0.5)
        racine.addChild(corps); corps.addChild(Peuple.oeuf(0.12, 0.15, 0.11, plumes, .zero)); corps.addChild(Peuple.oeuf(0.085, 0.1, 0.06, ventre, [0, -0.035, 0.065])); let bec = Formes.objet(Formes.cone(0.018, 0.045), Peuple.or, [0, 0.045, 0.115]); bec.orientation = simd_quatf(angle: 2.4, axis: [1, 0, 0]); corps.addChild(bec)
        for x: Float in [-1, 1] {
            let o = Entity(); o.position = [x * 0.05, 0.065, 0.09]; o.addChild(Peuple.oeuf(0.045, 0.045, 0.018, Peuple.blanc, .zero)); o.addChild(Peuple.oeuf(0.028, 0.028, 0.012, Formes.matiere(Peuple.clans[clan], lueur: 2.4), [0, 0, 0.012])); o.addChild(Peuple.oeuf(0.014, 0.014, 0.008, Peuple.encre, [0, 0, 0.021])); corps.addChild(o); yeux.append(o)
            let h = Formes.objet(Formes.cone(0.03, 0.075), plumes, [x * 0.07, 0.115, 0.02]); h.orientation = simd_quatf(angle: -x * 0.4, axis: [0, 0, 1]); corps.addChild(h)
            let a = Entity(); a.position = [x * 0.1, 0.02, 0]; a.addChild(Peuple.oeuf(0.15, 0.018, 0.075, plumes, [x * 0.13, 0, 0])); a.addChild(Peuple.oeuf(0.1, 0.012, 0.05, c, [x * 0.15, -0.012, 0.012])); corps.addChild(a); ailes.append(a)
        }
    }
    func vivre(_ t: Float, _ dt: Float, vers p: SIMD3<Float>, cap: Float, rit: Bool) {
        suivi.vers(p, dt); choc = max(0, choc - dt * 4); racine.position = suivi.p + [0, 0.05 * sin(t * 2.1), 0]; racine.orientation = simd_slerp(racine.orientation, simd_quatf(angle: cap, axis: [0, 1, 0]), min(1, dt * 4)); let b: Float = 0.45 * sin(t * (rit ? 22 : 7)); ailes[0].orientation = simd_quatf(angle: -b, axis: [0, 0, 1]); ailes[1].orientation = simd_quatf(angle: b, axis: [0, 0, 1])
        corps.orientation = simd_quatf(angle: rit ? 0.35 * sin(t * 26) : 0.06 * sin(t * 1.6), axis: [0, 0, 1]); for o in yeux { o.scale = [1, rit ? 0.25 : 1, 1] }
    }
}

@MainActor final class ChatNoir {
    let racine = Entity(); private let corps = Entity(), tete = Entity(), dodo = Entity(); private var pattes: [ModelEntity] = [], queue: [ModelEntity] = [], yeux: [ModelEntity] = [], suivi = Suivi(), assoupi: Float = 0, choc: Float = 0
    var lieu: SIMD3<Float> { suivi.p }
    func cogner() { choc = 1 }
    private static let calme = Formes.matiere(Formes.beurre, lueur: 3), fache = Formes.matiere(Formes.corail, lueur: 3.5)
    init() {
        let poil = Formes.matiere(UIColor(red: 0.17, green: 0.145, blue: 0.26, alpha: 1), rugueux: 0.95), clair = Formes.matiere(UIColor(red: 0.27, green: 0.235, blue: 0.4, alpha: 1), rugueux: 0.95), rose = Formes.matiere(UIColor(red: 1, green: 0.6, blue: 0.69, alpha: 1))
        racine.addChild(Formes.ombre(0.17)); racine.addChild(corps); corps.addChild(Peuple.oeuf(0.085, 0.085, 0.17, poil, .zero)); corps.addChild(Peuple.oeuf(0.06, 0.05, 0.13, clair, [0, 0.045, -0.01])); tete.position = [0, 0.085, 0.17]; corps.addChild(tete); tete.addChild(Peuple.oeuf(0.075, 0.066, 0.066, poil, .zero)); tete.addChild(Peuple.oeuf(0.01, 0.007, 0.007, rose, [0, -0.01, 0.066]))
        for x: Float in [-1, 1] {
            let o = Formes.objet(Formes.cone(0.03, 0.06), poil, [x * 0.045, 0.045, 0]); o.orientation = simd_quatf(angle: -x * 0.25, axis: [0, 0, 1]); tete.addChild(o); let y = Peuple.oeuf(0.016, 0.018, 0.008, ChatNoir.calme, [x * 0.03, 0.012, 0.058]); tete.addChild(y); yeux.append(y)
            for k in 0..<3 { let mo = Formes.objet(.generateBox(size: [0.07, 0.0025, 0.0025]), Peuple.blanc, [x * 0.06, -0.012 - Float(k) * 0.008, 0.05]); mo.orientation = simd_quatf(angle: x * (0.2 - Float(k) * 0.2), axis: [0, 0, 1]); tete.addChild(mo) }
            for z: Float in [-0.11, 0.1] { let p = Formes.objet(Formes.tour([[0.024, 0], [0.02, 0.05], [0.026, 0.13]], cotes: 12), poil, [x * 0.05, 0, z]); racine.addChild(p); pattes.append(p) }
        }
        for _ in 0..<7 { let e = Formes.objet(.generateSphere(radius: 0.022), poil); racine.addChild(e); queue.append(e) }
        let z = Formes.texte("Z z", 0.09, Formes.os); dodo.addChild(z); dodo.isEnabled = false; racine.addChild(dodo)
    }
    func vivre(_ t: Float, _ dt: Float, vers p: SIMD3<Float>, etat: Int, oeil: SIMD3<Float>) {
        suivi.vers(p, dt); choc = max(0, choc - dt * 4); let dort = etat == 2, v = min(1, suivi.vitesse * 1.6); assoupi += ((dort ? 1 : 0) - assoupi) * min(1, dt * 5); racine.position = suivi.p; racine.orientation = simd_slerp(racine.orientation, simd_quatf(angle: suivi.cap, axis: [0, 1, 0]), min(1, dt * 7))
        corps.position.y = 0.17 - 0.1 * assoupi + 0.012 * abs(sin(t * 9)) * v; let s: Float = 1 + (dort ? 0.03 * sin(t * 1.6) : 0) + choc * 0.12; corps.scale = [s, s - choc * 0.25, 1]; tete.position.y = 0.085 - 0.07 * assoupi
        for (k, q) in pattes.enumerated() { let a = sin(t * (etat == 1 ? 15 : 8) + Float(k) * 1.8) * 0.5 * v; q.orientation = simd_quatf(angle: a, axis: [1, 0, 0]); q.scale.y = 1 - 0.75 * assoupi }
        for (k, e) in queue.enumerated() { let u = Float(k + 1) / 7, x = u * 0.05 * sin(t * 2.4 + u * 2) + assoupi * u * 0.15, y = (0.19 + u * u * 0.17) * (1 - assoupi) + 0.03 * assoupi; e.position = [x, y, -0.16 - u * 0.12 * (1 - assoupi * 0.7)] }
        for y in yeux { y.model?.materials = [etat == 1 ? ChatNoir.fache : ChatNoir.calme]; y.scale = [0.016, dort ? 0.002 : 0.018, 0.008] }
        dodo.isEnabled = dort; if dort { let u = (t * 0.5).truncatingRemainder(dividingBy: 1), d = oeil - suivi.p; dodo.position = [0, 0.25 + u * 0.15, 0.15]; dodo.orientation = racine.orientation.inverse * simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]); dodo.scale = SIMD3<Float>(repeating: 1 - u * 0.6) }
    }
}

/// La Lune tombée : un croissant posé au sol, et trois crans par clan.
@MainActor final class LuneTombee {
    let racine = Entity(); private let corps = Entity(), anneaux: [ModelEntity]; private var crans: [[ModelEntity]] = [[], []], choc: Float = 0, haut: Float = 2.4
    private static let vide = Formes.matiere(UIColor(red: 0.12, green: 0.13, blue: 0.26, alpha: 1)); private static let pleins = Peuple.clans.map { Formes.matiere($0, lueur: 2.4) }
    func tourner() { choc = 1 }
    init() {
        let c = Formes.matiere(UIColor(red: 1, green: 0.965, blue: 0.85, alpha: 1), rugueux: 0.4, lueur: 1.3); corps.addChild(Formes.objet(Peuple.croissant(0.17, 0.04), c)); let h = Peuple.halo(0.55, Peuple.lune, 0.7); h.position.z = -0.06; corps.addChild(h)
        anneaux = Peuple.clans.map { Peuple.anneau(0.48, 0.02, Formes.matiere($0, lueur: 1.8)) }; for a in anneaux { a.isEnabled = false; racine.addChild(a) }; racine.addChild(Peuple.anneau(0.45, 0.01, Formes.voile(Peuple.lune, 0.6))); racine.addChild(corps); racine.addChild(Formes.ombre(0.16))
        for k in 0..<2 { for i in 0..<3 { let e = Formes.objet(.generateSphere(radius: 0.022), LuneTombee.vide, [(k == 0 ? -1 : 1) * (0.22 + Float(i) * 0.06), 0, 0]); corps.addChild(e); crans[k].append(e) } }
    }
    func vivre(_ t: Float, _ dt: Float, _ p: SIMD3<Float>, faits: [Int], tenue: [Bool], angle: Float, oeil: SIMD3<Float>) {
        racine.position = p; haut += (0.27 - haut) * min(1, dt * 3); choc = max(0, choc - dt * 3); corps.position.y = haut + 0.015 * sin(t * 2); let d = oeil - p; corps.orientation = simd_quatf(angle: atan2(d.x, d.z), axis: [0, 1, 0]) * simd_quatf(angle: angle, axis: [0, 0, 1]); corps.scale = SIMD3<Float>(repeating: 1 + choc * 0.25)
        for k in 0..<2 { anneaux[k].isEnabled = tenue[k]; for i in 0..<3 { crans[k][i].model?.materials = [i < faits[k] ? LuneTombee.pleins[k] : LuneTombee.vide] } }
    }
}
