import simd

/// Où est l'image de la télé ? Personne ne connaît sa taille réelle, donc une seule vue ne donne que sa direction.
/// Plusieurs vues prises en se déplaçant donnent des droites qui se croisent en son centre : c'est la même géométrie que nos deux yeux.
struct Visee {
    struct Vue { var oeil: SIMD3<Float>, direction: SIMD3<Float>, lacet: Float, t: Double }
    private(set) var vues: [Vue] = []
    static let angle: Float = 10 // degrés entre les vues les plus écartées : assez pour quelques centimètres d'erreur à deux mètres
    /// Garde une vue tous les trois centimètres environ, et oublie les plus vieilles.
    mutating func ajouter(_ v: Vue, memoire: Double) {
        vues.removeAll { v.t - $0.t > memoire }
        if let d = vues.last, simd_distance(d.oeil, v.oeil) < 0.03 { return }
        vues.append(v); if vues.count > 60 { vues.removeFirst() }
    }
    mutating func vider() { vues = [] }
    var ecart: Float {
        var m: Float = 1; for (i, a) in vues.enumerated() { for b in vues[(i + 1)...] { m = min(m, dot(a.direction, b.direction)) } }
        return acos(max(-1, min(1, m))) * 57.3
    }
    var progres: Float { min(1, ecart / Visee.angle) }
    /// Le point le plus proche de toutes les droites, au sens des moindres carrés. nil tant que les vues se ressemblent trop.
    func croiser() -> SIMD3<Float>? {
        guard vues.count >= 5, ecart >= Visee.angle else { return nil }
        var a = simd_double3x3(), b = SIMD3<Double>()
        for v in vues { let d = SIMD3<Double>(v.direction), m = matrix_identity_double3x3 - simd_double3x3(columns: (d * d.x, d * d.y, d * d.z)); a += m; b += m * SIMD3<Double>(v.oeil) }
        guard abs(a.determinant) > 1e-6 else { return nil }
        let p = SIMD3<Float>(a.inverse * b)
        // Une vue floue ou une image prise pour une autre : les droites ne se croisent pas.
        let erreurs = vues.map { v -> Float in let q = p - v.oeil; return simd_length(q - v.direction * dot(q, v.direction)) }.sorted()
        return erreurs[erreurs.count / 2] < 0.08 ? p : nil
    }
    var lacet: Float { atan2(vues.reduce(0) { $0 + sin($1.lacet) }, vues.reduce(0) { $0 + cos($1.lacet) }) }
}

enum Regard {
    /// L'angle, en degrés, entre là où regarde le téléphone et un point.
    static func angle(_ oeil: SIMD3<Float>, _ dir: SIMD3<Float>, _ p: SIMD3<Float>) -> Float { acos(max(-1, min(1, dot(simd_normalize(p - oeil), simd_normalize(dir))))) * 57.3 }
    /// Le petit au centre du viseur, avec les règles du PC (lib/ar-traque.js) : 2,8 m au plus, et 34 cm d'écart au plus.
    static func vise(_ oeil: SIMD3<Float>, _ dir: SIMD3<Float>, _ petits: [(n: Int, p: SIMD3<Float>, traverse: Bool)], visible: (SIMD3<Float>) -> Bool) -> Int? {
        petits.compactMap { q -> (Int, Float)? in
            let d = simd_distance(oeil, q.p), a = angle(oeil, dir, q.p)
            return d > 0.25 && d < 2.8 && a <= max(6, atan(0.34 / d) * 57.3) && (q.traverse || visible(q.p)) ? (q.n, a) : nil
        }.min { $0.1 < $1.1 }?.0
    }
    /// Dans quel sens se tourner, en radians : 0 devant, positif à droite.
    static func cote(_ oeil: SIMD3<Float>, _ dir: SIMD3<Float>, _ p: SIMD3<Float>) -> Float { let q = p - oeil; return atan2(dir.x * q.z - dir.z * q.x, dir.x * q.x + dir.z * q.z) }
}

/// Le plan commun renvoyé par le PC : ce que tous les iPhone ont vu, réuni (vue() dans lib/ar-plan.js).
struct PlanVu: Equatable {
    var l = 0, h = 0, x: Float = 0, z: Float = 0, pas: Float = 0.2, m2: Float = 0, cases: [UInt8] = []
    init() {}
    init(_ j: J) { l = j["l"].i; h = j["h"].i; x = j["x"].f; z = j["z"].f; pas = max(0.05, j["pas"].f); m2 = j["m2"].f; cases = Array(j["c"].s.utf8); if cases.count != l * h { l = 0; h = 0; cases = [] } }
    enum Nature { case inconnu, sol, meuble, mur }
    func nature(_ i: Int) -> (Nature, Float) {
        let c = cases[i]
        if c == 46 { return (.inconnu, 0) }; if c == 95 { return (.sol, 0) }
        return c >= 97 ? (.meuble, Float(c - 97) / 10) : (.mur, Float(c - 65) / 10)
    }
    func en(_ px: Float, _ pz: Float) -> (Nature, Float) { let a = Int(((px - x) / pas).rounded(.down)), b = Int(((pz - z) / pas).rounded(.down)); return a >= 0 && b >= 0 && a < l && b < h ? nature(b * l + a) : (.inconnu, 0) }
    /// Un mur entre deux points ? La même règle que plan.mur sur le PC, qui a déjà bouché les trous du scan.
    func mur(_ a: SIMD2<Float>, _ b: SIMD2<Float>) -> Bool {
        let d = simd_distance(a, b); guard d > 0.5 else { return false }
        return stride(from: Float(0.25), through: d - 0.25, by: 0.05).contains { let q = a + (b - a) * ($0 / d); return en(q.x, q.y).0 == .mur }
    }
    /// Un mur à moins de `r` mètres ?
    func frole(_ p: SIMD2<Float>, _ r: Float) -> Bool { stride(from: -r, through: r, by: pas).contains { x in stride(from: -r, through: r, by: pas).contains { en(p.x + x, p.y + $0).0 == .mur } } }
    func centre(_ i: Int) -> SIMD2<Float> { SIMD2(x + (Float(i % l) + 0.5) * pas, z + (Float(i / l) + 0.5) * pas) }
}

/// Entre deux images du PC (dix par seconde), on glisse. Un grand saut n'est pas un déplacement.
struct Suivi {
    var p = SIMD3<Float>.zero, vitesse: Float = 0, cap: Float = 0, vu = false
    mutating func vers(_ c: SIMD3<Float>, _ dt: Float) {
        guard vu, simd_distance(p, c) < 1.6 else { p = c; vu = true; vitesse = 0; return }
        let q = p + (c - p) * min(1, dt * 9), d = q - p, v = dt > 0 ? simd_length(SIMD2(d.x, d.z)) / dt : 0
        vitesse += (v - vitesse) * min(1, dt * 8); if v > 0.12 { cap = atan2(d.x, d.z) }; p = q
    }
}
