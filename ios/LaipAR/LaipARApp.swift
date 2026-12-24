import SwiftUI

@main struct LaipARApp: App {
    @StateObject private var m = Modele()
    var body: some Scene {
        WindowGroup {
            Accueil().environmentObject(m).preferredColorScheme(.dark).tint(.beurre).onOpenURL { m.ouvrir($0) }
        }
    }
}
extension Color {
    static let nuit = Color(Formes.nuit), os = Color(Formes.os), corail = Color(Formes.corail), beurre = Color(Formes.beurre), menthe = Color(Formes.menthe)
    /// « #ff6a4d », tel que le PC donne la couleur d'un joueur.
    init(hexa: String) { let v = Int(hexa.dropFirst(), radix: 16) ?? 0xf6efdc; self.init(red: Double(v >> 16 & 255) / 255, green: Double(v >> 8 & 255) / 255, blue: Double(v & 255) / 255) }
}
