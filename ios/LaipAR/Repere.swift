import simd

/// Le repère commun à tous les iPhone : l'origine est au sol, sous le centre de l'image affichée par la télé.
/// x vers la droite quand on regarde la télé, y vers le haut, z vers la pièce. Tout le monde y range ses positions, en mètres.
struct Repere: Equatable {
    var origine: SIMD3<Float>   // le centre de l'image, dans le monde d'ARKit ; la hauteur est remplacée par celle du sol
    var lacet: Float            // l'orientation autour de la verticale
    var sol: Float              // la hauteur du sol dans le monde d'ARKit

    /// L'ancre d'une image : x va vers sa droite, y sort de l'image, z va vers son bas. La droite est horizontale,
    /// que l'image soit debout sur une télé ou à plat sur une table : c'est elle qui donne l'orientation.
    init?(image m: simd_float4x4, sol: Float) {
        let droite = SIMD2(m.columns.0.x, m.columns.0.z)
        guard simd_length(droite) > 0.5 else { return nil } // image trop penchée : on attend mieux
        origine = SIMD3(m.columns.3.x, m.columns.3.y, m.columns.3.z); lacet = atan2(-droite.y, droite.x); self.sol = sol
    }

    /// Du repère commun vers le monde d'ARKit.
    var matrice: simd_float4x4 {
        let c = cos(lacet), s = sin(lacet)
        return simd_float4x4(SIMD4(c, 0, -s, 0), SIMD4(0, 1, 0, 0), SIMD4(s, 0, c, 0), SIMD4(origine.x, sol, origine.z, 1))
    }
    func versCommun(_ p: SIMD3<Float>) -> SIMD3<Float> { let q = matrice.inverse * SIMD4(p, 1); return SIMD3(q.x, q.y, q.z) }
    func versMonde(_ p: SIMD3<Float>) -> SIMD3<Float> { let q = matrice * SIMD4(p, 1); return SIMD3(q.x, q.y, q.z) }
    func directionCommune(_ d: SIMD3<Float>) -> SIMD3<Float> { let q = matrice.inverse * SIMD4(d, 0); return SIMD3(q.x, q.y, q.z) }

    static func ecart(_ a: Float, _ b: Float) -> Float { atan2(sin(b - a), cos(b - a)) }
    /// Une nouvelle mesure corrige l'ancienne en douceur. Un grand écart, c'est qu'ARKit s'était perdu : on repart de la nouvelle.
    func corrige(par n: Repere, force: Float = 0.12) -> Repere {
        var r = self
        let loin = simd_distance(origine, n.origine) > 0.3 || abs(Repere.ecart(lacet, n.lacet)) > 0.12, k: Float = loin ? 1 : force
        r.origine += (n.origine - origine) * k; r.lacet += Repere.ecart(lacet, n.lacet) * k; r.sol = n.sol
        return r
    }
}
