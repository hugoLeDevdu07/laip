import ARKit
import AVFoundation
import Combine
import CoreMotion
import Metal
import RealityKit
import UIKit

/// Ce qu'une scène reçoit à chaque image. Tout est dans le repère commun, en mètres.
struct Contexte {
    var t: Float, dt: Float, salon: J, trame: J, moi: String, plan: PlanVu
    var oeil: SIMD3<Float>, regard: SIMD3<Float>
}
@MainActor protocol SceneDeJeu: AnyObject {
    var racine: Entity { get }
    func vivre(_ c: Contexte)
    func evenement(_ e: J, _ c: Contexte)
}

/// La caméra, le repère commun, le scan de la pièce, et la scène du jeu en cours.
/// Rien de ce que voit la caméra ne sort du téléphone : le PC ne reçoit qu'une position et un plan en cases de 20 cm.
@MainActor final class Monde {
    private unowned let m: Modele
    /// La vue du jeu ouvert, ou rien. C'est toujours `uneVue` : ouvrir une deuxième ARView pendant que la première se ferme donnait parfois un jeu invisible.
    private(set) var vue: ARView?
    private var uneVue: ARView?, cadre: UIView?
    private var racine = AnchorEntity(world: matrix_identity_float4x4)
    private var abonnement: Cancellable?, scene: SceneDeJeu?, sceneDe = "", temps: Float = 0
    private(set) var repere: Repere?
    private var visee = Visee(), solY: Float?, piece = PlanPiece(), planVu = PlanVu(), planBrut = "", salonDe = ""
    private var oeil = SIMD3<Float>(0, 1.4, 2), regard = SIMD3<Float>(0, 0, -1), numero = 0, tours: [String: Float] = [:]
    private var allures: [(t: Float, p: SIMD3<Float>)] = [], vitesse: Float = 0, alerteFin: Float = 0, suivant = 0, enEnvoi = false, imagePrete = false, chargeImage = false
    private var image: ARReferenceImage?
    let lidar: Bool
    private let rendu = MTLCreateSystemDefaultDevice().flatMap(Rendu.init)
    /// Halo, air chaud et teinte des bords : chaque scène les règle à chaque image.
    var lumiere: Rendu.Reglage { get { rendu?.reglage ?? .init() } set { rendu?.reglage = newValue } }
    #if targetEnvironment(simulator)
    private var simu = Simulation()
    #else
    private let mouvement = CMMotionManager()
    #endif

    init(_ m: Modele) {
        self.m = m
        #if targetEnvironment(simulator)
        lidar = true
        #else
        lidar = ARWorldTrackingConfiguration.supportsSceneReconstruction(.mesh)
        #endif
    }

    // ---------- la vue ----------
    func ouvrirVue() -> UIView {
        // Les objets sont neufs à chaque partie, la vue reste : seul son cadre change.
        detacher(); racine = AnchorEntity(world: matrix_identity_float4x4)
        #if targetEnvironment(simulator)
        simu = Simulation(); let v = uneVue ?? ARView(frame: .zero); simu.installer(v, racine)
        #else
        let v = uneVue ?? ARView(frame: .zero, cameraMode: .ar, automaticallyConfigureSession: false)
        v.renderOptions = [.disableMotionBlur, .disableDepthOfField, .disableHDR]
        mouvement.deviceMotionUpdateInterval = 0.02; mouvement.startDeviceMotionUpdates()
        if let rendu { v.renderCallbacks.postProcess = rendu.rappel() }
        if lidar { v.environment.sceneUnderstanding.options.insert(.occlusion) }
        #endif
        let c = UIView(); v.removeFromSuperview(); v.frame = c.bounds; v.autoresizingMask = [.flexibleWidth, .flexibleHeight]; c.addSubview(v); cadre = c; uneVue = v
        v.scene.addAnchor(racine); vue = v; UIApplication.shared.isIdleTimerDisabled = true; m.sons.demarrer()
        abonnement = v.scene.subscribe(to: SceneEvents.Update.self) { [weak self] e in self?.battre(Float(e.deltaTime)) }
        Task { oublierPiece(); demarrerCamera(); changer() } // pas pendant que SwiftUI dessine
        return c
    }
    /// SwiftUI peut fermer l'ancien cadre après avoir ouvert le nouveau : on ne touche alors à rien.
    func fermerVue(_ c: UIView) { guard c === cadre else { return }; detacher(); uneVue?.removeFromSuperview(); cadre = nil; oublierPiece(); UIApplication.shared.isIdleTimerDisabled = false; m.alerte = nil; m.fleche = nil; m.feu = 0 }
    private func detacher() {
        abonnement?.cancel(); abonnement = nil; scene = nil; sceneDe = ""; image = nil; chargeImage = false; guard let v = vue else { return }
        #if !targetEnvironment(simulator)
        v.session.pause(); mouvement.stopDeviceMotionUpdates()
        #endif
        v.scene.removeAnchor(racine); vue = nil
    }
    private func oublierPiece() { repere = nil; visee.vider(); solY = nil; piece = PlanPiece(); m.calage = Modele.Calage(lidar: lidar) }

    private func demarrerCamera() {
        #if targetEnvironment(simulator)
        m.calage = .init(image: 1, vu: true, sol: true, cale: true, lidar: true)
        #else
        AVCaptureDevice.requestAccess(for: .video) { [weak self] ok in Task { @MainActor in self?.m.calage.camera = ok; if ok { self?.lancer(neuf: true) } } }
        #endif
    }
    #if !targetEnvironment(simulator)
    private func lancer(neuf: Bool) {
        guard let vue, ARWorldTrackingConfiguration.isSupported else { return }
        let c = ARWorldTrackingConfiguration(); c.planeDetection = [.horizontal, .vertical]; c.environmentTexturing = .automatic
        // Le lidar dit aussi ce qu'est chaque facette : un mur vu à moitié reste un mur.
        if lidar { c.sceneReconstruction = ARWorldTrackingConfiguration.supportsSceneReconstruction(.meshWithClassification) ? .meshWithClassification : .mesh }
        // Les vrais gens passent devant les bestioles, et la profondeur dit ce qui est caché.
        var s: ARConfiguration.FrameSemantics = lidar ? [.sceneDepth] : []
        if ARWorldTrackingConfiguration.supportsFrameSemantics(s.union(.personSegmentationWithDepth)) { s.insert(.personSegmentationWithDepth) }
        c.frameSemantics = s
        if let image { c.detectionImages = [image]; c.maximumNumberOfTrackedImages = 1; c.automaticImageScaleEstimationEnabled = true }
        vue.session.run(c, options: neuf ? [.resetTracking, .removeExistingAnchors] : [])
        m.calage.lidar = lidar
    }
    private func chargerImage() {
        guard image == nil, !chargeImage, let base = m.serveur.base else { return }; chargeImage = true
        Task {
            if let (d, _) = try? await URLSession.shared.data(from: base.appendingPathComponent("repere.png")), let i = UIImage(data: d)?.cgImage {
                let r = ARReferenceImage(i, orientation: .up, physicalWidth: 0.35); r.name = "repere"; image = r; lancer(neuf: false)
            } else { try? await Task.sleep(nanoseconds: 2_000_000_000) }
            chargeImage = false
        }
    }
    #endif

    // ---------- à chaque image ----------
    private func tous(_ s: Float, _ quoi: String) -> Bool { if temps - (tours[quoi] ?? -99) < s { return false }; tours[quoi] = temps; return true }
    private func battre(_ dtBrut: Float) {
        let dt = min(0.1, dtBrut); temps += dt; guard let vue else { return }
        #if targetEnvironment(simulator)
        // Personne ne touche l'écran : le simulateur cache ses coffres tout seul, après avoir visé un moment.
        if m.phase == "jeu", m.salon["jeu"].s == "tresor", let k = cachette { if tours["vise"] == nil { tours["vise"] = temps }; if temps - tours["vise"]! > 5 { tours["vise"] = nil; m.agir(["type": "jeu", "v": ["cache": k]]) } }
        if tous(0.45, "doigts") { taper(); if m.trame["f"].b || aClef { geste("cran") } }
        let c = contexte(dt); simu.aVoir = (scene as? SceneLave)?.aVoir; simu.bouger(c, planVu); oeil = simu.oeil; regard = simu.regard; m.sons.ecouter(simu.camera.transformMatrix(relativeTo: nil))
        #else
        // Seul le gyroscope sert, pour la serrure à tourner. Jamais de secousse : elle fait perdre ses repères à la caméra, et le sol se décale.
        chargerImage(); tourner(Float(mouvement.deviceMotion?.rotationRate.z ?? 0), dt)
        if let f = vue.session.currentFrame {
            regarder(f); let w = f.camera.transform; m.sons.ecouter(w)
            if let repere { oeil = repere.versCommun(SIMD3(w.columns.3.x, w.columns.3.y, w.columns.3.z)); regard = repere.directionCommune(-SIMD3(w.columns.2.x, w.columns.2.y, w.columns.2.z)); racine.transform = Transform(matrix: repere.matrice); surveiller(f) }
        }
        #endif
        racine.isEnabled = m.calage.cale
        // Le PC ne nous sait pas calé : premier calage, plan refait par l'hôte, ou envoi perdu. On le redit chaque seconde.
        if m.calage.cale, m.jeuAR, !m.fiche["cale"].b, tous(1, "cale") { piece.toutRenvoyer(); annoncerCalage() }
        if m.phase == "jeu", !m.salon["pause"].b { scene?.vivre(contexte(dt)) }
        if m.calage.cale { if tous(0.1, "position") { envoyerPosition() }; if tous(1, "plan") { envoyerPlan() } }
        if m.alerte != nil, temps > alerteFin { m.alerte = nil }
    }
    private func contexte(_ dt: Float) -> Contexte { Contexte(t: temps, dt: dt, salon: m.salon, trame: m.trame, moi: m.moi, plan: planVu, oeil: oeil, regard: regard) }
    func prevenir(_ t: String, _ s: Float = 1.5) { if m.alerte != t { m.alerte = t; m.sons.prevenir(.warning) }; alerteFin = temps + s }

    // ---------- ce que dit le PC ----------
    func changer() {
        guard vue != nil else { return }; let s = m.salon
        if s["id"].s != salonDe { salonDe = s["id"].s; piece.toutRenvoyer() }
        let b = s["plan"]["c"].s + s["plan"]["x"].id; if s["plan"].nul != planBrut.isEmpty || b != planBrut { if planBrut.isEmpty { piece.toutRenvoyer() }; planBrut = b; planVu = PlanVu(s["plan"]) }
        let veut = ["annonce", "jeu"].contains(m.phase) && m.dansLaPiece ? "\(s["jeu"].s)\(s["manche"].i)" : ""
        if veut != sceneDe {
            sceneDe = veut; scene?.racine.removeFromParent(); scene = nil; m.fleche = nil; m.feu = 0; lumiere = .init()
            if !veut.isEmpty { scene = switch s["jeu"].s { case "traque": SceneTraque(m, self); case "tresor": SceneTresor(m, self); case "minuscules": SceneNuit(m, self); default: SceneLave(m, self) }; racine.addChild(scene!.racine) }
        }
    }
    func razer() { sceneDe = "-"; changer() }
    func evenement(_ e: J) {
        if e[0].s == "attention", e[1].id == m.moi || e[2].id == m.moi { m.sons.cogner(); prevenir("Quelqu’un est tout près de toi", 2.5) }
        scene?.evenement(e, contexte(0))
    }
    func versMonde(_ p: SIMD3<Float>) -> SIMD3<Float> { racine.convert(position: p, to: nil) }

    // ---------- les gestes ----------
    /// Le PC décide toujours : on ne lui envoie un geste que s'il peut servir.
    private func geste(_ g: String) { Task { try? await m.serveur.jouer(["geste": g]) } }
    private var enJeu: Bool { m.phase == "jeu" && m.dansLaPiece && !m.salon["pause"].b }
    private func rang(_ q: String) -> Int? { m.salon["monde"][q].l.firstIndex { $0.id == m.moi || $0[0].id == m.moi } }
    func taper() {
        guard enJeu else { return }; let T = m.trame
        switch m.salon["jeu"].s {
        case "traque": if let k = rang("chasseurs"), T["c"][k][5].i >= 100 || T["c"][k][9].b || T["b"][2].i == 3 { m.sons.toucher(1); geste("tape") }
        case "minuscules": if let k = rang("geants") { let g = T["g"][k]; if g[5].i > 0 { m.sons.toucher(1); geste("tape") } else if g[6].i == 0, !g[7].s.isEmpty, g[7].s != "lune" { m.sons.toucher(1); geste("tape") } }
        case "tresor":
            if m.salon["monde"]["moi"].s == "cache" { if T["e"].i == 1, let p = surface() { m.sons.toucher(); m.sons.jouer(.spectre, volume: 0.5); (scene as? SceneTresor)?.appeler(p); m.agir(["type": "jeu", "v": ["hante": [Double(p.x), Double(p.z)]]]) } }
            else if let k = rang("chercheurs"), T["k"][k][4].i > 0 { m.sons.toucher(1); geste("tape") }
            else if T["f"].b { if serrure != "roue" { m.sons.toucher(1); m.sons.jouer(serrure == "sable" ? .gratte : .bois, volume: 0.6); geste("tape") } }
            else if T["s"].b { m.sons.toucher(1); geste("tape") }
        default:
            if m.feu > 0 { m.sons.toucher(1); m.feu = max(0, m.feu - 0.17); if m.feu < 0.05 { m.feu = 0; m.sons.jouer(.cale); m.dire("Éteint !") } }
            if T["e"].i == 1 { m.sons.toucher(); geste("tape") }
        }
    }

    private var serrure: String { m.salon["monde"]["serrure"].s }
    /// Le téléphone sert-il de clé ? Devant la serrure de la crypte, ou devant la Lune quand un des siens la tient.
    private var aClef: Bool {
        let T = m.trame; if m.salon["jeu"].s == "tresor" { return serrure == "roue" && T["f"].b }; guard m.salon["jeu"].s == "minuscules", let k = rang("geants") else { return false }
        return T["g"][k][7].s == "lune" && T["l"][5 + m.salon["monde"]["geants"][k][1].i].b
    }
    /// Le doigt sent chaque cran.
    private func tourner(_ vitesse: Float, _ dt: Float) {
        guard enJeu, aClef else { if m.roue != Roue() { m.roue = Roue() }; return }
        var r = m.roue; let avant = r.dessus, saute = r.tourner(vitesse, dt); if saute { m.sons.cogner(); m.sons.jouer(.bois); geste("cran") } else if r.dessus != avant { m.sons.toucher(0.6) }; m.roue = r
    }

    // ---------- ce que l'on envoie ----------
    private func annoncerCalage() { Task { try? await m.serveur.jouer(["cale": true, "lidar": lidar, "gestes": true, "serrures": true, "minuscules": true]) } }
    private func envoyerPosition() {
        guard m.jeuAR, ["calage", "annonce", "jeu"].contains(m.phase) else { return }; numero += 1
        let a = [oeil.x, oeil.y, oeil.z, regard.x, regard.y, regard.z].map { (Double($0) * 1000).rounded() / 1000 }; var v: [String: Any] = ["p": a, "n": numero]
        if m.phase == "jeu", m.salon["jeu"].s == "traque" { v["vu"] = petitVise() ?? NSNull() }
        if m.phase == "jeu", let s = scene as? SceneNuit { v["vu"] = s.viser(m.trame, m.salon["monde"], moi: m.moi, oeil, regard, visible: { !self.planVu.mur(SIMD2(self.oeil.x, self.oeil.z), SIMD2($0.x, $0.z)) && self.visible($0) }) ?? NSNull() }
        m.serveur.position(v)
    }
    private func petitVise() -> Any? {
        let ids = m.salon["monde"]["petits"].l, l = m.trame["p"].l.enumerated().compactMap { i, p -> (n: Int, p: SIMD3<Float>, traverse: Bool)? in p[0].i < -5000 ? nil : (i, SIMD3(p[0].f / 100, 0.15, p[1].f / 100), p[3].b) } + (m.trame["o"].nul ? [] : [(n: -2, p: SIMD3(m.trame["o"][0].f / 100, 0.15, m.trame["o"][1].f / 100), traverse: false)])
        guard let n = Regard.vise(oeil, regard, l, visible: { self.visible($0) }) else { return nil }; if n == -2 { return "or" }; guard n < ids.count else { return nil }; return ids[n][0].v
    }
    private func envoyerPlan() {
        guard m.jeuAR, !m.salon["plan"].nul, m.fiche["cale"].b, !m.salon["demo"].b, !enEnvoi else { return }
        #if targetEnvironment(simulator)
        if piece.morceaux.isEmpty { piece.poser(Simulation.salon(), cle: "simulation") }
        #endif
        let l = piece.nouveautes(); guard !l.isEmpty else { return }; enEnvoi = true
        Task { do { try await m.serveur.jouer(["plan": l]) } catch { piece.toutRenvoyer() }; enEnvoi = false }
    }

    // ---------- la caméra ----------
    #if targetEnvironment(simulator)
    private func visible(_ p: SIMD3<Float>) -> Bool { planVu.en(p.x, p.z).0 != .meuble }
    /// Où poser un coffre : au bout du viseur.
    func surface() -> SIMD3<Float>? { guard regard.y < -0.05 else { return nil }; let k = -oeil.y / regard.y, p = oeil + regard * k; return SIMD3(p.x, planVu.en(p.x, p.z).1, p.z) }
    #else
    private func regarder(_ f: ARFrame) {
        var c = m.calage; c.conseil = switch f.camera.trackingState { case .normal: nil; case .notAvailable: "Une seconde…"; case .limited(.excessiveMotion): "Plus doucement"; case .limited(.insufficientFeatures): "Trop sombre, ou un mur tout vide. Vise autre chose."; case .limited: "Bouge doucement le téléphone"; @unknown default: nil }
        let w = f.camera.transform, ici = SIMD3(w.columns.3.x, w.columns.3.y, w.columns.3.z); c.vu = false
        for a in f.anchors {
            guard let i = a as? ARImageAnchor, i.isTracked, case .normal = f.camera.trackingState else { continue }
            c.vu = true; let p = SIMD3(i.transform.columns.3.x, i.transform.columns.3.y, i.transform.columns.3.z); guard simd_distance(p, ici) > 0.2, let r = Repere(image: i.transform, sol: 0) else { continue }
            visee.ajouter(.init(oeil: ici, direction: simd_normalize(p - ici), lacet: r.lacet, t: Double(temps)), memoire: repere == nil ? 40 : 10)
        }
        if tous(0.5, "surfaces") { chercherSurfaces(f) }
        if repere != nil, lidar, tous(0.08, "scan") { scanner(f) }
        if tous(0.2, "repere"), let solY, let p = visee.croiser(), var n = Repere(image: matrix_identity_float4x4, sol: solY) {
            n.origine = p; n.lacet = visee.lacet; let avant = repere; repere = repere.map { $0.corrige(par: n) } ?? n
            if avant == nil { m.sons.jouer(.cale); m.sons.prevenir(.success); annoncerCalage() }
            else if let avant, let repere, simd_distance(avant.origine, repere.origine) > 0.3 || abs(Repere.ecart(avant.lacet, repere.lacet)) > 0.12 { piece = PlanPiece(); visee.vider() }
        } else if let solY, repere != nil { repere!.sol += (solY - repere!.sol) * 0.02 }
        c.image = repere != nil ? 1 : visee.progres; c.sol = solY != nil; c.cale = repere != nil; if c != m.calage { m.calage = c }
    }
    /// Le sol est la plus basse des grandes surfaces horizontales. Sans lidar, les surfaces planes dessinent aussi le plan.
    private func chercherSurfaces(_ f: ARFrame) {
        let plans = f.anchors.compactMap { $0 as? ARPlaneAnchor }, plats = plans.filter { $0.alignment == .horizontal && $0.planeExtent.width * $0.planeExtent.height > 0.35 }
        let bas = plats.filter { if case .floor = $0.classification { return true }; return false }, y = (bas.isEmpty ? plats : bas).map { ($0.transform * SIMD4($0.center, 1)).y }.min()
        if let y, y < f.camera.transform.columns.3.y - 0.5 { solY = y }
        guard let repere else { return }; let inverse = repere.matrice.inverse
        for a in plans {
            if a.alignment == .vertical {
                // Sans lidar, ce sont les seuls murs que l'on connaisse.
                if !lidar { let k = inverse * a.transform, bord = a.geometry.boundaryVertices.map { p -> SIMD3<Float> in let q = k * SIMD4(p, 1); return SIMD3(q.x, q.y, q.z) }; var m: PlanPiece.Morceau = [:]; PlanPiece.dresser(&m, PlanPiece.longer(bord), assez: 1); piece.poser(m, cle: "surface" + a.identifier.uuidString) }
                continue
            }
            if lidar && (a.alignment != .horizontal || abs((a.transform * SIMD4(a.center, 1)).y - repere.sol) > 0.1) { continue }
            let k = inverse * a.transform, l = PlanPiece.remplir(a.geometry.boundaryVertices, pas: 0.12).map { p -> SIMD3<Float> in let q = k * SIMD4(p, 1); return SIMD3(q.x, q.y, q.z) }
            piece.poser(PlanPiece.ranger(l), cle: "surface" + a.identifier.uuidString)
        }
        let la = Set(f.anchors.map { $0.identifier.uuidString }); for c in piece.morceaux.keys where !la.contains(c.replacingOccurrences(of: "surface", with: "")) { piece.oublier(c) }
    }
    /// Un morceau de maillage à la fois : tout le salon est relu en quelques secondes, sans à-coup.
    private func scanner(_ f: ARFrame) {
        let l = f.anchors.compactMap { $0 as? ARMeshAnchor }; guard let repere, !l.isEmpty else { return }; suivant = (suivant + 1) % l.count
        let a = l[suivant], g = a.geometry.vertices, k = repere.matrice.inverse * a.transform, base = g.buffer.contents().advanced(by: g.offset); var p: [SIMD3<Float>] = []; p.reserveCapacity(g.count)
        for i in 0..<g.count { let v = base.advanced(by: g.stride * i).assumingMemoryBound(to: Float.self), q = k * SIMD4(v[0], v[1], v[2], 1); p.append(SIMD3(q.x, q.y, q.z)) }
        var m = PlanPiece.ranger(p); PlanPiece.dresser(&m, facettesDeMur(a.geometry, p)); piece.poser(m, cle: a.identifier.uuidString)
    }
    /// Le milieu de chaque facette que le lidar reconnaît comme un mur, une porte ou une fenêtre. `p` : les sommets, déjà dans le repère commun.
    private func facettesDeMur(_ g: ARMeshGeometry, _ p: [SIMD3<Float>]) -> [SIMD3<Float>] {
        guard let sortes = g.classification, g.faces.bytesPerIndex == 4, g.faces.indexCountPerPrimitive == 3 else { return [] }
        let s = sortes.buffer.contents().advanced(by: sortes.offset), f = g.faces.buffer.contents(); var l: [SIMD3<Float>] = []
        for i in 0..<min(g.faces.count, sortes.count) {
            guard let k = ARMeshClassification(rawValue: Int(s.advanced(by: sortes.stride * i).assumingMemoryBound(to: UInt8.self).pointee)), k == .wall || k == .door || k == .window else { continue }
            let t = f.advanced(by: i * 12).assumingMemoryBound(to: UInt32.self), a = Int(t[0]), b = Int(t[1]), c = Int(t[2]); guard max(a, b, c) < p.count else { continue }
            l.append((p[a] + p[b] + p[c]) / 3)
        }
        return l
    }
    /// La profondeur mesurée par le lidar dans une direction, en mètres. `u`, `v` : de 0 à 1 dans l'image de la caméra.
    private func profondeur(_ carte: CVPixelBuffer, _ u: Float, _ v: Float) -> Float? {
        let l = CVPixelBufferGetWidth(carte), h = CVPixelBufferGetHeight(carte), x = Int(u * Float(l)), y = Int(v * Float(h)); guard x >= 0, y >= 0, x < l, y < h, let b = CVPixelBufferGetBaseAddress(carte) else { return nil }
        let d = b.advanced(by: y * CVPixelBufferGetBytesPerRow(carte)).assumingMemoryBound(to: Float32.self)[x]; return d.isFinite && d > 0 ? d : nil
    }
    /// Le lidar voit-il quelque chose entre nous et ce point ?
    private func visible(_ p: SIMD3<Float>) -> Bool {
        guard let f = vue?.session.currentFrame, let carte = f.sceneDepth?.depthMap, let repere else { return true }
        let c = f.camera.transform.inverse * SIMD4(repere.versMonde(p), 1), z = -c.z, k = f.camera.intrinsics, t = f.camera.imageResolution; guard z > 0.1 else { return false }
        CVPixelBufferLockBaseAddress(carte, .readOnly); defer { CVPixelBufferUnlockBaseAddress(carte, .readOnly) }
        guard let d = profondeur(carte, (k[0][0] * c.x / z + k[2][0]) / Float(t.width), (k[2][1] - k[1][1] * c.y / z) / Float(t.height)) else { return true }
        return d > z - 0.15 // trente centimètres laissaient voir, et toucher, derrière une cloison
    }
    /// La sécurité : un obstacle devant soi pendant qu'on avance, ou une allure de course.
    private func surveiller(_ f: ARFrame) {
        allures.append((temps, oeil)); allures.removeAll { temps - $0.t > 0.7 }; if let a = allures.first, temps - a.t > 0.4 { vitesse = simd_length(SIMD2(oeil.x - a.p.x, oeil.z - a.p.z)) / (temps - a.t) }
        guard m.phase == "jeu", m.dansLaPiece, tous(0.2, "surveiller") else { return }
        if vitesse > 1.7 { return prevenir("Marche, ne cours pas") }
        guard vitesse > 0.3, let a = allures.first, let carte = f.sceneDepth?.depthMap, let repere else { return }; let pas = SIMD2(oeil.x - a.p.x, oeil.z - a.p.z), k = f.camera.intrinsics, t = f.camera.imageResolution; var proches = 0
        CVPixelBufferLockBaseAddress(carte, .readOnly); defer { CVPixelBufferUnlockBaseAddress(carte, .readOnly) }
        for i in 1..<10 { for j in 1..<8 {
            let u = Float(i) / 10, v = Float(j) / 8; guard let d = profondeur(carte, u, v) else { continue }
            let c = SIMD4((u * Float(t.width) - k[2][0]) / k[0][0] * d, -(v * Float(t.height) - k[2][1]) / k[1][1] * d, -d, 1), w = f.camera.transform * c, q = repere.versCommun(SIMD3(w.x, w.y, w.z)), e = SIMD2(q.x - oeil.x, q.z - oeil.z), n = simd_length(e)
            if q.y > 0.2, q.y < 1.8, n > 0.12, n < 0.65, dot(simd_normalize(pas), e / n) > 0.6 { proches += 1 }
        } }
        if proches >= 4 { prevenir("Obstacle juste devant toi") }
    }
    func surface() -> SIMD3<Float>? {
        guard let vue, let repere, let r = vue.raycast(from: CGPoint(x: vue.bounds.midX, y: vue.bounds.midY), allowing: .estimatedPlane, alignment: .horizontal).first else { return nil }
        let p = r.worldTransform.columns.3; return repere.versCommun(SIMD3(p.x, p.y, p.z))
    }
    #endif

    /// Là où le cacheur vise, si l'endroit est permis.
    var cachette: [Double]? { (scene as? SceneTresor)?.cachette }
    func recaler() { oublierPiece(); m.calage.lidar = lidar; Task { try? await m.serveur.jouer(["cale": false, "lidar": lidar]) } }
}
