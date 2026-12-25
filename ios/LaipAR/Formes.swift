import RealityKit
import UIKit
import simd

/// Les objets et les bestioles, fabriqués par le code : aucun modèle 3D à charger.
@MainActor enum Formes {
    nonisolated static let nuit = UIColor(red: 0.063, green: 0.137, blue: 0.122, alpha: 1), os = UIColor(red: 0.965, green: 0.937, blue: 0.863, alpha: 1), corail = UIColor(red: 1, green: 0.416, blue: 0.302, alpha: 1), beurre = UIColor(red: 1, green: 0.788, blue: 0.29, alpha: 1), menthe = UIColor(red: 0.498, green: 0.847, blue: 0.706, alpha: 1)
    /// Les mêmes couleurs que sur la maquette de la télé (public/ar-dessin.js).
    static let petits: [UIColor] = [beurre, menthe, UIColor(red: 0.557, green: 0.773, blue: 1, alpha: 1), UIColor(red: 1, green: 0.604, blue: 0.835, alpha: 1), UIColor(red: 0.851, green: 0.651, blue: 1, alpha: 1), UIColor(red: 1, green: 0.702, blue: 0.478, alpha: 1), UIColor(red: 0.722, green: 0.914, blue: 0.525, alpha: 1), os]
    static let pierres: [UIColor] = [UIColor(red: 0.56, green: 0.64, blue: 0.608, alpha: 1), petits[2], beurre]

    static func matiere(_ c: UIColor, rugueux: Float = 0.55, metal: Float = 0, lueur: Float = 0) -> RealityKit.Material {
        var m = PhysicallyBasedMaterial(); m.baseColor = .init(tint: c); m.roughness = .init(floatLiteral: rugueux); m.metallic = .init(floatLiteral: metal)
        if lueur > 0 { m.emissiveColor = .init(color: c); m.emissiveIntensity = lueur }
        return m
    }
    static func voile(_ c: UIColor, _ alpha: Float) -> RealityKit.Material { var m = UnlitMaterial(color: c); m.blending = .transparent(opacity: .init(floatLiteral: alpha)); return m }
    static func objet(_ m: MeshResource, _ mat: RealityKit.Material, _ p: SIMD3<Float> = .zero) -> ModelEntity { let e = ModelEntity(mesh: m, materials: [mat]); e.position = p; return e }

    /// Une forme tournée autour de y, comme une poterie : profil = (rayon, hauteur), de bas en haut.
    static func tour(_ profil: [SIMD2<Float>], cotes: Int = 20) -> MeshResource {
        var p: [SIMD3<Float>] = [], t: [UInt32] = []
        for k in 0..<(profil.count - 1) { // un anneau par tronçon : des arêtes nettes
            for i in 0..<cotes {
                let a0 = Float(i) / Float(cotes) * 2 * .pi, a1 = Float(i + 1) / Float(cotes) * 2 * .pi, b = profil[k], h = profil[k + 1], n = UInt32(p.count)
                p += [SIMD3(cos(a0) * b.x, b.y, sin(a0) * b.x), SIMD3(cos(a1) * b.x, b.y, sin(a1) * b.x), SIMD3(cos(a1) * h.x, h.y, sin(a1) * h.x), SIMD3(cos(a0) * h.x, h.y, sin(a0) * h.x)]
                t += [n, n + 2, n + 1, n, n + 3, n + 2]
            }
        }
        return maille(p, t) ?? .generateSphere(radius: profil.map(\.x).max() ?? 0.1)
    }
    /// Une dalle de roche : le bord est cassé irrégulièrement, le dessus reste plat pour qu'on y lise la valeur.
    static func dalle(_ r: Float, _ h: Float, graine: Int) -> MeshResource {
        let n = 26; var g = UInt64(graine * 104729 + 31); func alea() -> Float { g = (g &* 48271) % 2147483647; return Float(Double(g) / 2147483647) }
        let bord = (0..<n).map { _ in 0.93 + 0.1 * alea() }, casse = (0..<n).map { _ in 0.86 + 0.07 * alea() }
        func anneau(_ k: [Float], _ y: Float) -> [SIMD3<Float>] { (0..<n).map { let a = Float($0) / Float(n) * 2 * .pi; return [cos(a) * r * k[$0], y, sin(a) * r * k[$0]] } }
        let etages = [anneau(bord.map { $0 * 0.8 }, -0.06), anneau(bord, h * 0.45), anneau(casse, h)]; var p: [SIMD3<Float>] = [], t: [UInt32] = []
        for e in 0..<2 { for i in 0..<n { let j = (i + 1) % n, k = UInt32(p.count); p += [etages[e][i], etages[e][j], etages[e + 1][j], etages[e + 1][i]]; t += [k, k + 2, k + 1, k, k + 3, k + 2] } }
        let c = UInt32(p.count); p.append([0, h, 0]); p += etages[2]; for i in 0..<n { t += [c, c + 1 + UInt32((i + 1) % n), c + 1 + UInt32(i)] }
        return maille(p, t) ?? .generateSphere(radius: r)
    }
    static func maille(_ p: [SIMD3<Float>], _ t: [UInt32], uv: [SIMD2<Float>]? = nil) -> MeshResource? {
        var n = [SIMD3<Float>](repeating: .zero, count: p.count)
        for k in stride(from: 0, to: t.count, by: 3) { let a = Int(t[k]), b = Int(t[k + 1]), c = Int(t[k + 2]), v = cross(p[b] - p[a], p[c] - p[a]); n[a] += v; n[b] += v; n[c] += v }
        var d = MeshDescriptor(name: "laip"); d.positions = MeshBuffers.Positions(p); d.normals = MeshBuffers.Normals(n.map { simd_length($0) > 1e-12 ? simd_normalize($0) : SIMD3(0, 1, 0) }); d.primitives = .triangles(t)
        if let uv { d.textureCoordinates = MeshBuffers.TextureCoordinates(uv) }
        return try? MeshResource.generate(from: [d])
    }
    /// Une boule hérissée : une sphère dont un point sur trois environ sort en piquant.
    static func herisson(_ r: Float, pic: Float, graine: Int) -> MeshResource {
        let (S, T) = boule(2); var g = UInt64(graine * 7919 + 17); func alea() -> Float { g = (g &* 48271) % 2147483647; return Float(Double(g) / 2147483647) }
        var pris = Set<Int>(), voisins = [Int: Set<Int>](); for k in stride(from: 0, to: T.count, by: 3) { let v = [Int(T[k]), Int(T[k + 1]), Int(T[k + 2])]; for a in v { voisins[a, default: []].formUnion(v) } }
        var p = S.map { $0 * r * 0.94 }; for i in S.indices.sorted(by: { S[$0].y > S[$1].y }) where voisins[i]!.isDisjoint(with: pris) && S[i].y > -0.75 && S[i].z < 0.62 { pris.insert(i); p[i] = S[i] * r * (1 + pic * (0.75 + 0.5 * alea())) } // le visage, vers +z, reste lisse
        var q: [SIMD3<Float>] = [], t: [UInt32] = []; for k in T { t.append(UInt32(q.count)); q.append(p[Int(k)]) }
        return maille(q, t) ?? .generateSphere(radius: r)
    }
    private static func boule(_ fois: Int) -> ([SIMD3<Float>], [UInt32]) {
        let g: Float = 1.618034; let brut: [SIMD3<Float>] = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]]; var p = brut.map { simd_normalize($0) }
        var t: [UInt32] = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1]
        for _ in 0..<fois {
            var m: [UInt64: UInt32] = [:], u: [UInt32] = []
            func milieu(_ a: UInt32, _ b: UInt32) -> UInt32 { let c = UInt64(min(a, b)) << 32 | UInt64(max(a, b)); if let x = m[c] { return x }; p.append(simd_normalize(p[Int(a)] + p[Int(b)])); m[c] = UInt32(p.count - 1); return UInt32(p.count - 1) }
            for k in stride(from: 0, to: t.count, by: 3) { let a = t[k], b = t[k + 1], c = t[k + 2], x = milieu(a, b), y = milieu(b, c), z = milieu(c, a); u += [a, x, z, b, y, x, c, z, y, x, y, z] }
            t = u
        }
        return (p, t)
    }
    /// L'ombre au sol, qui pose l'objet dans la vraie pièce.
    static func ombre(_ r: Float) -> ModelEntity { let e = objet(tour([[r, 0], [0.001, 0.0005]], cotes: 24), voile(.black, 0.35)); let e2 = objet(tour([[r * 1.4, 0], [0.001, 0.0005]], cotes: 24), voile(.black, 0.18)); e2.position.y = -0.001; e.addChild(e2); return e }
    static func cone(_ r: Float, _ h: Float) -> MeshResource { tour([[0.0001, 0], [r, 0], [0.0001, h]], cotes: 10) }
    static func texte(_ t: String, _ taille: CGFloat, _ c: UIColor) -> ModelEntity {
        let m = MeshResource.generateText(t, extrusionDepth: 0.012, font: .systemFont(ofSize: taille, weight: .black)); let e = objet(m, matiere(c, rugueux: 0.4)); let b = m.bounds; e.position = -b.center; return e
    }
}

/// Une bestiole : un corps hérissé, un grand œil qui te regarde, des dents, des pattes. Un petit, ou la Bête elle-même.
@MainActor final class Bestiole {
    let racine = Entity(), corps = Entity()
    private let oeil = Entity(), paupiere: ModelEntity, r: Float
    private var pattes: [ModelEntity] = [], cligne: Float = 2, choc: Float = 0
    /// Un coup reçu : elle s'écrase, puis reprend sa forme.
    func cogner() { choc = 1 }
    var sonnee = false
    var colere: Float = 0
    init(rayon r: Float, couleur: UIColor, graine: Int, bete: Bool, yeux: Float = 0, metal: Float = 0) {
        self.r = r; let peau = Formes.matiere(couleur, rugueux: metal > 0 ? 0.25 : 0.6, metal: metal, lueur: metal > 0 ? 0.8 : 0), noir = Formes.matiere(Formes.nuit, rugueux: 0.25), blanc = Formes.matiere(Formes.os, rugueux: 0.18)
        corps.position.y = r * 1.12; racine.addChild(Formes.ombre(r * 0.95)); racine.addChild(corps)
        corps.addChild(Formes.objet(Formes.herisson(r, pic: bete ? 0.42 : 0.34, graine: graine), peau))
        oeil.position = [0, r * 0.22, r * 0.5]; corps.addChild(oeil); oeil.addChild(Formes.objet(.generateSphere(radius: r * 0.5), blanc))
        oeil.addChild(Formes.objet(.generateSphere(radius: r * 0.27), Formes.matiere(bete ? Formes.beurre : Formes.corail, rugueux: 0.2, lueur: yeux), [0, 0, r * 0.29])); oeil.addChild(Formes.objet(.generateSphere(radius: r * 0.17), noir, [0, 0, r * 0.42])); oeil.addChild(Formes.objet(.generateSphere(radius: r * 0.055), Formes.matiere(.white, lueur: 1), [r * 0.09, r * 0.1, r * 0.55]))
        paupiere = Formes.objet(.generateSphere(radius: r * 0.53), peau); paupiere.scale = [1, 1, 0.001]; paupiere.isEnabled = false; oeil.addChild(paupiere)
        let bouche = Formes.objet(.generateSphere(radius: r * 0.42), noir, [0, -r * 0.42, r * 0.66]); bouche.scale = [1.15, 0.42, 0.55]; corps.addChild(bouche)
        for k in 0..<(bete ? 6 : 3) { let n: Float = bete ? 5 : 2, u = Float(k) / n - 0.5, d = Formes.objet(Formes.cone(r * 0.085, r * 0.24), blanc, [u * r * 0.78, -r * 0.3, r * (0.89 - abs(u) * 0.22)]); d.orientation = simd_quatf(angle: .pi, axis: [1, 0, 0]); corps.addChild(d) }
        for c: Float in [-1, 1] {
            let p = Formes.objet(Formes.tour([[0.0001, 0], [r * 0.26, 0], [r * 0.2, r * 0.16], [r * 0.1, r * 0.4], [0.0001, r * 0.42]]), peau, [c * r * 0.42, 0, r * 0.12]); racine.addChild(p); pattes.append(p)
            if bete { let k = Formes.objet(Formes.cone(r * 0.16, r * 0.75), blanc, [c * r * 0.5, r * 0.72, 0.05 * r]); k.orientation = simd_quatf(angle: -c * 0.5, axis: [0, 0, 1]); corps.addChild(k) }
        }
    }
    /// `cible` : ce que regarde l'œil, dans le même repère que `racine`. `marche` : sa vitesse.
    func vivre(_ t: Float, _ dt: Float, cap: Float, marche: Float, cible: SIMD3<Float>) {
        let v = min(1, marche * 1.8), saut = abs(sin(t * 11)) * v, tremble = colere * sin(t * 70) * 0.02
        corps.position = [tremble, r * (1.12 + saut * 0.22 + 0.03 * sin(t * 2.6)), 0]; let e = 1 + 0.05 * sin(t * 2.6) * (1 - v) + colere * 0.18; choc = max(0, choc - dt * 5); corps.scale = [e * (1 + choc * 0.22), e * (1 + saut * 0.1) * (1 - choc * 0.3), e * (1 + choc * 0.22)]; corps.orientation = sonnee ? simd_quatf(angle: 0.22 * sin(t * 3.4), axis: [0, 0, 1]) * simd_quatf(angle: 0.16 * cos(t * 2.7), axis: [1, 0, 0]) : simd_slerp(corps.orientation, simd_quatf(angle: 0, axis: [0, 1, 0]), min(1, dt * 8))
        racine.orientation = simd_slerp(racine.orientation, simd_quatf(angle: cap, axis: [0, 1, 0]), min(1, dt * 9))
        for (k, p) in pattes.enumerated() { let a = sin(t * 11 + Float(k) * .pi) * v; p.position.y = max(0, a) * r * 0.3; p.position.z = r * (0.12 + 0.24 * a) }
        // L'œil tourne seulement devant lui : il ne passe jamais à travers la tête.
        let d = racine.orientation.inverse.act(cible - racine.position - [0, r * 1.3, 0]); if simd_length(d) > 0.01 { let q = simd_normalize(d), x = max(-0.6, min(0.6, atan2(q.x, max(0.2, q.z)))), y = max(-0.5, min(0.7, asin(max(-1, min(1, q.y))))); oeil.orientation = simd_slerp(oeil.orientation, simd_quatf(angle: x, axis: [0, 1, 0]) * simd_quatf(angle: -y, axis: [1, 0, 0]), min(1, dt * 8)) }
        cligne -= dt; if cligne < 0 { cligne = Float.random(in: 1.5...5) }; let ferme = cligne < 0.13; paupiere.isEnabled = ferme; paupiere.scale = ferme ? [1, 1, 1.05] : [1, 1, 0.001]
    }
}

/// Un coffre. Le vrai et le faux sont identiques jusqu'à l'ouverture.
@MainActor final class Coffre {
    let racine = Entity(); private let couvercle = Entity(), dents = Entity(), butin = Entity(); private(set) var ouvert: Float = 0; var but: Float = 0
    /// Le tas de sable qui le recouvre, de 0 (dégagé) à 1.
    var sable: Float = 0 { didSet { tas.isEnabled = sable > 0.02; tas.scale = [1 + 0.25 * (1 - sable), max(0.01, sable), 1 + 0.25 * (1 - sable)] } }
    private let tas = Entity()
    init() {
        let grain = Formes.matiere(UIColor(red: 0.89, green: 0.74, blue: 0.47, alpha: 1), rugueux: 1); tas.addChild(Formes.objet(Formes.tour([[0.36, 0], [0.31, 0.07], [0.24, 0.16], [0.15, 0.23], [0.06, 0.262], [0.001, 0.265]], cotes: 30), grain)); for k in 0..<5 { let a = Float(k) * 1.3; tas.addChild(Formes.objet(Formes.tour([[0.12, 0], [0.08, 0.05], [0.001, 0.07]], cotes: 16), grain, [cos(a) * 0.3, 0, sin(a) * 0.3])) }; tas.isEnabled = false; racine.addChild(tas)
        let bois = Formes.matiere(UIColor(red: 0.52, green: 0.27, blue: 0.13, alpha: 1), rugueux: 0.7), or = Formes.matiere(Formes.beurre, rugueux: 0.25, metal: 0.9), l: Float = 0.34, p: Float = 0.22, h: Float = 0.16
        racine.addChild(Formes.ombre(0.2)); racine.addChild(Formes.objet(.generateBox(size: [l, h, p], cornerRadius: 0.012), bois, [0, h / 2, 0])); couvercle.position = [0, h, -p / 2]; racine.addChild(couvercle)
        couvercle.addChild(Formes.objet(.generateBox(size: [l, 0.09, p], cornerRadius: 0.035), bois, [0, 0.045, p / 2])); for x: Float in [-0.11, 0.11] { racine.addChild(Formes.objet(.generateBox(size: [0.03, h + 0.004, p + 0.012], cornerRadius: 0.004), or, [x, h / 2, 0])); couvercle.addChild(Formes.objet(.generateBox(size: [0.03, 0.096, p + 0.012], cornerRadius: 0.02), or, [x, 0.045, p / 2])) }
        couvercle.addChild(Formes.objet(.generateBox(size: [0.055, 0.07, 0.02], cornerRadius: 0.008), or, [0, 0.01, p + 0.006])); // L'or déborde quand le couvercle se lève : des pièces, deux pierres précieuses, une lueur.
        let piece = Formes.matiere(Formes.beurre, rugueux: 0.22, metal: 0.85, lueur: 0.35), disque = Formes.tour([[0.001, 0], [0.024, 0], [0.024, 0.007], [0.001, 0.007]], cotes: 18); racine.addChild(butin); butin.position.y = h; butin.isEnabled = false
        butin.addChild(Formes.objet(.generateBox(size: [l - 0.03, 0.004, p - 0.03]), piece, [0, 0.002, 0]))
        for k in 0..<30 { let a = Float(k) * 2.4, d = sqrt(Float(k) / 30), e = Formes.objet(disque, piece, [cos(a) * d * (l / 2 - 0.045), 0.008 + 0.04 * (1 - d), sin(a) * d * (p / 2 - 0.04)]); e.orientation = simd_quatf(angle: 0.35 + 0.5 * d, axis: [sin(a), 0, -cos(a)]); butin.addChild(e) }
        for (x, c) in [(Float(-0.05), Formes.corail), (0.07, Formes.menthe)] { let e = Formes.objet(.generateBox(size: 0.034), Formes.matiere(c, rugueux: 0.08, lueur: 0.5), [x, 0.045, 0.02]); e.orientation = simd_quatf(angle: 0.8, axis: simd_normalize([1, 0.4, 0.6])); butin.addChild(e) }
        for k in 0..<7 { let x = (Float(k) / 6 - 0.5) * (l - 0.05), d = Formes.objet(Formes.cone(0.02, 0.06), Formes.matiere(Formes.os, rugueux: 0.2), [x, 0, p - 0.012]); d.orientation = simd_quatf(angle: .pi, axis: [1, 0, 0]); dents.addChild(d) }
        for x: Float in [-0.07, 0.07] { dents.addChild(Formes.objet(.generateSphere(radius: 0.032), Formes.matiere(Formes.corail, lueur: 1.5), [x, 0.1, p - 0.02])) }; dents.isEnabled = false; couvercle.addChild(dents)
    }
    var mord = false { didSet { dents.isEnabled = mord } }
    func vivre(_ t: Float, _ dt: Float) { butin.isEnabled = !mord && ouvert > 0.12; ouvert += (but - ouvert) * min(1, dt * 7); let claque = mord ? abs(sin(t * 13)) * 0.5 : 0; couvercle.orientation = simd_quatf(angle: -(ouvert * 1.7 - claque * ouvert), axis: [1, 0, 0]) }
}

/// Le filet : trois cercles et six fils qui s'ouvrent en volant, puis se referment sur le petit.
@MainActor final class Filet {
    let racine = Entity(); private var de = SIMD3<Float>.zero, vers = SIMD3<Float>.zero, t: Float = 9
    init() {
        let fil = Formes.matiere(Formes.beurre, rugueux: 0.4, lueur: 2)
        for r: Float in [0.34, 0.23, 0.12] { racine.addChild(Formes.objet(Formes.tour([[r - 0.008, 0], [r, 0.008], [r + 0.008, 0], [r, -0.008], [r - 0.008, 0]], cotes: 28), fil, [0, (0.34 - r) * 0.45, 0])) }
        for k in 0..<6 { let a = Float(k) * .pi / 3, e = Formes.objet(.generateBox(size: [0.008, 0.008, 0.36]), fil, [sin(a) * 0.17, 0.05, cos(a) * 0.17]); e.orientation = simd_quatf(angle: a, axis: [0, 1, 0]) * simd_quatf(angle: 0.29, axis: [1, 0, 0]); racine.addChild(e) }; racine.isEnabled = false
    }
    func lancer(_ a: SIMD3<Float>, _ b: SIMD3<Float>) { de = a; vers = b; t = 0; racine.isEnabled = true }
    func vivre(_ dt: Float) {
        guard racine.isEnabled else { return }; t += dt; let u = min(1, t / 0.22), f = max(0, (t - 0.22) / 0.4); if f >= 1 { racine.isEnabled = false; return }
        racine.position = de + (vers - de) * u + [0, 0.25 * sin(u * .pi), 0]; racine.orientation = simd_quatf(angle: t * 9, axis: [0, 1, 0]); racine.scale = .init(repeating: (0.25 + 0.75 * u) * (1 - f))
    }
}
/// Des éclats qui volent puis retombent : lave, confettis, plumes.
@MainActor final class Eclats {
    let racine = Entity(); private var l: [(e: ModelEntity, v: SIMD3<Float>, t: Float)] = []
    func lancer(_ p: SIMD3<Float>, _ couleurs: [UIColor], nombre: Int = 26, force: Float = 2.2, lueur: Float = 1.2, forme: MeshResource? = nil) {
        let m = forme ?? MeshResource.generateBox(size: 0.035, cornerRadius: 0.008), mats = couleurs.map { Formes.matiere($0, lueur: lueur) }
        for k in 0..<nombre { let e = Formes.objet(m, mats[k % mats.count], p); e.scale *= Float.random(in: 0.6...1.7); racine.addChild(e); let a = Float.random(in: 0...(2 * .pi)), h = Float.random(in: 0.15...0.7); l.append((e, [cos(a) * h * force * 0.5, Float.random(in: 0.6...1.2) * force, sin(a) * h * force * 0.5], 0)) }
    }
    func vivre(_ dt: Float) {
        for i in l.indices { l[i].t += dt; l[i].v.y -= 5.5 * dt; l[i].e.position += l[i].v * dt; l[i].e.orientation *= simd_quatf(angle: dt * 7, axis: [0.6, 0.8, 0]) }
        l.removeAll { x in if x.t > 1.5 || x.e.position.y < -0.05 { x.e.removeFromParent(); return true }; return false }
    }
}
