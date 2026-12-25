import simd

/// Le plan de la pièce vu de dessus, en cases de 20 cm, tel que le PC l'attend (lib/ar-plan.js) : case, puis nature × 100 + hauteur en décimètres.
/// Il est rempli par le lidar (des sommets de maillage) ou, sans lidar, par les surfaces planes que trouve ARKit.
struct PlanPiece {
    static let n = 80, pas: Float = 0.2, demi: Float = 8
    static let murDes: Float = 1.4, plafond: Float = 2.05, seuil: Float = 0.13
    /// Ce que chaque morceau de scan dit de chaque case : la hauteur la plus haute, et combien de points de sol.
    typealias Morceau = [Int: SIMD2<Float>]
    private(set) var morceaux: [String: Morceau] = [:]
    private var envoye: [Int: Int] = [:]

    static func numero(_ x: Float, _ z: Float) -> Int? {
        let a = Int(((x + demi) / pas).rounded(.down)), b = Int(((z + demi) / pas).rounded(.down))
        return a >= 0 && b >= 0 && a < n && b < n ? b * n + a : nil
    }
    /// Les points sont déjà dans le repère commun, donc leur y est la hauteur au-dessus du sol.
    static func ranger(_ points: [SIMD3<Float>]) -> Morceau {
        var m: Morceau = [:]
        for p in points where p.y > -0.35 && p.y < plafond { // plus haut : le plafond, les lampes
            guard let i = numero(p.x, p.z) else { continue }
            var v = m[i] ?? SIMD2(-1, 0); v.x = max(v.x, p.y); if p.y < seuil { v.y += 1 }; m[i] = v
        }
        return m
    }
    /// Les cases où le scan a reconnu un mur, une porte fermée ou une fenêtre : pleine hauteur, même si l'on n'en a vu que le bas.
    /// Il faut plusieurs points par case : une facette mal reconnue ne dresse pas un mur au milieu du salon.
    static func dresser(_ m: inout Morceau, _ murs: [SIMD3<Float>], assez: Int = 3) {
        var n: [Int: Int] = [:]; for p in murs where p.y > 0.3 && p.y < plafond { if let i = numero(p.x, p.z) { n[i, default: 0] += 1 } }
        for (i, k) in n where k >= assez { var v = m[i] ?? SIMD2(-1, 0); v.x = plafond - 0.05; m[i] = v }
    }
    /// Une surface verticale vue par ARKit, sans lidar : des points tout du long, si elle monte assez haut pour être un mur.
    static func longer(_ bord: [SIMD3<Float>]) -> [SIMD3<Float>] {
        guard let a = bord.first, let haut = bord.map(\.y).max(), let bas = bord.map(\.y).min(), haut > 1.2, haut - bas > 0.7 else { return [] }
        func plat(_ p: SIMD3<Float>, _ q: SIMD3<Float>) -> Float { simd_distance(SIMD2(p.x, p.z), SIMD2(q.x, q.z)) }
        let b = bord.max { plat($0, a) < plat($1, a) }!, c = bord.max { plat($0, b) < plat($1, b) }!, d = plat(b, c); guard d > 0.4 else { return [] }
        return stride(from: Float(0), through: 1, by: 0.05 / d).map { let q = b + (c - b) * $0; return SIMD3(q.x, 1, q.z) }
    }
    mutating func poser(_ m: Morceau, cle: String) { morceaux[cle] = m }
    mutating func oublier(_ cle: String) { morceaux[cle] = nil }
    mutating func vider() { morceaux = [:] }

    var valeurs: [Int: Int] {
        var h: [Int: SIMD2<Float>] = [:]
        for m in morceaux.values { for (i, v) in m { let a = h[i] ?? SIMD2(-1, 0); h[i] = SIMD2(max(a.x, v.x), a.y + v.y) } }
        return h.compactMapValues { v in
            if v.x < PlanPiece.seuil { return v.y > 0 ? 100 : nil }
            return (v.x > PlanPiece.murDes ? 300 : 200) + min(30, Int((v.x * 10).rounded()))
        }
    }
    /// Ce qui a changé depuis le dernier envoi, `max` cases au plus.
    mutating func nouveautes(max: Int = 1500) -> [Int] {
        let v = valeurs; var l: [Int] = []
        for (i, x) in v { if let a = envoye[i], a / 100 == x / 100, abs(a - x) <= 1 { continue }; l += [i, x]; envoye[i] = x; if l.count >= max * 2 { return l } }
        for i in envoye.keys where v[i] == nil { l += [i, 0]; envoye[i] = nil; if l.count >= max * 2 { break } }
        return l
    }
    /// L'envoi a échoué, ou le PC a oublié le plan : tout sera renvoyé.
    mutating func toutRenvoyer() { envoye = [:] }

    /// Les cases dont le centre est dans un polygone (une surface plane d'ARKit).
    static func remplir(_ poly: [SIMD3<Float>], pas: Float = PlanPiece.pas) -> [SIMD3<Float>] {
        guard poly.count > 2 else { return [] }
        let y = poly.reduce(0) { $0 + $1.y } / Float(poly.count); var l: [SIMD3<Float>] = []
        var z = (poly.map(\.z).min()! / pas).rounded(.down) * pas + pas / 2; let z1 = poly.map(\.z).max()!, x0 = poly.map(\.x).min()!, x1 = poly.map(\.x).max()!
        while z <= z1 { var x = (x0 / pas).rounded(.down) * pas + pas / 2; while x <= x1 { if dedans(x, z, poly) { l.append(SIMD3(x, y, z)) }; x += pas }; z += pas }
        return l
    }
    static func dedans(_ x: Float, _ z: Float, _ p: [SIMD3<Float>]) -> Bool {
        var d = false, j = p.count - 1
        for i in p.indices { if (p[i].z > z) != (p[j].z > z), x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x { d.toggle() }; j = i }
        return d
    }
}
