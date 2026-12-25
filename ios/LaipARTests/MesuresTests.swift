import Metal
import XCTest
import simd
@testable import LaipAR

final class MesuresTests: XCTestCase {
    /// Une télé au mur, tournée de `lacet`, dans un monde ARKit dont le sol est à −1,3 m.
    private func ancre(_ c: SIMD3<Float>, _ lacet: Float) -> simd_float4x4 {
        let droite = SIMD3<Float>(cos(lacet), 0, -sin(lacet)), dehors = SIMD3<Float>(sin(lacet), 0, cos(lacet)), bas = SIMD3<Float>(0, -1, 0)
        return simd_float4x4(SIMD4(droite, 0), SIMD4(dehors, 0), SIMD4(bas, 0), SIMD4(c, 1))
    }
    func testLesTroisAxesSontDansLeBonSens() throws {
        let r = try XCTUnwrap(Repere(image: ancre([1, 0, -2], 0), sol: -1.3))
        XCTAssertLessThan(simd_distance(r.versCommun([1, -1.3, -2]), [0, 0, 0]), 1e-5)   // sous la télé, au sol : l'origine
        XCTAssertLessThan(simd_distance(r.versCommun([1.5, 0.1, 0]), [0.5, 1.4, 2]), 1e-5) // à droite, à hauteur d'yeux, à deux mètres dans la pièce
    }
    func testDeuxTelephonesSontDaccord() throws {
        // Le même point de la pièce, vu par deux ARKit partis de deux endroits, dans deux orientations.
        for (c, a) in [(SIMD3<Float>(0.4, 0.2, -1), Float(0.7)), (SIMD3<Float>(-3, 0, 2), Float(-2.4))] {
            let r = try XCTUnwrap(Repere(image: ancre(c, a), sol: -1.3)), p = SIMD3<Float>(0.8, 0.5, 1.7), droite = SIMD3<Float>(cos(a), 0, -sin(a)), dedans = SIMD3<Float>(sin(a), 0, cos(a))
            let monde = SIMD3<Float>(c.x, -1.3 + p.y, c.z) + droite * p.x + dedans * p.z
            XCTAssertLessThan(simd_distance(r.versCommun(monde), p), 1e-4); XCTAssertLessThan(simd_distance(r.versMonde(p), monde), 1e-4)
        }
    }
    func testUneImageAPlatSurUneTable() throws {
        let m = simd_float4x4(SIMD4(1, 0, 0, 0), SIMD4(0, 1, 0, 0), SIMD4(0, 0, 1, 0), SIMD4(0, 0.7, 0, 1)), r = try XCTUnwrap(Repere(image: m, sol: 0))
        XCTAssertLessThan(simd_distance(r.versCommun([0.3, 0, 1]), [0.3, 0, 1]), 1e-5)
    }
    func testLaPositionNeDependPasDeLaTailleSupposee() throws {
        // ARKit se trompe sur la distance d'une image dont il ne connaît pas la taille, pas sur sa direction.
        let vraie = SIMD3<Float>(0.3, 0.1, -2.2); var v = Visee()
        for i in 0..<20 { let o = SIMD3<Float>(Float(i) * 0.035, 0.02 * sin(Float(i)), 0); v.ajouter(.init(oeil: o, direction: simd_normalize(vraie - o + SIMD3(.random(in: -0.008...0.008), .random(in: -0.008...0.008), 0)), lacet: 0.2, t: Double(i)), memoire: 40) }
        XCTAssertLessThan(simd_distance(try XCTUnwrap(v.croiser()), vraie), 0.08); XCTAssertEqual(v.lacet, 0.2, accuracy: 1e-4)
        var fixe = Visee(); for i in 0..<20 { let o = SIMD3<Float>(Float(i % 2) * 0.04, 0, 0); fixe.ajouter(.init(oeil: o, direction: simd_normalize(vraie - o), lacet: 0, t: Double(i)), memoire: 40) }
        XCTAssertNil(fixe.croiser(), "sans bouger, on ne sait pas"); XCTAssertLessThan(fixe.progres, 0.5)
    }
    func testLeRepereSeCorrigeDoucement() throws {
        let a = try XCTUnwrap(Repere(image: ancre([0, 0, 0], .pi - 0.02), sol: 0)), b = try XCTUnwrap(Repere(image: ancre([0.1, 0, 0], -.pi + 0.02), sol: 0)), c = a.corrige(par: b)
        XCTAssertEqual(c.origine.x, 0.012, accuracy: 1e-4); XCTAssertEqual(abs(Repere.ecart(a.lacet, c.lacet)), 0.04 * 0.12, accuracy: 1e-4)
        let loin = try XCTUnwrap(Repere(image: ancre([2, 0, 0], 1), sol: 0)); XCTAssertEqual(a.corrige(par: loin).origine.x, 2, accuracy: 1e-5)
    }
    func testLePlanSuitLesReglesDuPC() {
        var p = PlanPiece(); p.poser(PlanPiece.ranger([[0.1, 0.01, 0.1], [0.3, 0.42, 0.1], [0.3, 0, 0.1], [0.5, 2, 0.1], [0.5, 2.4, 0.1], [0.7, 2.5, 0.1], [40, 0, 0]]), cle: "a")
        let i = PlanPiece.numero(0.1, 0.1)!; XCTAssertEqual(i, 40 * 80 + 40); XCTAssertEqual(p.valeurs, [i: 100, i + 1: 204, i + 2: 320])
        XCTAssertEqual(p.nouveautes().count, 6); XCTAssertTrue(p.nouveautes().isEmpty); p.poser(PlanPiece.ranger([[0.1, 0.6, 0.1]]), cle: "b"); XCTAssertEqual(p.nouveautes(), [i, 206]); p.oublier("a"); let l = p.nouveautes(); XCTAssertEqual(l.count, 4); XCTAssertEqual([l[1], l[3]], [0, 0])
        XCTAssertEqual(PlanPiece.remplir([[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]).count, 25)
    }
    func testUnMurVuAMoitieResteUnMur() {
        var m = PlanPiece.ranger([[0.1, 0.02, 0.1], [0.3, 0.6, 0.1], [0.5, 0.6, 0.1]]); PlanPiece.dresser(&m, [[0.3, 0.4, 0.1], [0.32, 0.5, 0.1], [0.3, 0.6, 0.12], [0.5, 0.5, 0.1], [0.1, 0.1, 0.1], [0.1, 0.1, 0.1], [0.1, 0.1, 0.1]])
        var p = PlanPiece(); p.poser(m, cle: "a"); let i = PlanPiece.numero(0.1, 0.1)!
        XCTAssertEqual(p.valeurs, [i: 100, i + 1: 320, i + 2: 206]) // une seule facette ne suffit pas, une plinthe non plus
        let l = PlanPiece.longer([[0, 0, 1], [2, 0, 1], [2, 2.2, 1], [0, 2.2, 1]]); XCTAssertGreaterThan(l.count, 30); XCTAssertEqual(l.map(\.x).max()!, 2, accuracy: 0.06); XCTAssertTrue(PlanPiece.longer([[0, 0, 1], [2, 0, 1], [2, 0.8, 1], [0, 0.8, 1]]).isEmpty)
    }
    func testRienATraversUnMur() {
        let p = PlanVu(J(texte: #"{"l":9,"h":1,"x":0,"z":0,"pas":0.2,"c":"____Ue___","m2":1}"#))
        XCTAssertTrue(p.mur([0.1, 0.1], [1.7, 0.1])); XCTAssertFalse(p.mur([1.1, 0.1], [1.7, 0.1])); XCTAssertFalse(p.mur([0.1, 0.1], [0.7, 0.1])); XCTAssertTrue(p.frole([0.5, 0.1], 0.4)); XCTAssertFalse(p.frole([0.1, 0.1], 0.4))
    }
    func testLeViseur() {
        let o = SIMD3<Float>(0, 1.4, 0), d = simd_normalize(SIMD3<Float>(0, -1.25, 1.5)), devant = SIMD3<Float>(0, 0.15, 1.5), loin = SIMD3<Float>(0, 0.15, 4)
        XCTAssertEqual(Regard.vise(o, d, [(0, loin, false), (1, devant, false)]) { _ in true }, 1); XCTAssertNil(Regard.vise(o, d, [(1, devant, false)]) { _ in false }); XCTAssertEqual(Regard.vise(o, d, [(1, devant, true)]) { _ in false }, 1)
        XCTAssertGreaterThan(Regard.cote([0, 0, 0], [0, 0, -1], [1, 0, 0]), 1.5); XCTAssertLessThan(Regard.cote([0, 0, 0], [0, 0, -1], [-1, 0, 0]), -1.5)
    }
    func testLireLePC() {
        let j = J(texte: #"{"a":[1,{"b":"é"}],"n":null,"id":7,"ia":"b1","v":true}"#)
        XCTAssertEqual(j["a"][1]["b"].s, "é"); XCTAssertTrue(j["n"].nul); XCTAssertEqual(j["id"].id, "7"); XCTAssertEqual(j["ia"].id, "b1"); XCTAssertTrue(j["v"].b); XCTAssertTrue(j["a"][9]["x"].nul)
        let p = PlanVu(J(texte: #"{"l":3,"h":1,"x":-0.2,"z":0,"pas":0.2,"c":"_eX","m2":1}"#)); XCTAssertEqual(p.en(-0.1, 0.1).0, .sol); XCTAssertEqual(p.en(0.1, 0.1).1, 0.4, accuracy: 1e-5); XCTAssertEqual(p.en(0.3, 0.1).0, .mur); XCTAssertEqual(p.en(3, 3).0, .inconnu)
        XCTAssertEqual(Serveur.adresse(" 192.168.1.20 ")?.absoluteString, "http://192.168.1.20:7777"); XCTAssertEqual(Serveur.adresse("https://pc.exemple.net/tv?x=1")?.absoluteString, "https://pc.exemple.net"); XCTAssertNil(Serveur.adresse("javascript:x"))
    }

    /// Le halo déborde autour de la lave, laisse un mur blanc tranquille, et ne change pas le reste de l'image.
    func testLeHaloNeToucheQueCeQuiBrille() throws {
        let app = try XCTUnwrap(MTLCreateSystemDefaultDevice()), rendu = try XCTUnwrap(Rendu(app), "le programme Metal ne se compile pas"), n = 128, file = try XCTUnwrap(app.makeCommandQueue())
        rendu.reglage = .init(halo: 1, chaleur: 0, bord: .zero)
        func jouer(_ couleur: SIMD3<Float>) throws -> [Float] {
            let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba32Float, width: n, height: n, mipmapped: false); d.usage = [.shaderRead, .shaderWrite]; d.storageMode = .private
            let s = try XCTUnwrap(app.makeTexture(descriptor: d)), c = try XCTUnwrap(app.makeTexture(descriptor: d)), ligne = n * 16
            var p = [Float](repeating: 0.1, count: n * n * 4); for y in 48..<80 { for x in 48..<80 { for k in 0..<3 { p[(y * n + x) * 4 + k] = couleur[k] } } }
            let avant = try XCTUnwrap(app.makeBuffer(bytes: p, length: ligne * n)), apres = try XCTUnwrap(app.makeBuffer(length: ligne * n)), t = try XCTUnwrap(file.makeCommandBuffer()), taille = MTLSize(width: n, height: n, depth: 1), zero = MTLOrigin(x: 0, y: 0, z: 0)
            let e = try XCTUnwrap(t.makeBlitCommandEncoder()); e.copy(from: avant, sourceOffset: 0, sourceBytesPerRow: ligne, sourceBytesPerImage: ligne * n, sourceSize: taille, to: s, destinationSlice: 0, destinationLevel: 0, destinationOrigin: zero); e.endEncoding()
            rendu.peindre(t, s, c, temps: 1)
            let f = try XCTUnwrap(t.makeBlitCommandEncoder()); f.copy(from: c, sourceSlice: 0, sourceLevel: 0, sourceOrigin: zero, sourceSize: taille, to: apres, destinationOffset: 0, destinationBytesPerRow: ligne, destinationBytesPerImage: ligne * n); f.endEncoding()
            t.commit(); t.waitUntilCompleted(); XCTAssertNil(t.error); return Array(UnsafeBufferPointer(start: apres.contents().assumingMemoryBound(to: Float.self), count: n * n * 4))
        }
        let pres = (64 * n + 40) * 4, loin = (4 * n + 4) * 4, lave = try jouer([1, 0.4, 0.1]), mur = try jouer([1, 1, 1])
        XCTAssertGreaterThan(lave[pres], 0.13); XCTAssertEqual(lave[loin], 0.1, accuracy: 0.01); XCTAssertEqual(mur[pres], 0.1, accuracy: 0.005); XCTAssertEqual(mur[(64 * n + 64) * 4], 1, accuracy: 0.01)
        rendu.reglage = .init(halo: 0, chaleur: 0, bord: .zero, nuit: 1); let nuit = try jouer([1, 1, 1]); XCTAssertGreaterThan(nuit[(64 * n + 64) * 4], 1); XCTAssertLessThan(nuit[loin], 0.035); XCTAssertGreaterThan(nuit[loin], 0.02) // on voit encore où l'on marche
    }
    func testLaRoueSauteDeCranEnCran() {
        var r = Roue(), crans = 0, buts: [Float] = []
        for _ in 0..<600 where crans < 3 { let v = max(-2, min(2, (r.but - r.angle) * 6)); if r.tourner(v, 1 / 60) { crans += 1; buts.append(r.but) } }
        XCTAssertEqual(crans, 3); XCTAssertEqual(buts.map { $0 > 0 }, [false, true, false]) // le poignet revient
        var vite = Roue(); for _ in 0..<60 { XCTAssertFalse(vite.tourner(9, 1 / 60)) } // passer sans s'arrêter ne compte pas
    }
}
