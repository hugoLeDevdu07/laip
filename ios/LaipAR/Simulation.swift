#if targetEnvironment(simulator)
import RealityKit
import UIKit

/// Le simulateur n'a ni caméra ni lidar. Il joue pourtant de vraies parties avec le PC, dans un salon imaginaire :
/// c'est l'essai automatique de tout ce qui n'est pas la caméra (.github/workflows/ios.yml). Absent de l'application installée.
@MainActor struct Simulation {
    private(set) var oeil = SIMD3<Float>(0, 1.45, 4.6), regard = SIMD3<Float>(0, -0.2, -1)
    let camera = PerspectiveCamera()
    /// Ce que la scène veut montrer : le Titan qui se dresse.
    var aVoir: SIMD3<Float>?
    private let piece = Entity()
    private var cases: [UInt8] = [], etape = 0

    mutating func installer(_ v: ARView, _ racine: AnchorEntity) {
        v.environment.background = .color(UIColor(red: 0.13, green: 0.15, blue: 0.17, alpha: 1)); camera.camera.fieldOfViewInDegrees = 62
        let l = DirectionalLight(); l.light.intensity = 1500; l.look(at: .zero, from: [1.5, 4, 3], relativeTo: nil); let l2 = DirectionalLight(); l2.light.intensity = 400; l2.look(at: .zero, from: [-3, 2, -2], relativeTo: nil)
        for e in [camera, l, l2, piece] as [Entity] { racine.addChild(e) }
    }
    /// Le même salon que Plan.temoin() sur le PC.
    static func salon() -> PlanPiece.Morceau {
        var m: PlanPiece.Morceau = [:]
        func bloc(_ x: Float, _ z: Float, _ l: Float, _ h: Float, _ y: Float) { var a = x + 0.1; while a < x + l { var b = z + 0.1; while b < z + h { if let i = PlanPiece.numero(a, b) { m[i] = SIMD2(y, 1) }; b += 0.2 }; a += 0.2 } }
        bloc(-3.2, -0.2, 6.4, 5.6, 2); bloc(-3, 0, 6, 5.2, 0); bloc(-0.8, 0, 1.6, 0.4, 0.5); bloc(-1.2, 3.4, 2.2, 0.8, 0.8); bloc(-0.6, 2, 1.2, 0.6, 0.4); bloc(2.2, 3, 0.8, 1.6, 0.9); bloc(-3, 1.6, 0.4, 1.4, 1.9); bloc(1.8, 0.4, 0.6, 0.6, 1); bloc(-3, 4.4, 0.8, 0.8, 0.7)
        return m
    }
    mutating func bouger(_ c: Contexte, _ plan: PlanVu) {
        if plan.cases != cases { cases = plan.cases; meubler(plan) }
        let but = aVoir.map { (p: $0, d: Float(2.6)) } ?? cible(c), a = SIMD2(but.p.x - oeil.x, but.p.z - oeil.z), d = simd_length(a)
        if d > but.d { let v = a / d * 0.55 * c.dt, q = oeil + [v.x, 0, v.y]; if plan.en(q.x, q.z).0 != .mur { oeil = q } } else if d < but.d - 0.5, d > 0.01 { let v = a / d * 0.3 * c.dt, q = oeil - [v.x, 0, v.y]; if plan.en(q.x, q.z).0 == .sol { oeil = q } }
        let vers = simd_normalize(but.p - oeil), u = min(1, c.dt * 2.5); regard = simd_normalize(regard + (vers - regard) * u); camera.look(at: oeil + regard, from: oeil, relativeTo: nil)
    }
    private func cible(_ c: Contexte) -> (p: SIMD3<Float>, d: Float) {
        let T = c.trame, M = c.salon["monde"], tour: (SIMD3<Float>, Float) = (SIMD3(2 * sin(c.t * 0.25), 0.4, 2.4 + 1.5 * cos(c.t * 0.25)), 1); guard !T.nul else { return tour }
        switch c.salon["jeu"].s {
        case "traque":
            let b = T["b"]; if b[2].i == 3 || b[2].i == 2 && M["chasseurs"][b[3].i].id == c.moi { return ([b[0].f / 100, 0.5, b[1].f / 100], 1.4) }
            let o = T["o"]; if !o.nul { return ([o[0].f / 100, 0.15, o[1].f / 100], 1.7) }
            return T["p"].l.compactMap { p -> SIMD3<Float>? in let x = p[0].f / 100, z = p[1].f / 100; return p[0].i < -5000 || c.plan.en(x, z).0 == .meuble && !p[3].b ? nil : [x, 0.15, z] }.min { simd_distance($0, c.oeil) < simd_distance($1, c.oeil) }.map { ($0, 1.7) } ?? tour
        case "minuscules":
            // Toutes les vingt secondes, il admire son village, puis un Minuscule : les images de l'essai montrent aussi ce petit monde.
            let l = T["l"], quand = (M["duree"].f - T["t"].f).truncatingRemainder(dividingBy: 20), k = M["geants"].l.first { $0[0].id == c.moi }?[1].i ?? 0
            if quand < 5 { let n = M["nids"][k]; return ([n[0].f / 100, 0.15, n[1].f / 100], 1.3) }; if quand < 9, let p = T["p"].l.max(by: { $0[2].i < $1[2].i }) { return ([p[0].f / 100, 0.15, p[1].f / 100], 1.1) }
            if !l.nul { return ([l[0].f / 100, 0.25, l[1].f / 100], 1.5) }
            return T["e"].l.map { SIMD3<Float>($0[1].f / 100, $0[2].f / 100, $0[3].f / 100) }.min { simd_distance($0, c.oeil) < simd_distance($1, c.oeil) }.map { ($0, 1.5) } ?? tour
        case "tresor":
            if M["moi"].s == "cache", T["e"].i == 0 { return T["n"].i == 0 ? ([1.2, 0, 1.6], 1.2) : ([-1.6, 0, 3], 1.2) }
            return T["x"].l.first.map { ([$0[0].f / 100, $0[1].f / 100 + 0.12, $0[2].f / 100], 0.8) } ?? piste(T, c) ?? tour
        default:
            guard let k = M["marcheurs"].l.firstIndex(where: { $0.id == c.moi }), let q = T["w"][k][6].l.first(where: { $0[2].i == T["g"].i % 3 }) else { return tour }
            let p = SIMD3(q[0].f / 100, Float(0), q[1].f / 100); return T["e"].i == 0 ? (p, 1.8) : (p + (T["e"].i == 2 ? SIMD3(0, 0, 0) : .zero), 0.12)
        }
    }
    /// Un parchemin, puis la direction qu'il donne : l'iPhone simulé cherche comme un joueur.
    private func piste(_ T: J, _ c: Contexte) -> (SIMD3<Float>, Float)? {
        if let d = T["d"].l.last { let a = d[2].f / 57.3, r = 0.8 + 0.3 * min(12, d[3].f / 10), x = d[0].f / 100 + sin(a) * r, z = d[1].f / 100 + cos(a) * r; if d[3].f < 120, c.plan.en(x, z).0 != .inconnu { return ([x, 0.2, z], 0.7) } }
        return T["i"].l.map { SIMD3($0[0].f / 100, 0.5, $0[1].f / 100) }.min { simd_distance($0, c.oeil) < simd_distance($1, c.oeil) }.map { ($0, 0.5) }
    }
    private func meubler(_ plan: PlanVu) {
        piece.children.removeAll(); let bois = Formes.matiere(UIColor(red: 0.62, green: 0.5, blue: 0.38, alpha: 1), rugueux: 0.8), tissu = Formes.matiere(UIColor(red: 0.35, green: 0.42, blue: 0.5, alpha: 1), rugueux: 0.95), mur = Formes.matiere(UIColor(red: 0.78, green: 0.76, blue: 0.7, alpha: 1), rugueux: 1)
        for i in plan.cases.indices { let (n, h) = plan.nature(i), c = plan.centre(i); if n == .inconnu { continue }
            piece.addChild(Formes.objet(.generateBox(size: [plan.pas, 0.02, plan.pas]), bois, [c.x, -0.011, c.y])); if n != .sol { piece.addChild(Formes.objet(.generateBox(size: [plan.pas, h, plan.pas]), n == .mur ? mur : tissu, [c.x, h / 2, c.y])) } }
    }
}
#endif
