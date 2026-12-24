import Metal
import RealityKit

/// La lumière des jeux, posée sur l'image finie : ce qui brille déborde en halo, l'air tremble au-dessus de la lave, les bords se teintent quand ça chauffe.
/// Écrit en Metal et compilé au lancement. Si le téléphone refuse une étape, l'image passe telle quelle : on joue sans halo.
final class Rendu: @unchecked Sendable {
    struct Reglage { var halo: Float = 0.9, chaleur: Float = 0, bord = SIMD4<Float>(1, 0.25, 0.08, 0), nuit: Float = 0 }
    private struct Donnees { var temps: Float, halo: Float, chaleur: Float, nuit: Float; var bord: SIMD4<Float>, pas: SIMD2<Float> = .zero, reste: SIMD2<Float> = .zero }
    private let appareil: MTLDevice, clair: MTLComputePipelineState, flou: MTLComputePipelineState, melange: MTLComputePipelineState, verrou = NSLock()
    private var a: MTLTexture?, b: MTLTexture?, voulu = Reglage()
    var reglage: Reglage { get { verrou.withLock { voulu } } set { verrou.withLock { voulu = newValue } } }

    init?(_ appareil: MTLDevice) {
        guard let l = try? appareil.makeLibrary(source: Rendu.source, options: nil) else { return nil }
        func etape(_ n: String) -> MTLComputePipelineState? { l.makeFunction(name: n).flatMap { try? appareil.makeComputePipelineState(function: $0) } }
        guard let c = etape("clair"), let f = etape("flou"), let m = etape("melange") else { return nil }
        self.appareil = appareil; clair = c; flou = f; melange = m
    }
    /// Quatre passes : ce qui brille, en quart de taille ; un flou en large, un flou en haut ; puis le mélange.
    func peindre(_ tampon: MTLCommandBuffer, _ source: MTLTexture, _ cible: MTLTexture, temps: Float) {
        let r = reglage, l = max(1, source.width / 4), h = max(1, source.height / 4)
        if a?.width != l || a?.height != h {
            let d = MTLTextureDescriptor.texture2DDescriptor(pixelFormat: .rgba16Float, width: l, height: h, mipmapped: false); d.usage = [.shaderRead, .shaderWrite]; d.storageMode = .private
            a = appareil.makeTexture(descriptor: d); b = appareil.makeTexture(descriptor: d)
        }
        guard cible.usage.contains(.shaderWrite), let a, let b, let e = tampon.makeComputeCommandEncoder() else { return recopier(tampon, source, cible) }
        var d = Donnees(temps: temps, halo: r.halo, chaleur: r.chaleur, nuit: r.nuit, bord: r.bord)
        func passe(_ p: MTLComputePipelineState, _ t: [MTLTexture], _ vers: MTLTexture, _ pas: SIMD2<Float> = .zero) {
            d.pas = pas; e.setComputePipelineState(p); for (i, x) in t.enumerated() { e.setTexture(x, index: i) }; e.setTexture(vers, index: t.count); e.setBytes(&d, length: MemoryLayout<Donnees>.stride, index: 0)
            let w = p.threadExecutionWidth, g = max(1, p.maxTotalThreadsPerThreadgroup / w); e.dispatchThreadgroups(MTLSize(width: (vers.width + w - 1) / w, height: (vers.height + g - 1) / g, depth: 1), threadsPerThreadgroup: MTLSize(width: w, height: g, depth: 1))
        }
        passe(clair, [source], a); passe(flou, [a], b, [1.6 / Float(l), 0]); passe(flou, [b], a, [0, 1.6 / Float(h)]); passe(flou, [a], b, [3.6 / Float(l), 0]); passe(flou, [b], a, [0, 3.6 / Float(h)])
        passe(melange, [source, a], cible); e.endEncoding()
    }
    private func recopier(_ tampon: MTLCommandBuffer, _ s: MTLTexture, _ c: MTLTexture) {
        guard let e = tampon.makeBlitCommandEncoder() else { return }
        e.copy(from: s, sourceSlice: 0, sourceLevel: 0, sourceOrigin: MTLOrigin(x: 0, y: 0, z: 0), sourceSize: MTLSize(width: min(s.width, c.width), height: min(s.height, c.height), depth: 1), to: c, destinationSlice: 0, destinationLevel: 0, destinationOrigin: MTLOrigin(x: 0, y: 0, z: 0)); e.endEncoding()
    }
    #if !targetEnvironment(simulator)
    /// Appelé par RealityKit à chaque image, hors du fil principal.
    func rappel() -> (ARView.PostProcessContext) -> Void { { [self] c in peindre(c.commandBuffer, c.sourceColorTexture, c.targetColorTexture, temps: Float(c.time.truncatingRemainder(dividingBy: 600))) } }
    #endif

    // Seul ce qui est à la fois clair et coloré déborde : la lave, l'or, les flammes. Un mur blanc ou une lampe du salon reste comme il est.
    private static let source = """
    #include <metal_stdlib>
    using namespace metal;
    struct Donnees { float temps, halo, chaleur, nuit; float4 bord; float2 pas, reste; };
    constexpr sampler lisse(filter::linear, address::clamp_to_edge);
    kernel void clair(texture2d<float> s [[texture(0)]], texture2d<float, access::write> c [[texture(1)]], constant Donnees &d [[buffer(0)]], uint2 p [[thread_position_in_grid]]) {
        if (p.x >= c.get_width() || p.y >= c.get_height()) return;
        float2 uv = (float2(p) + 0.5) / float2(c.get_width(), c.get_height()), q = 1.0 / float2(s.get_width(), s.get_height());
        float3 v = (s.sample(lisse, uv + q * float2(-1, -1)).rgb + s.sample(lisse, uv + q * float2(1, -1)).rgb + s.sample(lisse, uv + q * float2(-1, 1)).rgb + s.sample(lisse, uv + q).rgb) * 0.25;
        v = clamp(v, 0.0, 4.0); float haut = max(v.r, max(v.g, v.b)), bas = min(v.r, min(v.g, v.b)), vif = haut > 0.0001 ? (haut - bas) / haut : 0;
        c.write(float4(v * smoothstep(0.5, 0.95, haut) * smoothstep(0.45, 0.8, vif), 1), p);
    }
    kernel void flou(texture2d<float> s [[texture(0)]], texture2d<float, access::write> c [[texture(1)]], constant Donnees &d [[buffer(0)]], uint2 p [[thread_position_in_grid]]) {
        if (p.x >= c.get_width() || p.y >= c.get_height()) return;
        float2 uv = (float2(p) + 0.5) / float2(c.get_width(), c.get_height()); float3 v = 0; float n = 0;
        for (int i = -5; i <= 5; i++) { float k = exp(-float(i * i) / 9.0); v += s.sample(lisse, uv + d.pas * float(i)).rgb * k; n += k; }
        c.write(float4(v / n, 1), p);
    }
    kernel void melange(texture2d<float> s [[texture(0)]], texture2d<float> h [[texture(1)]], texture2d<float, access::write> c [[texture(2)]], constant Donnees &d [[buffer(0)]], uint2 p [[thread_position_in_grid]]) {
        if (p.x >= c.get_width() || p.y >= c.get_height()) return;
        float2 uv = (float2(p) + 0.5) / float2(c.get_width(), c.get_height()), o = uv - 0.5;
        // L'air chaud : une ondulation d'un ou deux millièmes de l'écran, plus forte vers le bas.
        float2 tremble = float2(sin(uv.y * 90.0 + d.temps * 7.0) + sin(uv.y * 47.0 - d.temps * 5.0), cos(uv.x * 60.0 + d.temps * 6.0)) * 0.0011 * d.chaleur * smoothstep(0.15, 0.9, uv.y);
        float4 v = s.sample(lisse, uv + tremble);
        // La nuit : une lampe éclaire le milieu de l'écran, le reste bleuit. On garde un tiers de la lumière partout, pour voir où l'on marche.
        float rayon = length(float2(o.x, o.y * float(c.get_height()) / float(c.get_width()))), lampe = 1.0 - smoothstep(0.24, 0.62, rayon); v.rgb = mix(v.rgb, v.rgb * mix(float3(0.26, 0.31, 0.42), float3(1.12, 1.05, 0.9), lampe), d.nuit);
        v.rgb += h.sample(lisse, uv + tremble).rgb * d.halo;
        float bord = smoothstep(0.28, 0.75, length(o * float2(1.0, 0.9))); v.rgb = mix(v.rgb, d.bord.rgb, bord * d.bord.a);
        c.write(v, p);
    }
    """
}
