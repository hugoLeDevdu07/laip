import SwiftUI

/// Ce que l'application sait : l'état du PC, et ce qu'il faut afficher par-dessus la caméra.
@MainActor final class Modele: ObservableObject {
    struct Bulle: Equatable { var texte: String; var bien: Bool; let n: Int }
    let serveur = Serveur(), sons = Sons()
    lazy var monde = Monde(self)
    @Published private(set) var etat = J(nil)
    @Published private(set) var trame = J(nil)
    @Published private(set) var lie = false
    @Published private(set) var connecte = false
    @Published var message: String?
    @Published var bulle: Bulle?
    // Ce que mesure Monde.
    @Published var calage = Calage()
    @Published var alerte: String?       // sécurité : passe devant tout le reste
    @Published var fleche: Float?        // vers où se tourner
    @Published var roue = Roue()
    @Published var feu: Float = 0        // les flammes sur l'écran, de 0 à 1 : on secoue pour les éteindre
    @Published var pose: (ok: Bool, texte: String) = (false, "Vise le sol ou un meuble")
    private var suite = 0

    struct Calage: Equatable { var camera = true, image: Float = 0, vu = false, sol = false, cale = false, lidar = false, conseil: String? }

    init() {
        connecte = serveur.connecte
        serveur.recu = { [weak self] in self?.recevoir($0) }
        serveur.lien = { [weak self] in self?.lie = $0 }
        if connecte { serveur.ecouter() }
    }

    var salon: J { etat["salon"] }
    var jeuAR: Bool { salon["ar"].b }
    var phase: String { salon["phase"].s }
    var moi: String { salon["moi"]["id"].id }
    var joueurs: [J] { salon["joueurs"].l }
    var fiche: J { joueur(moi) }
    var chef: Bool { salon["hote"].id == moi }
    var dansLaPiece: Bool { salon["moi"]["ar"].b }
    func joueur(_ id: String) -> J { joueurs.first { $0["id"].id == id } ?? J(nil) }

    private func recevoir(_ m: J) {
        switch m["type"].s {
        case "etat":
            etat = m
            if !salon["monde"].nul { trame = salon["monde"]["trame"] } else if !trame.nul { trame = J(nil) }
            monde.changer()
        case "trame":
            if m["raz"].b { trame = J(nil); monde.razer(); return }
            guard m["m"].i == salon["manche"].i, phase == "jeu" else { return }
            trame = m; for e in m["ev"].l { monde.evenement(e) }
        case "dehors": serveur.oublier(); connecte = false; etat = J(nil); message = "Ta session est terminée. Rouvre LAIP AR depuis la page LAIP."
        default: break
        }
    }

    func dire(_ t: String, bien: Bool = true) {
        suite += 1; let n = suite; withAnimation(.spring(duration: 0.25)) { bulle = Bulle(texte: t, bien: bien, n: n) }
        Task { try? await Task.sleep(nanoseconds: 1_900_000_000); if bulle?.n == n { withAnimation { bulle = nil } } }
    }
    /// Une action demandée du doigt : un refus du PC s'affiche tel quel.
    func agir(_ a: [String: Any]) { Task { do { try await serveur.agir(a) } catch { message = Modele.raison(error) } } }
    static func raison(_ e: Error) -> String { e is Refus ? e.localizedDescription : "Le PC ne répond pas. Es-tu sur le même Wi-Fi que lui ?" }

    // ---------- entrer ----------
    /// laip-ar://entrer?s=http://…:7777&c=… : le bouton « Ouvrir LAIP AR » de la page.
    func ouvrir(_ u: URL) {
        guard u.scheme == "laip-ar", let q = URLComponents(url: u, resolvingAgainstBaseURL: false)?.queryItems, let s = q.first(where: { $0.name == "s" })?.value.flatMap(Serveur.adresse), let c = q.first(where: { $0.name == "c" })?.value else { return }
        serveur.viser(s); entrer("/api/ar/entrer", ["code": c])
    }
    func entrer(_ chemin: String, _ corps: [String: Any]) {
        Task { do { serveur.entrer(try await serveur.demander(chemin, corps)); connecte = true; message = nil } catch { message = Modele.raison(error) } }
    }
    func changerDeJoueur() { Task { _ = try? await serveur.demander("/api/deconnexion", [:]); serveur.oublier(); connecte = false; etat = J(nil) } }
}
