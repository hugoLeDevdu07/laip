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
    private var ouverts: [J] { m.etat["salons"].l.filter { ["traque", "tresor", "lave", "minuscules"].contains($0["jeu"].s) } }
    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                Enseigne()
                if !m.salon.nul { Text("« \(m.salon["nomJeu"].s) » se joue sur la page LAIP, pas ici.").texte(19, .bold) }
                if ouverts.isEmpty { Text("Aucune partie en réalité augmentée pour l’instant. Lance La Traque, Le Trésor, Sol en lave ou La Nuit des Minuscules depuis la page LAIP : elle apparaîtra ici.").texte(18, .medium) }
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
    func makeUIView(context: Context) -> UIView { m.monde.ouvrirVue() }
    func updateUIView(_ v: UIView, context: Context) {}
    static func dismantleUIView(_ v: UIView, coordinator: Modele) { Task { @MainActor in coordinator.monde.fermerVue(v) } }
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
            case "echange": Echange()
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
                if ["annonce", "echange", "jeu", "bilan"].contains(m.phase) { Button(m.salon["pause"].b ? "Reprendre" : "Mettre en pause") { m.agir(["type": "pause"]) } }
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
    /// Trois règles au plus, chacune avec son image : on les lit debout, en deux secondes.
    private var regles: [(String, String)] {
        switch m.salon["jeu"].s {
        case "traque": switch m.salon["monde"]["ambiance"].s {
            case "nuit": [("🔦", "Il fait nuit. Ta lampe n’éclaire que le milieu de l’écran : cherche leurs yeux."), ("🔨", "La Bête repoussée reste sonnée. Vise-la et tape, tape, tape : +1."), ("🌟", "Un petit doré passe une seule fois. Il vaut 2 points.")]
            case "rage": [("😡", "La Bête est enragée : elle attaque deux fois plus souvent."), ("👀", "Regarde-la en face : +1. Puis tape dessus tant qu’elle est sonnée : encore +1."), ("🕸️", "Filet coincé après une griffe ? Tape vite l’écran pour le démêler.")]
            default: [("🎯", "Garde un petit monstre dans le cercle. Dès qu’il est plein, tape l’écran : +1."), ("👀", "La Bête gronde ? Tourne-toi vers elle et regarde-la : +1. Puis tape dessus. Sinon elle te griffe : −1."), ("🛋️", "Tu n’as pas à te cacher. Ce sont eux qui filent sous les meubles.")]
            }
        case "minuscules": ReglesNuit.lire(m.salon["nuit"].s)
        case "tresor": m.salon["monde"]["moi"].s == "cache" ? [("🗝️", "C’est toi qui caches : un vrai coffre, puis un faux qui mord."), ("👻", "Ensuite, vise le sol et tape : ton fantôme y va, et brouille leurs détecteurs."), ("⏳", "Plus ils mettent de temps à trouver le vrai, plus tu gagnes.")] : [("📳", "Suis les battements du détecteur. Un parchemin te montre la direction du vrai coffre."), ("👻", "Un fantôme brouille tout ? Vise-le et tape quatre fois."), m.salon["monde"]["serrure"].s == "sable" ? ("🏜️", "Les coffres sont ensablés : tape vite l’écran pour les dégager. L’un des deux mord.") : m.salon["monde"]["serrure"].s == "roue" ? ("🔐", "Tourne le téléphone comme une clé, et arrête-toi sur chaque cran. Un des deux coffres mord.") : ("🦷", "Tape vite pour forcer un coffre. Un des deux mord : tape encore pour qu’il te lâche.")]
        default: [("👣", "Va sur la pierre de ton choix avant la fin du décompte. Tape l’écran pour la valider."), ("🌋", "Une des trois va sauter. Si ce n’est pas la tienne, tu gagnes son chiffre."), ("🔥", "Tu as pris feu ? Tape l’écran pour l’éteindre.")]
        }
    }
    var body: some View {
        VStack {
            Sortie(); Spacer()
            VStack(spacing: 14) {
                if m.salon["total"].i > 1 { Text("Manche \(m.salon["manche"].i) sur \(m.salon["total"].i)").texte(16, .heavy).foregroundStyle(Color.beurre) }
                Text(m.salon["parole"].s).texte(26, .black).fixedSize(horizontal: false, vertical: true); VStack(alignment: .leading, spacing: 11) { ForEach(regles.indices, id: \.self) { i in HStack(alignment: .top, spacing: 12) { Text(regles[i].0).texte(26); Text(regles[i].1).texte(17, .semibold).multilineTextAlignment(.leading).fixedSize(horizontal: false, vertical: true) } } }.frame(maxWidth: .infinity, alignment: .leading)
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
            switch m.salon["jeu"].s { case "traque": JeuTraque(); case "tresor": JeuTresor(); case "minuscules": JeuNuit(); default: JeuLave() }
            VStack(spacing: 12) {
                HStack(alignment: .center) {
                    if m.salon["jeu"].s != "lave" || m.trame["e"].i == 1 { Text("\(Int(m.trame["t"].d.rounded(.up)))").texte(34, .black).monospacedDigit().frame(minWidth: 60).padding(.horizontal, 12).padding(.vertical, 4).plaque() }
                    if m.salon["jeu"].s == "minuscules" { ScoreNuit() } else { Text("\(points) pt\(points > 1 ? "s" : "")").texte(22, .black).foregroundStyle(Color.beurre).padding(.horizontal, 14).padding(.vertical, 10).plaque() }; Spacer(); Sortie().frame(width: 50)
                }
                if let b = m.bulle { Text(b.texte).texte(27, .black).foregroundStyle(Color.nuit).padding(.horizontal, 20).padding(.vertical, 10).plaque(b.bien ? .menthe : .corail).transition(.scale.combined(with: .opacity)).id(b.n) }
                Spacer()
            }.padding(.horizontal, 16).padding(.top, 6)
        }.contentShape(Rectangle()).onTapGesture { m.monde.taper() }
    }
}
struct Consigne: View { let t: String; var c = Color.os; var body: some View { Text(t).texte(20, .heavy).foregroundStyle(c).multilineTextAlignment(.center).padding(.horizontal, 20).padding(.vertical, 14).plaque() } }

/// Un geste à faire tout de suite : le mot remplit le milieu de l'écran et bat au rythme voulu.
struct Geste: View {
    let icone: String, mot: String; var c = Color.beurre, reste: Double?
    @Environment(\.echelle) private var k; @State private var bat = false
    var body: some View {
        VStack(spacing: 8) {
            Image(systemName: icone).font(.system(size: 54 * k, weight: .heavy)); Text(mot).texte(40, .black)
            if let reste { Capsule().fill(Color.nuit.opacity(0.3)).frame(width: 190 * k, height: 14).overlay(alignment: .leading) { Capsule().fill(Color.nuit).frame(width: 190 * k * max(0, min(1, reste))) } }
        }.foregroundStyle(Color.nuit).padding(.horizontal, 26).padding(.vertical, 18).background(c, in: RoundedRectangle(cornerRadius: 30, style: .continuous)).shadow(color: .nuit.opacity(0.5), radius: 10)
            .scaleEffect(bat ? 1.07 : 0.96).onAppear { withAnimation(.easeInOut(duration: 0.17).repeatForever(autoreverses: true)) { bat = true } }.allowsHitTesting(false)
    }
}
struct JeuTraque: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    var body: some View {
        let c = m.salon["monde"]["chasseurs"].l.firstIndex { $0.id == m.moi }.map { m.trame["c"][$0] } ?? J(nil), charge = c[5].d / 100, tient = !c[4].nul && c[4].i != -1, bloque = c[6].i, coince = c[9].b, sonnee = m.trame["b"][2].i == 3 && bloque == 0, menace = m.fleche != nil && m.trame["b"][2].i == 2, face = m.trame["b"][5].d / 100, plein = tient && charge >= 1 && !menace && !sonnee
        ZStack {
            // Le viseur : un cercle qui se referme pendant que le filet se tend.
            ZStack {
                Circle().stroke(Color.nuit.opacity(0.55), lineWidth: 9); Circle().stroke(tient ? Color.corail : .os, lineWidth: 4)
                Circle().trim(from: 0, to: charge).stroke(Color.beurre, style: .init(lineWidth: 11, lineCap: .round)).rotationEffect(.degrees(-90)); Circle().fill(tient ? Color.beurre : .os).frame(width: 7)
            }.frame(width: 150 * k * (1 - 0.22 * charge)).opacity(bloque > 0 ? 0.25 : 1)
            if let f = m.fleche { Menace(angle: f, face: menace ? face : 0) }
            if sonnee, m.fleche == nil { Geste(icone: "hammer.fill", mot: "TAPE LA BÊTE !", reste: m.trame["b"][6].d / 100).offset(y: 185 * k) }
            if coince && !menace { Geste(icone: "hand.tap.fill", mot: "DÉMÊLE !", c: .corail, reste: Double(bloque) / 5) } else if plein { Geste(icone: "hand.tap.fill", mot: "TAPE !").offset(y: 165 * k) }
            VStack { Spacer(); if menace { VStack(spacing: 4) { Text("LA BÊTE ATTAQUE").texte(25, .black); Text(face > 0 ? "Oui, regarde-la encore !" : "Suis la flèche et regarde-la en face").texte(19, .bold); Text("\(max(0, Int(m.trame["b"][4].d.rounded(.up)))) s avant la griffe").texte(16, .heavy) }.multilineTextAlignment(.center).foregroundStyle(Color.nuit).padding(18).frame(maxWidth: .infinity).plaque(face > 0 ? .menthe : .corail) }
                else { Consigne(t: sonnee ? "Elle est sonnée ! Vise-la et tape vite" : coince ? "Ton filet est coincé : tape vite" : bloque > 0 ? "Filet prêt dans \(bloque) s" : plein ? "Lance ton filet !" : tient ? "Garde-le dans le cercle…" : "Cherche un petit monstre, et regarde sous les meubles.") } }.padding(16)
        }
    }
}
/// Où est la Bête, et depuis combien de temps on lui fait face : le cercle vert se remplit, elle recule.
struct Menace: View {
    @Environment(\.echelle) private var k; let angle: Float, face: Double
    var body: some View {
        ZStack {
            Rectangle().strokeBorder((face > 0 ? Color.menthe : .corail).opacity(0.8), lineWidth: 14).ignoresSafeArea()
            Circle().trim(from: 0, to: face).stroke(Color.menthe, style: .init(lineWidth: 16, lineCap: .round)).rotationEffect(.degrees(-90)).frame(width: 180 * k)
            if face <= 0 { Image(systemName: "arrowtriangle.up.fill").font(.system(size: 76 * k)).foregroundStyle(Color.corail).shadow(color: .nuit, radius: 6).offset(y: -128 * k).rotationEffect(.radians(Double(angle))) }
        }.allowsHitTesting(false)
    }
}
struct JeuTresor: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    var body: some View {
        let T = m.trame, M = m.salon["monde"], cache = M["moi"].s == "cache", i = M["chercheurs"].l.firstIndex { $0[0].id == m.moi }, moi = i.map { T["k"][$0] } ?? J(nil), h = T["h"].d / 100, ouvre = T["l"].d / 100, devant = T["f"].b, serrure = M["serrure"].s, spectre = T["s"].b && !devant, brouille = T["b"].b, mordu = moi[4].i
        ZStack {
            if cache, T["e"].i == 0 {
                VStack { Spacer(); Button(m.pose.texte) { if let s = m.monde.cachette { m.agir(["type": "jeu", "v": ["cache": s]]) } }.buttonStyle(Bouton(couleur: m.pose.ok ? .beurre : .corail)).disabled(!m.pose.ok) }.padding(16)
            } else if T["e"].i == 0 {
                VStack(spacing: 14) { Text("🙈").font(.system(size: 90 * k)); Text("Retourne-toi !").texte(38, .black); Text("On cache deux coffres. L’un des deux mord.").texte(18, .semibold) }.multilineTextAlignment(.center).padding(30).plaque(.nuit.opacity(0.94))
            } else if cache {
                Image(systemName: "plus.circle").font(.system(size: 54 * k, weight: .bold)).foregroundStyle(Color.menthe).shadow(color: .nuit, radius: 5)
                VStack { Spacer(); Consigne(t: T["g"].nul ? "Ton fantôme arrive. Pas un mot, pas un regard." : "Vise le sol et tape : ton fantôme y va et brouille leurs détecteurs.") }.padding(16)
            }
            else if !moi[3].nul { VStack { Spacer(); Consigne(t: "Trouvé en \(moi[3].d.virgule) s. Ne dis rien aux autres !", c: .menthe) }.padding(16) }
            else {
                if ouvre > 0 { ZStack { Circle().stroke(Color.nuit.opacity(0.6), lineWidth: 12); Circle().trim(from: 0, to: ouvre).stroke(Color.beurre, style: .init(lineWidth: 12, lineCap: .round)).rotationEffect(.degrees(-90)) }.frame(width: 130 * k) }
                if mordu > 0 { Geste(icone: "hand.tap.fill", mot: "TAPE !", c: .corail, reste: Double(mordu) / 9) } else if devant {
                    if serrure == "roue" { Cadran(r: m.roue) } else if serrure == "sable" { Geste(icone: "hand.tap.fill", mot: "CREUSE !").offset(y: 150 * k) } else { Geste(icone: "hand.tap.fill", mot: "TAPE VITE !").offset(y: 150 * k) }
                } else if spectre { Geste(icone: "hand.tap.fill", mot: "CHASSE-LE !", c: .menthe, reste: 1 - T["g"][2].d / 100).offset(y: 165 * k) }
                VStack(spacing: 12) {
                    Spacer(); Consigne(t: mordu > 0 ? "Il te tient ! Tape vite pour qu’il lâche." : devant ? (serrure == "roue" ? "Tourne le téléphone comme une clé" : serrure == "sable" ? "Tape vite pour enlever le sable" : "Force la serrure") : brouille ? "Le fantôme brouille ton détecteur" : T["x"].l.isEmpty ? chaleur(h) : T["x"].l.count > 1 ? "Deux coffres. Lequel mord ?" : "Un coffre ! Est-ce le vrai ? Approche-toi et vise-le.", c: mordu > 0 ? .corail : .os)
                    HStack(spacing: 5) { ForEach(0..<12, id: \.self) { n in Capsule().fill(Double(n) / 12 < h ? Color(hue: 0.55 - 0.55 * Double(n) / 11, saturation: 0.75, brightness: 1) : .nuit.opacity(0.7)).frame(height: (16 + CGFloat(n) * 3) * k) } }.frame(height: 54 * k, alignment: .bottom).accessibilityLabel("Détecteur")
                }.padding(16)
            }
        }
    }
    private func chaleur(_ h: Double) -> String { h < 0.03 ? "Glacial. Avance doucement." : h < 0.3 ? "Froid" : h < 0.52 ? "Tiède" : h < 0.75 ? "Chaud !" : "Brûlant !" }
}
/// La roue de la crypte : l'aiguille suit le téléphone, le cran s'allume quand on est dessus.
struct Cadran: View {
    @Environment(\.echelle) private var k; let r: Roue
    var body: some View {
        ZStack {
            Circle().fill(Color.nuit.opacity(0.72)); Circle().stroke(Color.beurre, lineWidth: 7)
            ForEach(0..<24, id: \.self) { i in Capsule().fill(Color.os.opacity(0.6)).frame(width: 3, height: i % 6 == 0 ? 20 : 11).offset(y: -98 * k).rotationEffect(.degrees(Double(i) * 15)) }
            Circle().trim(from: 0, to: CGFloat(Roue.jeu / .pi)).stroke(r.dessus ? Color.menthe : .corail, style: .init(lineWidth: 22, lineCap: .round)).frame(width: 178 * k).rotationEffect(.radians(-Double.pi / 2 - Double(r.but) - Double(Roue.jeu)))
            Capsule().fill(r.dessus ? Color.menthe : .os).frame(width: 9, height: 84 * k).offset(y: -42 * k).rotationEffect(.radians(-Double(r.angle))); Circle().fill(Color.beurre).frame(width: 30 * k)
            if r.tenue > 0 { Circle().trim(from: 0, to: CGFloat(r.tenue / Roue.temps)).stroke(Color.menthe, lineWidth: 9).rotationEffect(.degrees(-90)).frame(width: 60 * k) }
        }.frame(width: 226 * k, height: 226 * k).allowsHitTesting(false).accessibilityLabel(r.dessus ? "Sur le cran, ne bouge plus" : "Tourne le téléphone")
    }
}
struct JeuLave: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    var body: some View {
        let T = m.trame, M = m.salon["monde"], w = M["marcheurs"].l.firstIndex { $0.id == m.moi }.map { T["w"][$0] } ?? J(nil), e = T["e"].i, ici = w[6].l.first { hypot($0[0].d - w[0].d, $0[1].d - w[1].d) < M["rayon"].d * 100 }, valeur = { (i: Int) in M["valeurs"][i].i }, valide = ici != nil && !w[8].nul && w[8].i == ici![2].i
        ZStack {
            if let f = m.fleche { Image(systemName: "arrowtriangle.up.fill").font(.system(size: 70 * k)).foregroundStyle(Color.corail).shadow(color: .nuit, radius: 6).offset(y: -128 * k).rotationEffect(.radians(Double(f))).allowsHitTesting(false).accessibilityLabel("Le Titan est par là") }
            if m.feu > 0 { Flammes(force: Double(m.feu)).ignoresSafeArea(); Geste(icone: "iphone.radiowaves.left.and.right", mot: "SECOUE !", c: .beurre, reste: Double(m.feu)) }
            VStack(spacing: 10) {
                Spacer(); Text("Vague \(min(M["vagues"].i, max(1, T["g"].i + (e == 0 ? 1 : 0)))) sur \(M["vagues"].i)\(["brume": "  ·  BRUME", "derive": "  ·  DÉRIVE", "double": "  ·  ×2", "titan": "  ·  TITAN ×3"][T["k"].s] ?? "")").texte(15, .heavy).padding(.horizontal, 14).padding(.vertical, 7).plaque(.nuit.opacity(0.7))
                if e == 0 { Consigne(t: "Les volcans choisissent en secret la pierre qui va sauter. Les tiennes arrivent.") }
                else if e == 1 {
                    if w[6].l.isEmpty { Consigne(t: "Recule un peu vers le centre : la prochaine vague t’attend.") }
                    else if w[5].b { Consigne(t: "Trop vite ! Cette vague ne compte plus.", c: .corail) }
                    else if let ici { Consigne(t: valide ? "Pierre à \(valeur(ici[2].i)) validée. Reste dessus !" : "Tu es sur la pierre à \(valeur(ici[2].i)). Tape l’écran pour la valider.", c: valide ? .menthe : .beurre) }
                    else { Consigne(t: "Va sur la pierre de ton choix") }
                } else if !w[7].nul { Consigne(t: resume(w[7], valeur), c: w[7][1].i > 0 ? .menthe : .corail) }
            }.padding(16)
        }
    }
    private func resume(_ r: J, _ valeur: (Int) -> Int) -> String {
        let saute = "La pierre à \(valeur(max(0, r[2].i))) a sauté.", sur = r[3].i
        return switch r[0].s { case "sec": saute + " Tu étais sur la \(valeur(sur)) : +\(r[1].i)"; case "brule": "Ta pierre à \(valeur(sur)) a sauté : 0 point"; case "court": "Tu as couru : 0 point"; case "absent": "Reviens vers le centre pour la prochaine vague."; default: saute + " Tu n’étais sur aucune : 0 point" }
    }
}
/// Des langues de feu montent du bas de l'écran. Plus on tape, plus elles baissent.
struct Flammes: View {
    let force: Double
    var body: some View {
        TimelineView(.animation) { h in
            Canvas { g, t in
                let s = h.date.timeIntervalSinceReferenceDate, couches: [(Color, Double)] = [(.corail, 1), (Color(red: 1, green: 0.6, blue: 0.18), 0.72), (.beurre, 0.42)]
                for (c, part) in couches {
                    var p = Path(); p.move(to: CGPoint(x: 0, y: t.height)); let n = 9, l = t.width / Double(n)
                    for i in 0..<n {
                        let bord = 0.75 + 0.5 * abs(Double(i) - Double(n - 1) / 2) / (Double(n) / 2), haut = t.height * 0.42 * force * part * bord * (0.72 + 0.28 * sin(s * 7 + Double(i) * 2.1 + part * 3)), x = Double(i) * l, pointe = x + l / 2 + l * 0.35 * sin(s * 5 + Double(i) * 1.7), creux = t.height - haut * 0.35
                        p.addLine(to: CGPoint(x: x, y: creux)); p.addQuadCurve(to: CGPoint(x: pointe, y: t.height - haut), control: CGPoint(x: x - l * 0.1, y: t.height - haut * 0.7)); p.addQuadCurve(to: CGPoint(x: x + l, y: creux), control: CGPoint(x: x + l * 1.1, y: t.height - haut * 0.7))
                    }
                    p.addLine(to: CGPoint(x: t.width, y: t.height)); p.closeSubpath(); g.fill(p, with: .color(c.opacity(0.85)))
                }
            }
        }.allowsHitTesting(false).accessibilityHidden(true)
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
                if !m.salon["moi"]["tenu"].nul { Text("Cet iPhone est à \(m.salon["moi"]["tenu"].s). Rends-le !").texte(19, .heavy).multilineTextAlignment(.center).foregroundStyle(Color.nuit).padding(12).frame(maxWidth: .infinity).plaque(.corail, rayon: 14) }
                Text(m.salon["parole"].s).texte(30, .black).foregroundStyle(Color.beurre).multilineTextAlignment(.center)
                ForEach(m.salon["classement"].l.indices, id: \.self) { i in let c = m.salon["classement"][i]; HStack { Text("\(c["place"].i)").texte(24, .black).frame(width: 30); Jeton(j: c); Text(c["nom"].s).texte(18, .heavy); Spacer(); Text("\(c["pos"].i)").texte(22, .black) } }
                if m.chef { Button("Rejouer") { m.agir(["type": "rejouer"]) }.buttonStyle(Bouton()) }
            }.padding(20).plaque()
        }.padding(16)
    }
}
