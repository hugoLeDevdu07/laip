import RealityKit
import UIKit

@MainActor final class SceneLave: SceneDeJeu {
    let racine = Entity()
    private let m: Modele, monde: Monde, eclats = Eclats(), sol = ModelEntity(), croute = ModelEntity(), nuages = [ModelEntity(), ModelEntity()], titan = Titan(), meteores = [Meteore(), Meteore(), Meteore()], onde = Formes.objet(Formes.tour([[0.5, 0], [0.46, 0.02], [0.42, 0]], cotes: 48), Formes.voile(Formes.beurre, 0.7))
    private var bulles: [(e: ModelEntity, t: Float, r: Float)] = [], cases: [UInt8] = [], refaire: Float = 0, vague = -1, etape = -1, pierres: [(e: Entity, texte: Entity?, grave: Entity?, halo: ModelEntity?, v: Int, moi: Bool, saute: Bool)] = [], sous = -1, valide = false, tic = 0, feuA: Float = 0, niveau: Float = -0.15, voile: Float = 0, matiere = UnlitMaterial(), matiereCroute = UnlitMaterial(), matiereBrume = UnlitMaterial(), brume: Float = 0, sorte = "", impacts: [(t: Float, i: Int)] = [], ondeT: Float = 9, braises: [(e: ModelEntity, t: Float, d: SIMD3<Float>)] = []
    init(_ m: Modele, _ monde: Monde) {
        self.m = m; self.monde = monde; racine.addChild(sol); racine.addChild(eclats.racine)
        for e in [croute, nuages[0], nuages[1], titan.racine, onde] + meteores.map(\.racine) { racine.addChild(e) }; croute.position.y = 0.012; onde.isEnabled = false
        guard let c = SceneLave.couches else { matiere.color = .init(tint: Formes.corail); return }; matiere.color = .init(tint: .white, texture: .init(c.lave)); matiereCroute.color = .init(tint: .white, texture: .init(c.croute)); matiereBrume.color = .init(tint: .white, texture: .init(c.brume))
    }
    /// Un bruit doux qui se répète sans couture : des hauteurs au hasard sur une grille, lissées, à plusieurs échelles.
    private static func bruit(_ n: Int, graine: UInt64, mailles: Int, octaves: Int) -> [Float] {
        var s = [Float](repeating: 0, count: n * n), force: Float = 0.5, m = mailles, g = graine
        for _ in 0..<octaves {
            let h = (0..<(m * m)).map { _ -> Float in g = (g &* 48271) % 2147483647; return Float(Double(g) / 2147483647) }
            for y in 0..<n { let v = Float(y) * Float(m) / Float(n), j = Int(v), b = v - Float(j), kb = b * b * (3 - 2 * b), l0 = j * m, l1 = ((j + 1) % m) * m
                for x in 0..<n { let u = Float(x) * Float(m) / Float(n), i = Int(u), a = u - Float(i), ka = a * a * (3 - 2 * a), i1 = (i + 1) % m, p = h[l0 + i] + (h[l0 + i1] - h[l0 + i]) * ka, q = h[l1 + i] + (h[l1 + i1] - h[l1 + i]) * ka; s[y * n + x] += (p + (q - p) * kb) * force } }
            force *= 0.5; m *= 2
        }
        return s
    }
    private static func image(_ n: Int, _ couleur: (Int) -> SIMD4<Float>) -> TextureResource? {
        var p = [UInt8](repeating: 255, count: n * n * 4)
        for i in 0..<(n * n) { let c = couleur(i); for k in 0..<4 { p[i * 4 + k] = UInt8(max(0, min(255, c[k] * (k < 3 ? c.w : 1) * 255))) } }
        return CGDataProvider(data: Data(p) as CFData).flatMap { CGImage(width: n, height: n, bitsPerComponent: 8, bitsPerPixel: 32, bytesPerRow: n * 4, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGBitmapInfo(rawValue: CGImageAlphaInfo.premultipliedLast.rawValue), provider: $0, decode: nil, shouldInterpolate: true, intent: .defaultIntent) }.flatMap { try? TextureResource.generate(from: $0, options: .init(semantic: .color)) }
    }
    /// Trois couches : la roche en fusion et ses veines, une croûte de basalte qui dérive plus lentement, et la brume. Calculées une seule fois.
    private static var couches: (lave: TextureResource, croute: TextureResource, brume: TextureResource)? = {
        let n = 256, a = bruit(n, graine: 77, mailles: 4, octaves: 5), b = bruit(n, graine: 911, mailles: 5, octaves: 5)
        func douce(_ x: Float, _ d: Float, _ f: Float) -> Float { let u = max(0, min(1, (x - d) / (f - d))); return u * u * (3 - 2 * u) }
        let lave = image(n) { i in let veine = 1 - min(1, abs(a[i] - 0.485) * 9), f = min(1, 0.3 + 0.55 * douce(b[i], 0.3, 0.65) + 0.6 * veine * veine); return SIMD4(min(1, 0.25 + f * 1.05), 0.03 + 0.8 * f * f * f, 0.02 + 0.32 * pow(f, 6), 1) }
        let croute = image(n) { i in let k = douce(b[i], 0.5, 0.56), bord = 1 - douce(b[i], 0.52, 0.6); return SIMD4(0.1 + 0.55 * bord + 0.1 * a[i], 0.06 + 0.1 * bord + 0.08 * a[i], 0.06 + 0.07 * a[i], k) }
        let brume = image(n) { i in SIMD4(0.93, 0.9, 0.88, douce(a[i], 0.28, 0.72) * 0.8) }
        return lave.flatMap { l in croute.flatMap { c in brume.map { (l, c, $0) } } }
    }()
    /// Le sol commun à tous. Avec le lidar, la lave passe aussi sous les meubles : le vrai canapé la cache.
    private func couler(_ plan: PlanVu) {
        var p: [SIMD3<Float>] = [], t: [UInt32] = [], uv: [SIMD2<Float>] = []
        for i in plan.cases.indices { let k = plan.nature(i).0; guard k == .sol || k == .meuble && monde.lidar else { continue }; let c = plan.centre(i), d = plan.pas / 2, n = UInt32(p.count)
            for (a, b): (Float, Float) in [(-1, -1), (-1, 1), (1, 1), (1, -1)] { let q = SIMD3(c.x + a * d, 0, c.y + b * d); p.append(q); uv.append(SIMD2(q.x, q.z) / 1.6) }; t += [n, n + 1, n + 2, n, n + 2, n + 3] }
        if !t.isEmpty, let g = Formes.maille(p, t, uv: uv) { sol.model = ModelComponent(mesh: g, materials: [matiere]); croute.model = ModelComponent(mesh: g, materials: [matiereCroute]); for n in nuages { n.model = ModelComponent(mesh: g, materials: [matiereBrume]) } }
    }
    func vivre(_ c: Contexte) {
        let M = c.salon["monde"], T = c.trame; guard !T.nul else { return }
        if c.plan.cases != cases, c.t > refaire { cases = c.plan.cases; refaire = c.t + 4; couler(c.plan) }
        etape = T["e"].i; if T["g"].i != vague, etape != 2 { vague = T["g"].i; semer(M, T, c) }
        if etape == 0 { for i in pierres.indices { pierres[i].saute = true } }; poserPied(T, c)
        // Pendant la marche la lave reste transparente, pour voir où l'on met les pieds. Elle ne devient épaisse que lorsque tout le monde s'est arrêté.
        let voulu: (Float, Float) = etape == 2 ? (0.075, 0.82) : etape == 1 ? (0.045, 0.5) : (0.03, 0.26); niveau += (voulu.0 - niveau) * min(1, c.dt * 3); voile += (voulu.1 - voile) * min(1, c.dt * 3)
        sol.position.y = niveau + 0.006 * sin(c.t * 1.7); matiere.blending = .transparent(opacity: .init(floatLiteral: voile)); if #available(iOS 18.0, *) { matiere.textureCoordinateTransform = .init(offset: [sin(c.t * 0.13) * 0.4, c.t * 0.035]) }; if sol.model != nil { sol.model!.materials = [matiere] }
        matiereCroute.blending = .transparent(opacity: .init(floatLiteral: min(1, voile * 1.15))); if #available(iOS 18.0, *) { matiereCroute.textureCoordinateTransform = .init(offset: [sin(c.t * 0.07) * 0.25 + 0.3, c.t * 0.016]) }; croute.isEnabled = etape > 0; croute.position.y = sol.position.y + 0.01; if croute.model != nil { croute.model!.materials = [matiereCroute] }
        for i in pierres.indices {
            let p = pierres[i], q = place(i, T); if etape == 1, let q { p.e.position.x += (q.x - p.e.position.x) * min(1, c.dt * 8); p.e.position.z += (q.y - p.e.position.z) * min(1, c.dt * 8) }; let but: Float = p.saute ? -0.4 : 0.03; p.e.position.y += (but + 0.008 * sin(c.t * 1.4 + Float(i)) - p.e.position.y) * min(1, c.dt * (p.saute ? 5 : 3))
            if let x = p.texte { let d = SIMD2(c.oeil.x - p.e.position.x, c.oeil.z - p.e.position.z); let lit = sorte != "brume" || etape == 2 || simd_length(d) < 1.15; p.grave?.isEnabled = lit; x.isEnabled = simd_length(d) > (sorte == "brume" ? 0.7 : 1) && lit && !p.saute; x.orientation = simd_quatf(angle: atan2(d.x, d.y), axis: [0, 1, 0]); x.position.y = 0.34 + 0.02 * sin(c.t * 2.2 + Float(i)) }
        }
        habiller(T, c); bouillir(c); eclats.vivre(c.dt)
    }
    /// La pierre sous ses pieds s'allume, et devient verte une fois validée d'une tape. Les trois dernières secondes s'entendent.
    private func poserPied(_ T: J, _ c: Contexte) {
        let M = c.salon["monde"], r = M["rayon"].f, ici = etape == 1 ? pierres.firstIndex { $0.moi && simd_distance(SIMD2($0.e.position.x, $0.e.position.z), SIMD2(c.oeil.x, c.oeil.z)) < r } ?? -1 : -1
        let ancre = M["marcheurs"].l.firstIndex { $0.id == c.moi }.map { T["w"][$0][8] } ?? J(nil), ok = ici >= 0 && !ancre.nul && ancre.i == pierres[ici].v
        if ici != sous { sous = ici; if ici >= 0 { m.sons.jouer(.bois, volume: 0.7); m.sons.toucher(1) } }
        if ok != valide { valide = ok; if ok { m.sons.jouer(.cale); m.sons.prevenir(.success) } }
        for i in pierres.indices { guard let h = pierres[i].halo else { continue }; h.isEnabled = i == ici; if i == ici { h.scale = [1, (ok ? 1.5 : 1) + 0.15 * sin(c.t * 7), 1]; h.model?.materials = [Formes.voile(ok ? Formes.menthe : Formes.beurre, ok ? 0.6 : 0.4)] } }
        let s = etape == 1 ? Int(T["t"].f.rounded(.up)) : 0; if s != tic { tic = s; if s > 0, s <= 3 { m.sons.jouer(.bip); m.sons.toucher(1) } }
        if m.feu > 0, c.t - feuA > 9 { m.feu = 0 }
    }
    /// Où le PC met la pierre numéro `i` : elle glisse pendant une dérive.
    private func place(_ i: Int, _ T: J) -> SIMD2<Float>? { var n = 0; for w in T["w"].l { let l = w[6].l; if i < n + l.count { return SIMD2(l[i - n][0].f / 100, l[i - n][1].f / 100) }; n += l.count }; return nil }
    /// Ce qui fait le décor d'une vague : la brume, les braises, le Titan, les rochers qui tombent, et la lumière de l'écran.
    private func habiller(_ T: J, _ c: Contexte) {
        if T["k"].s != sorte || etape == 1 && !titan.debout && T["k"].s == "titan" { sorte = T["k"].s; if sorte == "titan" { dresser(c) } else { titan.debout = false } }
        titan.vivre(c.t, c.dt, regarde: c.oeil); let cote = aVoir.map { Regard.cote(c.oeil, c.regard, $0) }.flatMap { abs($0) > 0.45 ? $0 : nil }; if m.fleche != cote { m.fleche = cote }; for x in meteores { x.vivre(c.dt) }
        for k in impacts.indices.reversed() where c.t >= impacts[k].t { let i = impacts[k].i; impacts.remove(at: k); guard i < pierres.count else { continue }; pierres[i].saute = true; let p = pierres[i].e.position + [0, 0.15, 0]; eclats.lancer(p, [Formes.corail, Formes.beurre, UIColor(red: 0.3, green: 0.1, blue: 0.08, alpha: 1)], nombre: pierres[i].moi ? 54 : 20, force: 3.2, lueur: 2.6); if pierres[i].moi { m.sons.jouer(.lave, ici: monde.versMonde(p)); m.sons.cogner(); onde.position = p; ondeT = 0 } }
        ondeT += c.dt; onde.isEnabled = ondeT < 0.7; if onde.isEnabled { let g = 0.5 + ondeT * 5; onde.scale = [g, 1, g]; onde.model?.materials = [Formes.voile(Formes.beurre, 0.7 * (1 - ondeT / 0.7))] }
        brume += ((sorte == "brume" && etape < 2 ? 1 : 0) - brume) * min(1, c.dt * 1.6)
        for (k, n) in nuages.enumerated() { n.isEnabled = brume > 0.02; guard n.isEnabled, n.model != nil else { continue }; n.position.y = 0.16 + 0.17 * Float(k); matiereBrume.blending = .transparent(opacity: .init(floatLiteral: 0.62 * brume)); if #available(iOS 18.0, *) { matiereBrume.textureCoordinateTransform = .init(offset: [c.t * (k == 0 ? 0.03 : -0.022), Float(k) * 0.4 + c.t * 0.012], scale: [0.6, 0.6]) }; n.model!.materials = [matiereBrume] }
        // Des braises montent tout autour. Plus nombreuses quand la lave s'épaissit.
        if braises.isEmpty { let g = MeshResource.generateBox(size: 0.012), x = [Formes.matiere(Formes.beurre, lueur: 3), Formes.matiere(Formes.corail, lueur: 3)]; for k in 0..<36 { let e = Formes.objet(g, x[k % 2]); e.isEnabled = false; racine.addChild(e); braises.append((e, Float(k) * -0.1, .zero)) } }
        for i in braises.indices { braises[i].t += c.dt; let u = braises[i].t / 2.6; if u >= 1 { let a = Float.random(in: 0...(2 * .pi)), d = Float.random(in: 0.5...2.6); braises[i].t = -Float.random(in: 0...(etape == 2 ? 0.2 : 1.6)); braises[i].d = [c.oeil.x + cos(a) * d, 0.03, c.oeil.z + sin(a) * d]; if c.plan.en(braises[i].d.x, braises[i].d.z).0 != .sol { braises[i].d.y = -9 } }
            let e = braises[i].e; e.isEnabled = u > 0 && braises[i].d.y > -1 && braises[i].d != .zero; if e.isEnabled { e.position = braises[i].d + [0.09 * sin(c.t * 2 + Float(i)), u * 1.5, 0.09 * cos(c.t * 1.7 + Float(i))]; e.scale = .init(repeating: 1.4 * (1 - u)) } }
        monde.lumiere = .init(halo: etape == 2 ? 1.25 : 0.85, chaleur: etape == 2 ? 1 : etape == 1 ? 0.45 : 0.2, bord: [1, 0.22, 0.05, max(m.feu * 0.45, etape == 2 ? 0.14 : 0)])
    }
    /// Le Titan pendant qu'il sort du sol : s'il est derrière soi, une flèche le montre.
    var aVoir: SIMD3<Float>? { titan.debout && etape == 1 && titan.age < 4.5 ? titan.racine.position + [0, 1.1, 0] : nil }
    /// Il se dresse devant le joueur, à deux ou trois mètres, loin des pierres. Dans une petite pièce, au plus loin.
    private func dresser(_ c: Contexte) {
        guard !titan.debout else { return }; let vers = simd_normalize(SIMD2(c.regard.x, c.regard.z) + SIMD2(0.001, 0)); var mieux: (Float, SIMD2<Float>)?
        for i in stride(from: 0, to: c.plan.cases.count, by: 3) where c.plan.nature(i).0 == .sol { let q = c.plan.centre(i), ici = SIMD2(c.oeil.x, c.oeil.z), d = q - ici, n = simd_length(d); guard n > 1.3, n < 4, !c.plan.frole(q, 0.6), !c.plan.mur(ici, q) else { continue }; let loin = pierres.map { simd_distance(SIMD2($0.e.position.x, $0.e.position.z), q) }.min() ?? 9, note = dot(d / n, vers) * 1.5 - abs(n - 2.4) + min(0.8, loin) * 2; if note > mieux?.0 ?? -99 { mieux = (note, q) } }
        guard let q = mieux?.1 else { return }; titan.racine.position = [q.x, 0, q.y]; titan.debout = true; m.sons.jouer(.grogne, ici: monde.versMonde([q.x, 1, q.y])); m.sons.cogner()
    }
    private func melange(_ a: UIColor, _ b: UIColor, _ k: CGFloat) -> UIColor {
        var x: (CGFloat, CGFloat, CGFloat, CGFloat) = (0, 0, 0, 0), y = x; a.getRed(&x.0, green: &x.1, blue: &x.2, alpha: &x.3); b.getRed(&y.0, green: &y.1, blue: &y.2, alpha: &y.3)
        return UIColor(red: x.0 + (y.0 - x.0) * k, green: x.1 + (y.1 - x.1) * k, blue: x.2 + (y.2 - x.2) * k, alpha: 1)
    }
    /// Des bulles gonflent et crèvent autour de soi, jamais sous une pierre.
    private func bouillir(_ c: Contexte) {
        if bulles.isEmpty { let m = Formes.matiere(UIColor(red: 1, green: 0.42, blue: 0.12, alpha: 1), rugueux: 0.35, lueur: 1.4), g = MeshResource.generateSphere(radius: 0.07); for k in 0..<16 { let e = Formes.objet(g, m); e.isEnabled = false; racine.addChild(e); bulles.append((e, Float(k) * 0.23, 0)) } }
        for i in bulles.indices {
            bulles[i].t += c.dt; let u = bulles[i].t / 1.7
            if u >= 1 {
                bulles[i].t = 0; let a = Float.random(in: 0...(2 * .pi)), d = Float.random(in: 0.6...2.8), x = c.oeil.x + cos(a) * d, z = c.oeil.z + sin(a) * d; bulles[i].t = -Float.random(in: 0...1); bulles[i].r = Float.random(in: 0.5...1.2)
                let ok = c.plan.en(x, z).0 == .sol && pierres.allSatisfy { simd_distance(SIMD2($0.e.position.x, $0.e.position.z), SIMD2(x, z)) > 0.5 }; bulles[i].e.position = [x, 0, z]; bulles[i].r *= ok ? 1 : 0
            }
            let e = bulles[i].e; e.isEnabled = u > 0 && u < 1 && bulles[i].r > 0; if e.isEnabled { let g = bulles[i].r * (u < 0.85 ? sin(u / 0.85 * .pi / 2) : 1.15); e.scale = [g, g * (u < 0.85 ? 0.75 : 0.75 * (1 - u) / 0.15), g]; e.position.y = sol.position.y }
        }
    }
    private func semer(_ M: J, _ T: J, _ c: Contexte) {
        for p in pierres { p.e.removeFromParent() }; pierres = []; impacts = []; let r = M["rayon"].f * 0.9
        for (k, w) in T["w"].l.enumerated() { let moi = M["marcheurs"][k].id == c.moi; for q in w[6].l {
            let v = q[2].i, e = Entity(), teinte = moi ? Formes.pierres[v % 3] : UIColor(white: 0.32, alpha: 1); e.position = [q[0].f / 100, -0.3, q[1].f / 100]
            let roche = moi ? melange(teinte, UIColor(red: 0.36, green: 0.36, blue: 0.38, alpha: 1), 0.45) : UIColor(white: 0.26, alpha: 1)
            e.addChild(Formes.objet(Formes.dalle(r, 0.065, graine: vague * 40 + k * 3 + v + 1), Formes.matiere(roche, rugueux: 0.95)))
            if moi { e.addChild(Formes.objet(Formes.tour([[r * 0.72, 0.064], [r * 0.71, 0.071], [r * 0.64, 0.071], [r * 0.63, 0.064]], cotes: 40), Formes.matiere(teinte, rugueux: 0.4, lueur: 0.9))) }
            // Des fissures, et la valeur gravée : on la lit encore quand on est debout dessus.
            for f in 0..<5 { let a = Float(f) * 1.256 + Float(k + v), u = Float((f * 7 + v * 3) % 5) / 5, l = r * (0.24 + 0.16 * u), x = Formes.objet(.generateBox(size: [0.012, 0.004, l], cornerRadius: 0.002), Formes.matiere(UIColor(red: 0.2, green: 0.2, blue: 0.23, alpha: 1), rugueux: 1), [sin(a) * (r * 0.84 - l / 2), 0.063, cos(a) * (r * 0.84 - l / 2)]); x.orientation = simd_quatf(angle: a + 0.25 * (u - 0.5), axis: [0, 1, 0]); e.addChild(x) }
            var grave: Entity?; if moi { let g = Entity(); g.addChild(Formes.texte(String(M["valeurs"][v].i), 0.26, Formes.os)); g.position.y = 0.066; g.orientation = simd_quatf(angle: atan2(c.oeil.x - e.position.x, c.oeil.z - e.position.z), axis: [0, 1, 0]) * simd_quatf(angle: -.pi / 2, axis: [1, 0, 0]); e.addChild(g); grave = g }
            var t: Entity?; if moi { let x = Entity(); x.addChild(Formes.texte(String(M["valeurs"][v].i), 0.26, teinte)); e.addChild(x); t = x }
            var h: ModelEntity?; if moi { let R = r * 1.06, x = Formes.objet(Formes.tour([[R, 0], [R, 0.24], [R - 0.012, 0.24], [R - 0.012, 0]], cotes: 40), Formes.voile(Formes.beurre, 0.4)); x.isEnabled = false; e.addChild(x); h = x }
            racine.addChild(e); pierres.append((e, t, grave, h, v, moi, false))
        } }
    }
    func evenement(_ e: J, _ c: Contexte) {
        switch e[0].s {
        case "visee": m.sons.jouer(.bois); m.sons.toucher()
        case "marche": m.sons.jouer(.gong); m.sons.cogner(); m.dire(["brume": "La brume ! Approche pour lire", "derive": "Elles dérivent !", "double": "Tout compte double !", "titan": "LE TITAN ! Tout compte triple"][c.trame["k"].s] ?? "Choisis ta pierre !")
        case "lave":
            // Un rocher part de la main du Titan, ou du ciel, et tombe sur la pierre condamnée. L'explosion suit, à l'impact.
            m.sons.jouer(.lave, volume: 0.6); var n = 0, libres = meteores; if titan.debout { titan.lancer() }
            for w in c.trame["w"].l { let saute = w[7][2].i; for _ in w[6].l { defer { n += 1 }; guard n < pierres.count, !w[7].nul, pierres[n].v == saute else { continue }; let p = pierres[n].e.position; if let x = libres.popLast() { x.tomber(titan.debout ? titan.main : p + [1.1, 2.1, -0.9], p) }; impacts.append((c.t + Meteore.duree, n)) } }
        case "res" where e[1].id == c.moi:
            let q = e[2].s; if q == "sec" { m.sons.jouer(.bravo); m.sons.prevenir(.success); m.dire("Au sec ! +\(e[3].i)") } else if q != "absent" { m.sons.prevenir(.error); m.dire(q == "brule" ? "Ta pierre a sauté !" : q == "court" ? "Tu as couru : 0" : "Les pieds dans la lave !", bien: false); if q != "court" { m.feu = 1; feuA = c.t } }
        case "court" where e[1].id == c.moi: monde.prevenir("Trop vite : cette vague ne compte plus", 2.5)
        default: break
        }
    }
}
