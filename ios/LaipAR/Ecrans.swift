import RealityKit
import SwiftUI

// Les tailles suivent la largeur de l'écran : un iPhone de 6,1 pouces et un de 6,7 pouces montrent la même chose, à leur échelle.
private struct Echelle: EnvironmentKey { static let defaultValue: CGFloat = 1 }
extension EnvironmentValues { var echelle: CGFloat { get { self[Echelle.self] } set { self[Echelle.self] = newValue } } }
struct Titre: ViewModifier { @Environment(\.echelle) var k; let t: CGFloat, g: Font.Weight; func body(content: Content) -> some View { content.font(.system(size: t * k, weight: g, design: .rounded)) } }
extension Double { var virgule: String { formatted(.number.precision(.fractionLength(1)).locale(Locale(identifier: "fr_FR"))) } }
extension View {
    func texte(_ t: CGFloat, _ g: Font.Weight = .semibold) -> some View { modifier(Titre(t: t, g: g)) }
    /// Une plaque sombre derrière le texte : il se lit sur n'importe quel salon.
    func plaque(_ c: Color = .nuit.opacity(0.82), rayon: CGFloat = 20) -> some View { background(c, in: RoundedRectangle(cornerRadius: rayon, style: .continuous)) }
}
struct Bouton: ButtonStyle {
    var couleur = Color.beurre
    @Environment(\.isEnabled) private var actif
    func makeBody(configuration c: Configuration) -> some View {
        c.label.texte(19, .heavy).foregroundStyle(Color.nuit).padding(.vertical, 15).padding(.horizontal, 22).frame(maxWidth: .infinity).background(couleur.opacity(actif ? 1 : 0.45), in: Capsule()).scaleEffect(c.isPressed ? 0.97 : 1)
    }
}
struct Jeton: View {
    @Environment(\.echelle) private var k; let j: J; var t: CGFloat = 34
    var body: some View { Text(j["emoji"].s).font(.system(size: t * 0.55 * k)).frame(width: t * k, height: t * k).background(Color(hexa: j["couleur"].s), in: Circle()) }
}

// ---------- accueil ----------
struct Accueil: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        GeometryReader { g in
            ZStack {
                Color.nuit.ignoresSafeArea()
                if !m.connecte { Connexion() } else if m.jeuAR { Partie() } else { Attente() }
                if m.connecte, !m.lie { VStack { Label("Je cherche le PC…", systemImage: "wifi.exclamationmark").texte(16, .bold).padding(12).plaque(.corail).foregroundStyle(Color.nuit); Spacer() }.padding(.top, 8) }
            }
            .environment(\.echelle, min(1.15, max(0.9, g.size.width / 402))).foregroundStyle(Color.os)
        }
        .alert(m.message ?? "", isPresented: Binding(get: { m.message != nil }, set: { if !$0 { m.message = nil } })) { Button("D’accord") {} }
    }
}
/// La Bête, dans son viseur, au-dessus du nom.
struct Enseigne: View {
    @Environment(\.echelle) private var k; @State private var souffle = false
    var body: some View {
        VStack(spacing: 14) {
            Image("Bete").resizable().frame(width: 210 * k, height: 210 * k).scaleEffect(souffle ? 1.04 : 0.98).accessibilityHidden(true).onAppear { withAnimation(.easeInOut(duration: 1.7).repeatForever(autoreverses: true)) { souffle = true } }
            Text("LAIP AR").texte(46, .black).foregroundStyle(Color.beurre)
        }.frame(maxWidth: .infinity)
    }
}
struct Connexion: View {
    @EnvironmentObject var m: Modele
    @State private var adresse = UserDefaults.standard.string(forKey: "serveur").flatMap { URL(string: $0)?.host } ?? ""
    @State private var joueurs: [J] = []
    @State private var choisi: J?
    @State private var code = ""
    @State private var cherche = false
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                Enseigne()
                Text("Le plus simple : dans Safari, ouvre la page LAIP du PC, choisis un jeu en réalité augmentée, et touche « Ouvrir LAIP AR ».").texte(18, .medium)
                VStack(alignment: .leading, spacing: 12) {
                    Text("Ou écris l’adresse du PC").texte(17, .heavy)
                    TextField("192.168.1.20", text: $adresse).keyboardType(.numbersAndPunctuation).textInputAutocapitalization(.never).autocorrectionDisabled().texte(20, .bold).padding(14).background(.white.opacity(0.1), in: RoundedRectangle(cornerRadius: 14)).onSubmit(chercher)
                    Button(cherche ? "Je cherche…" : "Trouver le PC", action: chercher).buttonStyle(Bouton(couleur: .menthe)).disabled(cherche || adresse.isEmpty)
                }.padding(16).background(.white.opacity(0.06), in: RoundedRectangle(cornerRadius: 22))
                if !joueurs.isEmpty {
                    Text("Qui es-tu ?").texte(22, .heavy)
                    LazyVGrid(columns: [GridItem(.adaptive(minimum: 150))], spacing: 10) {
                        ForEach(joueurs.indices, id: \.self) { i in let j = joueurs[i]
                            Button { if j["pin"].b { code = ""; choisi = j } else { m.entrer("/api/connexion", ["id": j["id"].i]) } } label: { HStack { Jeton(j: j); Text(j["pseudo"].s).texte(17, .bold).lineLimit(1); Spacer(minLength: 0) }.padding(10).background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 16)) }
                        }
                    }
                }
            }.padding(22)
        }
        .alert("Code de \(choisi?["pseudo"].s ?? "")", isPresented: Binding(get: { choisi != nil }, set: { if !$0 { choisi = nil } })) {
            SecureField("4 chiffres", text: $code).keyboardType(.numberPad)
            Button("Entrer") { if let j = choisi { m.entrer("/api/connexion", ["id": j["id"].i, "pin": code]) } }; Button("Annuler", role: .cancel) {}
        }
    }
    private func chercher() {
        guard let u = Serveur.adresse(adresse) else { m.message = "Cette adresse ne ressemble pas à 192.168.1.20."; return }; m.serveur.viser(u); cherche = true
        Task { do { joueurs = try await m.serveur.demander("/api/accueil")["joueurs"].l; if joueurs.isEmpty { m.message = "Crée d’abord ton joueur sur la page LAIP." } } catch { m.message = Modele.raison(error) + " Vérifie aussi que LAIP AR a le droit d’accéder au réseau local, dans Réglages." }; cherche = false }
    }
}
/// Connecté, mais dans aucune partie en réalité augmentée.
struct Attente: View {
    @EnvironmentObject var m: Modele
    private var ouverts: [J] { m.etat["salons"].l.filter { ["traque", "tresor", "lave"].contains($0["jeu"].s) } }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Enseigne()
                if !m.salon.nul { Text("« \(m.salon["nomJeu"].s) » se joue sur la page LAIP, pas ici.").texte(19, .bold) }
                if ouverts.isEmpty { Text("Aucune partie en réalité augmentée pour l’instant. Lance La Traque, Le Trésor ou Sol en lave depuis la page LAIP : elle apparaîtra ici.").texte(18, .medium) }
                ForEach(ouverts.indices, id: \.self) { i in let s = ouverts[i]
                    VStack(alignment: .leading, spacing: 10) {
                        Text(s["nomJeu"].s).texte(26, .black); HStack { ForEach(s["joueurs"].l.indices, id: \.self) { Text(s["joueurs"][$0]["emoji"].s).font(.title2) }; Text("chez \(s["hote"].s)").texte(16, .medium).opacity(0.8) }
                        Button(s["phase"].s == "attente" ? "Rejoindre" : "Rejoindre en cours de route") { m.agir(["type": "rejoindre", "salon": s["id"].s]) }.buttonStyle(Bouton())
                    }.padding(18).background(.white.opacity(0.08), in: RoundedRectangle(cornerRadius: 24))
                }
                Button("Changer de joueur") { m.changerDeJoueur() }.texte(16).padding(.top, 20)
            }.padding(22).frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}

// ---------- la partie ----------
struct Camera: UIViewRepresentable {
    let m: Modele
    func makeCoordinator() -> Modele { m }
    func makeUIView(context: Context) -> ARView { m.monde.ouvrirVue() }
    func updateUIView(_ v: ARView, context: Context) {}
    static func dismantleUIView(_ v: ARView, coordinator: Modele) { Task { @MainActor in coordinator.monde.fermerVue(v) } }
}
struct Partie: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        ZStack {
            Camera(m: m).ignoresSafeArea()
            switch m.phase {
            case "attente": Caler { SalleAttente() }
            case "calage": Caler { Scan() }
            case "annonce": Annonce()
            case "jeu": if m.dansLaPiece { Jeu() } else { Carton(titre: "Tu entres à la manche suivante", texte: "Cale ton téléphone en attendant.") }
            case "bilan": Bilan()
            case "fin": Podium()
            default: EmptyView()
            }
            if !m.calage.camera { Carton(titre: "La caméra est fermée", texte: "Réglages, LAIP AR, Appareil photo : autorise-la, puis reviens ici.") }
            if m.salon["pause"].b { Pause() }
            if let a = m.alerte { Alerte(texte: a) }
        }.statusBarHidden()
    }
}
struct Alerte: View {
    let texte: String
    var body: some View {
        ZStack { Rectangle().strokeBorder(Color.corail, lineWidth: 14).ignoresSafeArea(); VStack { Text(texte).texte(27, .black).multilineTextAlignment(.center).foregroundStyle(Color.nuit).padding(.vertical, 16).padding(.horizontal, 24).plaque(.corail); Spacer() }.padding(.top, 70).padding(.horizontal, 20) }.allowsHitTesting(false)
    }
}
struct Carton: View {
    let titre: String, texte: String
    var body: some View { VStack { Spacer(); VStack(spacing: 8) { Text(titre).texte(25, .black); Text(texte).texte(17, .medium) }.multilineTextAlignment(.center).padding(22).frame(maxWidth: .infinity).plaque().padding(16) } }
}
/// Le calage guide un geste à la fois : l'image, un pas de côté, le sol. Une fois calé, il laisse la place.
struct Caler<Suite: View>: View {
    @EnvironmentObject var m: Modele; @ViewBuilder let suite: Suite
    private var consigne: (String, String) {
        let c = m.calage
        if let t = c.conseil, c.vu == false, c.image == 0 { return (t, "Le téléphone cherche ses repères.") }
        if c.image < 0.02 && !c.vu { return ("Vise l’image de la télé", "À un ou deux mètres, l’image entière dans l’écran.") }
        if c.image < 1 { return c.image > 0.98 ? ("Encore un peu", "Garde l’image dans l’écran.") : (c.vu ? "Fais un pas de côté" : "Reviens sur l’image", "Lentement, en gardant l’image dans l’écran.") }
        return ("Montre-moi le sol", "Baisse le téléphone vers tes pieds, puis devant toi.")
    }
    var body: some View {
        if m.calage.cale { suite } else {
            VStack {
                Sortie(); Spacer()
                RoundedRectangle(cornerRadius: 26).trim(from: 0, to: 1).stroke(m.calage.vu ? Color.menthe : .os.opacity(0.7), style: .init(lineWidth: 5, dash: m.calage.vu ? [] : [18, 12])).aspectRatio(1, contentMode: .fit).padding(.horizontal, 70); Spacer()
                VStack(spacing: 12) { Text(consigne.0).texte(28, .black); Text(consigne.1).texte(17, .medium).opacity(0.9); ProgressView(value: Double(m.calage.sol || m.calage.image < 1 ? m.calage.image : 0.95)).tint(.menthe) }.multilineTextAlignment(.center).padding(22).plaque()
            }.padding(16)
        }
    }
}
struct Sortie: View {
    @EnvironmentObject var m: Modele; @State private var menu = false
    var body: some View {
        HStack { Spacer(); Button { menu = true } label: { Image(systemName: "ellipsis").texte(20, .black).frame(width: 46, height: 46).plaque(rayon: 23) }.accessibilityLabel("Menu") }
            .confirmationDialog("", isPresented: $menu) {
                if ["annonce", "jeu", "bilan"].contains(m.phase) { Button(m.salon["pause"].b ? "Reprendre" : "Mettre en pause") { m.agir(["type": "pause"]) } }
                Button("Refaire le calage sur la télé") { m.monde.recaler() }; Button("Quitter la partie", role: .destructive) { m.agir(["type": "quitter"]) }; Button("Annuler", role: .cancel) {}
            }
    }
}
struct SalleAttente: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        VStack {
            Sortie(); Spacer()
            VStack(spacing: 14) {
                Text(m.salon["nomJeu"].s).texte(32, .black).foregroundStyle(Color.beurre); Text("Ton téléphone est calé.").texte(18, .bold)
                HStack(spacing: -6) { ForEach(m.joueurs.indices, id: \.self) { Jeton(j: m.joueurs[$0], t: 42) } }
                if m.chef { Button("Commencer") { m.agir(["type": "demarrer"]) }.buttonStyle(Bouton()) } else { Text("\(m.joueur(m.salon["hote"].id)["nom"].s) lance la partie.").texte(17, .medium) }
            }.padding(22).frame(maxWidth: .infinity).plaque()
        }.padding(16)
    }
}
struct Scan: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        let s = m.salon, m2 = s["plan"]["m2"].d, assez = max(1, s["assez"].d), enCours = s["joueurs"].l.filter { $0["appli"].b && !$0["cale"].b }
        VStack {
            Sortie(); Spacer()
            VStack(spacing: 12) {
                PlanDessin(plan: PlanVu(s["plan"])).frame(height: 190)
                Text(m2 < assez ? "Montre le sol, puis les meubles" : "Le terrain est assez grand").texte(25, .black)
                Text("\(m2.virgule) m² de sol dégagé" + (m2 < assez ? ", il en faut \(Int(assez))." : ". Continue à filmer pour l’agrandir.")).texte(17, .medium)
                ProgressView(value: min(1, m2 / assez)).tint(.menthe)
                if !enCours.isEmpty { Text("On attend le calage de \(enCours.map { $0["nom"].s }.joined(separator: ", ")).").texte(16, .medium) }
                Button("C’est bon, on joue") { m.agir(["type": "pret"]) }.buttonStyle(Bouton()).disabled(!s["pretAJouer"].b)
            }.multilineTextAlignment(.center).padding(20).plaque()
        }.padding(16)
    }
}
/// Le plan vu de dessus, la télé en haut.
struct PlanDessin: View {
    let plan: PlanVu
    var body: some View {
        Canvas { g, t in
            guard plan.l > 0 else { return }; let k = min(t.width / CGFloat(plan.l), t.height / CGFloat(plan.h)), x0 = (t.width - k * CGFloat(plan.l)) / 2, y0 = (t.height - k * CGFloat(plan.h)) / 2
            for i in plan.cases.indices { let (n, h) = plan.nature(i); guard n != .inconnu else { continue }; let c: Color = n == .sol ? .menthe.opacity(0.75) : n == .mur ? .os.opacity(0.9) : .beurre.opacity(0.55 + Double(min(1, h)) * 0.4); g.fill(Path(CGRect(x: x0 + CGFloat(i % plan.l) * k, y: y0 + CGFloat(i / plan.l) * k, width: k + 0.5, height: k + 0.5)), with: .color(c)) }
        }
    }
}
struct Annonce: View {
    @EnvironmentObject var m: Modele
    private var role: String {
        switch m.salon["jeu"].s {
        case "traque": "Garde un petit au centre du viseur jusqu’à l’attraper. Si la Bête gronde, tourne-toi vers elle."
        case "tresor": m.salon["monde"]["moi"].s == "cache" ? "C’est toi qui caches : un vrai coffre, puis un faux qui mord." : "Retourne-toi pendant qu’on cache. Ensuite, suis les battements du détecteur."
        default: "Trois pierres sortent près de toi. Au gong, marche jusqu’à l’une d’elles et restes-y. Une des trois va sauter."
        }
    }
    var body: some View {
        VStack {
            Sortie(); Spacer()
            VStack(spacing: 14) {
                if m.salon["total"].i > 1 { Text("Manche \(m.salon["manche"].i) sur \(m.salon["total"].i)").texte(16, .heavy).foregroundStyle(Color.beurre) }
                Text(m.salon["parole"].s).texte(28, .black).fixedSize(horizontal: false, vertical: true); Text(role).texte(18, .semibold).fixedSize(horizontal: false, vertical: true)
                Label(m.salon["prudence"].s, systemImage: "figure.walk").texte(15, .semibold).fixedSize(horizontal: false, vertical: true).foregroundStyle(Color.nuit).padding(12).frame(maxWidth: .infinity).plaque(.beurre, rayon: 14)
                PretBouton(texte: "Je suis prêt")
            }.multilineTextAlignment(.center).padding(20).frame(maxWidth: .infinity).plaque()
        }.padding(16)
    }
}
struct PretBouton: View {
    @EnvironmentObject var m: Modele; let texte: String
    var body: some View { Button(m.fiche["pret"].b ? "On attend les autres" : texte) { m.agir(["type": "pret"]) }.buttonStyle(Bouton()).disabled(m.fiche["pret"].b) }
}
struct Pause: View {
    @EnvironmentObject var m: Modele
    var body: some View { ZStack { Color.nuit.opacity(0.75).ignoresSafeArea(); VStack(spacing: 18) { Text("Pause").texte(48, .black); Button(m.salon["reprise"].nul ? "Reprendre" : "On reprend…") { m.agir(["type": "pause", "v": false]) }.buttonStyle(Bouton()).frame(width: 240) } } }
}

// ---------- pendant le jeu ----------
struct Jeu: View {
    @EnvironmentObject var m: Modele
    private var points: Int { let M = m.salon["monde"], T = m.trame; return switch m.salon["jeu"].s { case "traque": M["chasseurs"].l.firstIndex { $0.id == m.moi }.map { T["c"][$0][7].i } ?? 0; case "lave": M["marcheurs"].l.firstIndex { $0.id == m.moi }.map { T["w"][$0][4].i } ?? 0; default: m.fiche["pos"].i } }
    var body: some View {
        ZStack {
            switch m.salon["jeu"].s { case "traque": JeuTraque(); case "tresor": JeuTresor(); default: JeuLave() }
            VStack(spacing: 12) {
                HStack(alignment: .center) {
                    Text("\(Int(m.trame["t"].d.rounded(.up)))").texte(34, .black).monospacedDigit().frame(minWidth: 60).padding(.horizontal, 12).padding(.vertical, 4).plaque()
                    Text("\(points) pt\(points > 1 ? "s" : "")").texte(22, .black).foregroundStyle(Color.beurre).padding(.horizontal, 14).padding(.vertical, 10).plaque(); Spacer(); Sortie().frame(width: 50)
                }
                if let b = m.bulle { Text(b.texte).texte(27, .black).foregroundStyle(Color.nuit).padding(.horizontal, 20).padding(.vertical, 10).plaque(b.bien ? .menthe : .corail).transition(.scale.combined(with: .opacity)).id(b.n) }
                Spacer()
            }.padding(.horizontal, 16).padding(.top, 6)
        }
    }
}
struct Consigne: View { let t: String; var c = Color.os; var body: some View { Text(t).texte(20, .heavy).foregroundStyle(c).multilineTextAlignment(.center).padding(.horizontal, 20).padding(.vertical, 14).plaque() } }

struct JeuTraque: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    var body: some View {
        let c = m.salon["monde"]["chasseurs"].l.firstIndex { $0.id == m.moi }.map { m.trame["c"][$0] } ?? J(nil), charge = c[5].d / 100, tient = c[4].i >= 0, bloque = c[6].i
        ZStack {
            // Le viseur : un cercle qui se referme pendant que le filet se tend.
            ZStack {
                Circle().stroke(Color.nuit.opacity(0.55), lineWidth: 9); Circle().stroke(tient ? Color.corail : .os, lineWidth: 4)
                Circle().trim(from: 0, to: charge).stroke(Color.beurre, style: .init(lineWidth: 11, lineCap: .round)).rotationEffect(.degrees(-90)); Circle().fill(tient ? Color.beurre : .os).frame(width: 7)
            }.frame(width: 150 * k * (1 - 0.22 * charge)).opacity(bloque > 0 ? 0.25 : 1)
            if let f = m.fleche { Menace(angle: f, t: m.trame["b"][4].d) }
            VStack { Spacer(); Consigne(t: m.fleche != nil ? "La Bête ! Tourne-toi vers elle" : bloque > 0 ? "Filet prêt dans \(bloque) s" : tient ? "Garde-le au centre…" : "Trouve un petit. Regarde sous les meubles, sans courir.", c: m.fleche != nil ? .corail : .os) }.padding(16)
        }
    }
}
struct Menace: View {
    @Environment(\.echelle) private var k; let angle: Float, t: Double
    var body: some View {
        ZStack {
            Rectangle().strokeBorder(Color.corail.opacity(0.75), lineWidth: 12).ignoresSafeArea()
            Image(systemName: "arrowtriangle.up.fill").font(.system(size: 58 * k)).foregroundStyle(Color.corail).shadow(color: .nuit, radius: 5).offset(y: -128 * k).rotationEffect(.radians(Double(angle)))
        }.allowsHitTesting(false)
    }
}
struct JeuTresor: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    var body: some View {
        let T = m.trame, M = m.salon["monde"], cache = M["moi"].s == "cache", i = M["chercheurs"].l.firstIndex { $0[0].id == m.moi }, moi = i.map { T["k"][$0] } ?? J(nil), h = T["h"].d / 100, ouvre = T["l"].d / 100
        ZStack {
            if cache, T["e"].i == 0 {
                VStack { Spacer(); Button(m.pose.texte) { if let s = m.monde.cachette { m.agir(["type": "jeu", "v": ["cache": s]]) } }.buttonStyle(Bouton(couleur: m.pose.ok ? .beurre : .corail)).disabled(!m.pose.ok) }.padding(16)
            } else if T["e"].i == 0 {
                VStack(spacing: 14) { Text("🙈").font(.system(size: 90 * k)); Text("Retourne-toi !").texte(38, .black); Text("On cache deux coffres. L’un des deux mord.").texte(18, .semibold) }.multilineTextAlignment(.center).padding(30).plaque(.nuit.opacity(0.94))
            } else if cache { VStack { Spacer(); Consigne(t: "Pas un mot, pas un regard. Plus ils mettent de temps, plus tu gagnes.") }.padding(16) }
            else if !moi[3].nul { VStack { Spacer(); Consigne(t: "Trouvé en \(moi[3].d.virgule) s. Ne dis rien aux autres !", c: .menthe) }.padding(16) }
            else {
                if ouvre > 0 { ZStack { Circle().stroke(Color.nuit.opacity(0.6), lineWidth: 12); Circle().trim(from: 0, to: ouvre).stroke(Color.beurre, style: .init(lineWidth: 12, lineCap: .round)).rotationEffect(.degrees(-90)) }.frame(width: 130 * k) }
                VStack(spacing: 12) {
                    Spacer(); Consigne(t: moi[4].i > 0 ? "Mordu ! Encore \(moi[4].i) s" : ouvre > 0 ? "Ne bouge plus, ça s’ouvre…" : T["x"].l.isEmpty ? chaleur(h) : T["x"].l.count > 1 ? "Deux coffres. Lequel mord ?" : "Un coffre ! Est-ce le vrai ? Vise-le de près.", c: moi[4].i > 0 ? .corail : .os)
                    HStack(spacing: 5) { ForEach(0..<12, id: \.self) { n in Capsule().fill(Double(n) / 12 < h ? Color(hue: 0.55 - 0.55 * Double(n) / 11, saturation: 0.75, brightness: 1) : .nuit.opacity(0.7)).frame(height: (16 + CGFloat(n) * 3) * k) } }.frame(height: 54 * k, alignment: .bottom).accessibilityLabel("Détecteur")
                }.padding(16)
            }
        }
    }
    private func chaleur(_ h: Double) -> String { h < 0.03 ? "Glacial. Avance doucement." : h < 0.3 ? "Froid" : h < 0.52 ? "Tiède" : h < 0.75 ? "Chaud !" : "Brûlant !" }
}
struct JeuLave: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        let T = m.trame, M = m.salon["monde"], w = M["marcheurs"].l.firstIndex { $0.id == m.moi }.map { T["w"][$0] } ?? J(nil), e = T["e"].i, ici = w[6].l.first { hypot($0[0].d - w[0].d, $0[1].d - w[1].d) < M["rayon"].d * 100 }, vaut = ici.map { M["valeurs"][$0[2].i].i }
        VStack(spacing: 10) {
            Spacer(); Text("Vague \(max(1, T["g"].i)) sur \(M["vagues"].i)").texte(15, .heavy).padding(.horizontal, 14).padding(.vertical, 7).plaque(.nuit.opacity(0.7))
            if w[6].l.isEmpty && e < 2 { Consigne(t: "Recule un peu vers le centre : la prochaine vague t’attend.") }
            else if e == 0 { Consigne(t: "Choisis ta pierre, sans rien dire. Une des trois va sauter.") }
            else if e == 1 { Consigne(t: w[5].b ? "Trop vite ! Cette vague ne compte plus." : vaut != nil ? "Reste là : cette pierre vaut \(vaut!)" : "Marche jusqu’à ta pierre", c: w[5].b ? .corail : vaut != nil ? .menthe : .os) }
            else { Consigne(t: "Ne bouge plus…") }
        }.padding(16)
    }
}

// ---------- résultats ----------
struct Verres: View {
    @EnvironmentObject var m: Modele
    var body: some View { ForEach(m.salon["verres"].l.indices, id: \.self) { i in let v = m.salon["verres"][i], j = m.joueur(v["id"].id); HStack(spacing: 10) { Text(v["boit"].b ? "🍺" : "🎭").font(.title); VStack(alignment: .leading) { Text(v["boit"].b ? "\(j["nom"].s) boit \(v["texte"].s)" : j["nom"].s).texte(18, .black); Text(v["boit"].b ? v["motif"].s : v["texte"].s).texte(15, .medium) }; Spacer(minLength: 0) }.padding(12).foregroundStyle(Color.nuit).plaque(.corail, rayon: 16) } }
}
struct Bilan: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        let L = m.salon["resultat"]["lignes"], l = m.joueurs.sorted { L[$0["id"].id]["points"].i > L[$1["id"].id]["points"].i }
        VStack {
            Sortie(); Spacer()
            VStack(spacing: 10) {
                Text(m.salon["resultat"]["titre"].s).texte(27, .black).multilineTextAlignment(.center); Verres()
                ForEach(l.indices, id: \.self) { i in let j = l[i], x = L[j["id"].id]; HStack { Jeton(j: j); VStack(alignment: .leading) { Text(j["nom"].s).texte(17, .heavy); Text(x["texte"].s).texte(14, .medium).opacity(0.85) }; Spacer(); Text("+\(x["points"].i)").texte(24, .black).foregroundStyle(Color.beurre) } }
                PretBouton(texte: "Continuer")
            }.padding(20).plaque()
        }.padding(16)
    }
}
struct Podium: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        VStack {
            Sortie(); Spacer()
            VStack(spacing: 10) {
                Text(m.salon["parole"].s).texte(30, .black).foregroundStyle(Color.beurre).multilineTextAlignment(.center)
                ForEach(m.salon["classement"].l.indices, id: \.self) { i in let c = m.salon["classement"][i]; HStack { Text("\(c["place"].i)").texte(24, .black).frame(width: 30); Jeton(j: c); Text(c["nom"].s).texte(18, .heavy); Spacer(); Text("\(c["pos"].i)").texte(22, .black) } }
                if m.chef { Button("Rejouer") { m.agir(["type": "rejouer"]) }.buttonStyle(Bouton()) }
            }.padding(20).plaque()
        }.padding(16)
    }
}
