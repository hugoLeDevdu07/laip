import SwiftUI

extension Color { static let braise = Color(uiColor: Peuple.braise), rosee = Color(uiColor: Peuple.rosee); static func clan(_ k: Int) -> Color { k == 0 ? .braise : .rosee } }

/// Le géant pendant une nuit : un viseur, un mot sur ce qu'il a devant lui, et le geste qui sert tout de suite.
struct JeuNuit: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    private var rang: Int? { m.salon["monde"]["geants"].l.firstIndex { $0[0].id == m.moi } }
    var body: some View {
        let T = m.trame, M = m.salon["monde"], g = rang.map { T["g"][$0] } ?? J(nil), clan = rang.map { M["geants"][$0][1].i } ?? 0, rire = g[5].d / 10, souffle = g[6].d / 10, vise = g[7].s, lune = vise == "lune", tenue = T["l"][5 + clan].b
        ZStack {
            Circle().stroke(Color.nuit.opacity(0.55), lineWidth: 7).frame(width: 64 * k).overlay { Circle().stroke(vise.isEmpty ? Color.os : .beurre, lineWidth: 4); Circle().fill(vise.isEmpty ? Color.os : .beurre).frame(width: 7) }.opacity(rire > 0 || lune ? 0 : souffle > 0 ? 0.3 : 1)
            if let f = m.fleche, rire <= 0 { Image(systemName: "arrowtriangle.up.fill").font(.system(size: 60 * k)).foregroundStyle(Color.clan(clan)).shadow(color: .nuit, radius: 6).offset(y: -120 * k).rotationEffect(.radians(Double(f))).accessibilityLabel("Un des tiens t’appelle par là") }
            if rire > 0 { Rectangle().strokeBorder(Color.clan(1 - clan), lineWidth: 14).ignoresSafeArea(); Geste(icone: "hand.tap.fill", mot: "GRATTE-TOI !", c: .corail, reste: rire / 4) }
            else if lune && tenue { Cadran(r: m.roue) }
            VStack(spacing: 12) { Spacer(); if rire <= 0, souffle <= 0, let mot = action(vise) { Tape(mot: mot, c: vise.hasPrefix("m") ? .corail : .beurre) }; Consigne(t: rire > 0 ? "Hi hi hi ! Une plume te chatouille les pieds. Tape vite !" : souffle > 0 ? "Tu reprends ton souffle…" : phrase(vise, lune, tenue, clan)) }.padding(16)
        }.allowsHitTesting(false)
    }
    private func action(_ v: String) -> String? { v.hasPrefix("e") ? "TAPE !" : v.hasPrefix("m") ? "RENVERSE-LE !" : v == "chat" ? "ENDORS-LE !" : nil }
    private func phrase(_ v: String, _ lune: Bool, _ tenue: Bool, _ clan: Int) -> String {
        if lune { return tenue ? "Tourne le téléphone comme une clé" : "Appelle un Minuscule : il doit d’abord la tenir" }
        if v.hasPrefix("e") { return "Sa lumière tombera juste dessous" }; if v.hasPrefix("m") { return "Un rival ! Cinq tapes, et il lâche sa lumière" }; if v == "chat" { return "Trois tapes, et le chat s’endort" }
        if m.fleche != nil { return "Quelqu’un t’appelle : suis la flèche" }; if !m.trame["l"].nul { return "La Lune est par terre. Vise-la, un des tiens doit la tenir." }
        return "Vise une étoile et tape, près d’un des tiens"
    }
}
/// Le geste du moment, en bas : il ne cache pas ce que l'on vise.
struct Tape: View {
    let mot: String, c: Color; @State private var bat = false
    var body: some View {
        HStack(spacing: 10) { Image(systemName: "hand.tap.fill"); Text(mot) }.texte(27, .black).foregroundStyle(Color.nuit).padding(.horizontal, 24).padding(.vertical, 12).background(c, in: Capsule()).shadow(color: .nuit.opacity(0.5), radius: 8)
            .scaleEffect(bat ? 1.05 : 0.97).onAppear { withAnimation(.easeInOut(duration: 0.17).repeatForever(autoreverses: true)) { bat = true } }
    }
}
/// Le score des deux clans, le sien d'abord.
struct ScoreNuit: View {
    @EnvironmentObject var m: Modele
    var body: some View {
        let k = m.fiche["clan"].i, s = m.trame["s"]; HStack(spacing: 6) { ForEach([k, 1 - k], id: \.self) { q in Text("\(s[q].i)").texte(q == k ? 30 : 22, .black).monospacedDigit().foregroundStyle(Color.nuit).padding(.horizontal, 13).padding(.vertical, q == k ? 5 : 9).plaque(.clan(q), rayon: 16) } }.accessibilityElement(children: .ignore).accessibilityLabel("\(s[k].i) lumières contre \(s[1 - k].i)")
    }
}
/// Entre deux nuits, l'iPhone change de mains.
struct Echange: View {
    @EnvironmentObject var m: Modele; @Environment(\.echelle) private var k
    var body: some View {
        let d = m.salon["moi"]["donne"], j = m.fiche, clan = j["clan"].i
        ZStack {
            Color.nuit.opacity(0.9).ignoresSafeArea()
            VStack(spacing: 18) {
                if d.nul { Text("Garde ton iPhone").texte(38, .black); Text(m.salon["parole"].s).texte(18, .medium) }
                else if j["pret"].b { Text("Bienvenue, \(j["nom"].s)").texte(36, .black); Text("Tu es le géant des \(Peuple.noms[clan]). On attend les autres.").texte(19, .semibold) }
                else {
                    Text("Donne cet iPhone à").texte(30, .black); Jeton(j: j, t: 170); Text(j["nom"].s).texte(46, .black).lineLimit(1).minimumScaleFactor(0.5)
                    Text("Nouveau géant des \(Peuple.noms[clan])").texte(19, .heavy).foregroundStyle(Color.nuit).padding(.horizontal, 16).padding(.vertical, 8).background(Color.clan(clan), in: Capsule())
                    Button("C’est moi, \(j["nom"].s)") { m.agir(["type": "pret"]) }.buttonStyle(Bouton()).padding(.top, 10)
                }
            }.multilineTextAlignment(.center).padding(26)
        }
    }
}
/// Les règles d'une nuit, trois au plus.
enum ReglesNuit {
    static func lire(_ nuit: String) -> [(String, String)] {
        let etoile = ("⭐", "Vise une étoile et tape : sa lumière tombe. Un Minuscule de ton clan la rapporte au village."), rival = ("💥", "Vise un rival chargé : cinq tapes le renversent."), plume = ("🪶", "On te chatouille les pieds ? Tape vite l’écran pour te gratter.")
        let lune = ("🌙", "La Lune va tomber. Un des tiens la tient, tu la vises, et tu tournes le téléphone comme une clé."), chat = ("🐈‍⬛", "Le chat court après les Minuscules chargés. Trois tapes l’endorment.")
        return switch nuit { case "lune": [lune, etoile, rival]; case "chat": [chat, etoile, rival]; case "lunechat": [lune, chat, etoile]; case "averse": [("🌧️", "Une lumière tombée s’éteint en 7 secondes. Décroche les étoiles juste au-dessus des tiens."), etoile, plume]; default: [etoile, rival, plume] }
    }
}
