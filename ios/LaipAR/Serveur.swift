import Foundation

struct Refus: LocalizedError { let texte: String; let code: Int; var errorDescription: String? { texte } }

/// La liaison avec le PC : les mêmes adresses que la page web. Le PC pousse l'état et les images du jeu, l'application envoie des actions.
@MainActor final class Serveur {
    private(set) var base: URL?
    private(set) var jeton: String?
    var recu: ((J) -> Void)?
    var lien: ((Bool) -> Void)?
    private var ecoute: Task<Void, Never>?
    private var enVol = 0
    private let session: URLSession = {
        let c = URLSessionConfiguration.ephemeral
        c.httpMaximumConnectionsPerHost = 6; c.waitsForConnectivity = false; c.requestCachePolicy = .reloadIgnoringLocalCacheData
        return URLSession(configuration: c)
    }()

    init() {
        let d = UserDefaults.standard
        if let s = d.string(forKey: "serveur"), let u = URL(string: s) { base = u; jeton = d.string(forKey: "jeton") }
    }
    var connecte: Bool { base != nil && jeton != nil }

    /// Accepte « 192.168.1.20 », « 192.168.1.20:7777 » ou une adresse complète.
    nonisolated static func adresse(_ t: String) -> URL? {
        var s = t.trimmingCharacters(in: .whitespacesAndNewlines); guard !s.isEmpty else { return nil }
        if !s.contains("://") { s = "http://" + s }
        guard var c = URLComponents(string: s), let h = c.host, !h.isEmpty, ["http", "https"].contains(c.scheme) else { return nil }
        if c.port == nil, c.scheme == "http" { c.port = 7777 }
        c.path = ""; c.query = nil; c.fragment = nil
        return c.url
    }
    func viser(_ u: URL) { if u != base { jeton = nil }; base = u; garder() }
    private func garder() { UserDefaults.standard.set(base?.absoluteString, forKey: "serveur"); UserDefaults.standard.set(jeton, forKey: "jeton") }
    func oublier() { ecoute?.cancel(); jeton = nil; garder() }

    @discardableResult func demander(_ chemin: String, _ corps: [String: Any]? = nil) async throws -> J {
        guard let base, let u = URL(string: chemin, relativeTo: base) else { throw Refus(texte: "Aucun PC choisi.", code: 0) }
        var r = URLRequest(url: u, timeoutInterval: 6); r.setValue(jeton ?? "", forHTTPHeaderField: "x-jeton")
        if let corps { r.httpMethod = "POST"; r.setValue("application/json", forHTTPHeaderField: "content-type"); r.httpBody = try JSONSerialization.data(withJSONObject: corps) }
        let (d, rep) = try await session.data(for: r), j = J(try? JSONSerialization.jsonObject(with: d)), code = (rep as? HTTPURLResponse)?.statusCode ?? 0
        guard code == 200 else { throw Refus(texte: j["erreur"].s.isEmpty ? "Le PC a répondu \(code)." : j["erreur"].s, code: code) }
        return j
    }
    func entrer(_ r: J) { jeton = r["jeton"].s; garder(); ecouter() }

    func agir(_ a: [String: Any]) async throws { try await demander("/api/action", a) }
    func jouer(_ v: [String: Any]) async throws { try await agir(["type": "jeu", "v": v]) }
    /// Une position, dix fois par seconde. Si le Wi-Fi traîne, on en saute : la suivante sera plus juste.
    func position(_ v: [String: Any]) {
        guard enVol < 3 else { return }
        enVol += 1; Task { try? await jouer(v); enVol -= 1 }
    }

    func ecouter() {
        ecoute?.cancel()
        guard let base, let jeton, var c = URLComponents(url: base, resolvingAgainstBaseURL: false) else { return }
        c.path = "/api/flux"; c.queryItems = [URLQueryItem(name: "vue", value: "ar"), URLQueryItem(name: "t", value: jeton)]
        guard let u = c.url else { return }
        ecoute = Task { [weak self, session] in
            while !Task.isCancelled {
                do {
                    var r = URLRequest(url: u); r.timeoutInterval = 20 // le PC donne signe de vie toutes les huit secondes
                    let (flux, _) = try await session.bytes(for: r); self?.lien?(true)
                    for try await l in flux.lines where l.hasPrefix("data: ") { self?.recu?(J(texte: String(l.dropFirst(6)))) }
                } catch { if Task.isCancelled { return } }
                self?.lien?(false); try? await Task.sleep(nanoseconds: 1_000_000_000)
            }
        }
    }
}
