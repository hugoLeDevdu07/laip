import AVFoundation
import UIKit
import simd

/// Tous les bruits sont fabriqués ici, sans fichier. Ils sortent de l'endroit de la pièce où ça se passe : avec des écouteurs, on entend la Bête derrière soi.
@MainActor final class Sons {
    enum Nom: CaseIterable { case grogne, miam, filet, gratte, bip, gong, lave, bois, griffe, bravo, cale, spectre }
    private let moteur = AVAudioEngine(), espace = AVAudioEnvironmentNode()
    private var joueurs: [AVAudioPlayerNode] = [], tampons: [Nom: AVAudioPCMBuffer] = [:], tour = 0, pret = false
    private let leger = UIImpactFeedbackGenerator(style: .light), fort = UIImpactFeedbackGenerator(style: .heavy), avis = UINotificationFeedbackGenerator()

    func demarrer() {
        guard !pret, let f = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 1) else { return }
        try? AVAudioSession.sharedInstance().setCategory(.playback, options: [.mixWithOthers]); try? AVAudioSession.sharedInstance().setActive(true)
        moteur.attach(espace); moteur.connect(espace, to: moteur.mainMixerNode, format: AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2))
        espace.distanceAttenuationParameters.referenceDistance = 1; espace.distanceAttenuationParameters.rolloffFactor = 0.6
        for _ in 0..<8 { let j = AVAudioPlayerNode(); moteur.attach(j); moteur.connect(j, to: espace, format: f); j.renderingAlgorithm = .HRTFHQ; joueurs.append(j) }
        for n in Nom.allCases { tampons[n] = Sons.fabriquer(n, f) }
        pret = relancer()
    }
    /// iOS arrête le moteur pendant un appel ou quand on branche des écouteurs.
    @discardableResult private func relancer() -> Bool { if moteur.isRunning { return true }; do { try moteur.start(); return true } catch { return false } }

    func ecouter(_ m: simd_float4x4) {
        espace.listenerPosition = AVAudio3DPoint(x: m.columns.3.x, y: m.columns.3.y, z: m.columns.3.z)
        espace.listenerVectorOrientation = AVAudio3DVectorOrientation(forward: AVAudio3DVector(x: -m.columns.2.x, y: -m.columns.2.y, z: -m.columns.2.z), up: AVAudio3DVector(x: 0, y: 1, z: 0))
    }
    /// `ici` : dans le monde d'ARKit. Sans lieu, le son vient de devant soi.
    func jouer(_ n: Nom, ici: SIMD3<Float>? = nil, volume: Float = 1) {
        guard pret, relancer(), let t = tampons[n] else { return }
        let j = joueurs[tour % joueurs.count]; tour += 1; j.stop()
        let o = espace.listenerPosition, d = espace.listenerVectorOrientation.forward
        j.position = ici.map { AVAudio3DPoint(x: $0.x, y: $0.y, z: $0.z) } ?? AVAudio3DPoint(x: o.x + d.x, y: o.y + d.y, z: o.z + d.z)
        j.volume = volume; j.scheduleBuffer(t, at: nil); j.play()
    }
    func toucher(_ force: CGFloat = 0.7) { leger.impactOccurred(intensity: force) }
    func cogner() { fort.impactOccurred() }
    func prevenir(_ t: UINotificationFeedbackGenerator.FeedbackType) { avis.notificationOccurred(t) }

    private static func fabriquer(_ n: Nom, _ f: AVAudioFormat) -> AVAudioPCMBuffer? {
        let duree: Double = switch n { case .grogne: 1.8; case .lave: 1.6; case .gong: 1.2; case .spectre: 1.5; case .bravo: 0.9; case .griffe: 0.5; case .cale: 0.5; case .filet: 0.4; case .gratte: 0.4; case .bois: 0.25; case .miam: 0.2; case .bip: 0.06 }
        let total = Int(duree * f.sampleRate); guard let b = AVAudioPCMBuffer(pcmFormat: f, frameCapacity: AVAudioFrameCount(total)), let s = b.floatChannelData?[0] else { return nil }
        b.frameLength = AVAudioFrameCount(total); var phase = 0.0, bas = 0.0
        func note(_ t: Double, _ l: [(Double, Double)]) -> Double { var v = 0.0; for (k, x) in l.enumerated() where t >= x.1 { let u = t - x.1, fin = k + 1 < l.count ? l[k + 1].1 : duree; if t < fin + 0.05 { v += sin(2 * .pi * x.0 * u) * exp(-u * 7) } }; return v }
        for i in 0..<total {
            let t = Double(i) / f.sampleRate, u = t / duree, bruit = Double.random(in: -1...1); var v = 0.0
            switch n {
            case .grogne: phase += (62 + 14 * sin(t * 5) + 9 * sin(t * 31)) / f.sampleRate; bas += (bruit - bas) * 0.05; v = tanh((2 * (phase - phase.rounded(.down)) - 1) * 1.6 * (0.7 + 0.3 * sin(t * 2 * .pi * 23)) + bas * 3) * sin(.pi * min(1, u * 1.1)) * 0.9
            case .lave: bas += (bruit - bas) * 0.03; v = tanh(bas * 9) * exp(-t * 1.8) + 0.5 * sin(2 * .pi * 46 * t) * exp(-t * 2.4)
            case .gong: v = (sin(2 * .pi * 392 * t) + 0.6 * sin(2 * .pi * 588 * t) + 0.3 * sin(2 * .pi * 1041 * t)) * exp(-t * 4) * 0.5
            case .bravo: v = note(t, [(523, 0), (659, 0.12), (784, 0.24), (1047, 0.36)]) * 0.6
            case .spectre: phase += (430 + 90 * sin(t * 4.2) - 120 * u) / f.sampleRate; bas += (bruit - bas) * 0.08; v = (sin(2 * .pi * phase) * 0.3 + sin(4.02 * .pi * phase) * 0.12 + bas * 0.5) * sin(.pi * u)
            case .cale: v = note(t, [(659, 0), (988, 0.13)]) * 0.6
            case .griffe: bas += (bruit - bas) * 0.35; v = bas * exp(-t * 9) * 1.6 + sin(2 * .pi * 90 * t) * exp(-t * 14)
            case .filet: phase += (300 + 1400 * u) / f.sampleRate; v = sin(2 * .pi * phase) * (1 - u) * 0.6
            case .gratte: bas += (bruit - bas) * 0.5; v = bas * (sin(t * 2 * .pi * 17) > 0.2 ? 1 : 0.05) * 0.6
            case .bois: v = (sin(2 * .pi * 170 * t) + 0.5 * sin(2 * .pi * 410 * t)) * exp(-t * 26) * 0.9
            case .miam: phase += (u < 0.5 ? 620 : 860) / f.sampleRate; v = sin(2 * .pi * phase) * exp(-t * 12) * 0.6
            case .bip: v = sin(2 * .pi * 1180 * t) * (1 - u) * 0.35
            }
            s[i] = Float(max(-1, min(1, v)) * min(1, Double(total - i) / 300) * min(1, Double(i) / 60))
        }
        return b
    }
}
