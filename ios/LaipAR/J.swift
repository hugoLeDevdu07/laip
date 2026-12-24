import Foundation

/// Une valeur JSON que l'on parcourt sans tout décrire : le PC peut ajouter un champ sans casser l'application.
struct J: @unchecked Sendable {
    let v: Any?
    init(_ v: Any?) { self.v = v is NSNull ? nil : v }
    init(texte: String) { self.init(texte.data(using: .utf8).flatMap { try? JSONSerialization.jsonObject(with: $0, options: .fragmentsAllowed) }) }
    subscript(_ k: String) -> J { J((v as? [String: Any])?[k]) }
    subscript(_ i: Int) -> J { let l = v as? [Any]; return J(l.flatMap { i >= 0 && i < $0.count ? $0[i] : nil }) }
    var nul: Bool { v == nil }
    var d: Double { (v as? NSNumber)?.doubleValue ?? 0 }
    var f: Float { Float(d) }
    var i: Int { (v as? NSNumber)?.intValue ?? 0 }
    var b: Bool { (v as? NSNumber)?.boolValue ?? false }
    var s: String { v as? String ?? "" }
    var l: [J] { (v as? [Any])?.map { J($0) } ?? [] }
    /// Un identifiant de joueur : un nombre pour une personne, un texte pour un joueur IA.
    var id: String { (v as? NSNumber)?.stringValue ?? s }
}
