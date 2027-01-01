// Le volant du coffre-fort : de faux téléphones (iPhone et Android) que l'on penche, avec le bruit d'une vraie main.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import vm from 'node:vm';
import { combinaison } from '../lib/defis.js';

const source = readFileSync(new URL('../public/outils.js', import.meta.url), 'utf8'), rad = Math.PI / 180;
async function telephone(ua, permission) {
  const e = {}, cadres = [], w = { isSecureContext: true, DeviceMotionEvent: Object.assign(function () {}, permission ? { requestPermission: permission } : {}), addEventListener: (n, f) => (e[n] = f), removeEventListener() {} }, body = { appendChild: (f) => cadres.push(f.nom + ' posé') };
  const page = { querySelectorAll: () => [], createElement: (nom) => ({ nom, remove: () => cadres.push(nom + ' retiré') }), body, activeElement: null };
  const nav = { userAgent: ua }, c = vm.createContext({ window: w, location: { search: '', pathname: '/', hash: '' }, navigator: nav, document: page, setInterval() {}, setTimeout() {}, console, Math, Date, Promise, performance, Pause: { actif: () => false }, Effets: { vibrer() {}, cri() {} } });
  vm.runInContext(source, c); const refus = await vm.runInContext('Capteurs.demander()', c).then(() => null, (x) => x.message); return { refus, C: vm.runInContext('Capteurs', c), E: vm.runInContext('Eveil', c), Son: vm.runInContext('Son', c), Retour: vm.runInContext('Retour', c), bouger: e.devicemotion, e, page, cadres, nav };
}
const cloche = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.15;
// roulis(t) : angle voulu, positif à droite. `pente` : 90 = téléphone vertical, 0 = à plat.
function jouer({ C, bouger }, roulis, pente, { ios, gyro = true, bruit = 1, duree = 3 }) {
  let t = 0, a0 = roulis(0); for (; t <= duree; t += 1 / 60) {
    const r = roulis(t), G = 9.81, p = G * Math.sin(pente * rad), s = ios ? -1 : 1;
    const a = { x: s * -p * Math.sin(r * rad) + cloche() * bruit, y: s * p * Math.cos(r * rad) + cloche() * bruit, z: s * G * Math.cos(pente * rad) + cloche() * bruit };
    bouger({ accelerationIncludingGravity: a, rotationRate: gyro ? { alpha: 0, beta: 0, gamma: -(r - a0) * 60 + cloche() * 4 } : null, timeStamp: 1000 + t * 1000 }); a0 = r;
  } return C.roulis;
}
test('le volant suit la main, à droite comme à gauche, sur iPhone et Android', async () => {
  for (const ios of [true, false]) for (const gyro of [true, false]) for (const pente of [30, 50, 85]) for (const vise of [-45, -20, 20, 45]) {
    const T = await telephone(); jouer(T, () => 0, pente, { ios, gyro, duree: 1 }); const zero = T.C.roulis;
    const fin = jouer(T, (t) => vise * Math.min(1, t / 1.2), pente, { ios, gyro }), e = Math.abs(fin - zero - vise);
    assert.ok(e < (!gyro ? 7 : pente < 45 ? 5 : 3), `${ios ? 'iPhone' : 'Android'} ${gyro ? 'gyroscope' : 'sans gyroscope'} pente ${pente} : ${(fin - zero).toFixed(1)}° pour ${vise}°`);
  }
});
test('secoué bien plus fort que la pesanteur, l’angle reste celui de la main, tenu droit ou de travers', async () => {
  for (const ios of [true, false]) for (const repos of [0, 25, -25]) for (const force of [15, 25, 40]) {
    const T = await telephone(), s = ios ? -1 : 1, pente = 50, p = Math.sin(pente * rad), ecarts = []; let a0 = null;
    for (let t = 0; t < 8; t += 1 / 60) {
      const coup = Math.sin(t * 2 * Math.PI * 4.5), r = repos + (t < 3 ? 0 : [20, 0, -20][Math.floor((t - 3) / 1.7)] || 0) + 4 * coup, bx = p * Math.sin(r * rad), by = p * Math.cos(r * rad), bz = Math.cos(pente * rad); // on secoue dans la longueur du téléphone
      T.e.deviceorientation({ alpha: 0, beta: Math.asin(by) / rad, gamma: Math.atan2(bx, bz) / rad }); T.bouger({ accelerationIncludingGravity: { x: s * -bx * 9.81 + cloche(), y: s * (by * 9.81 + force * coup) + cloche(), z: s * bz * 9.81 + cloche() }, rotationRate: { alpha: 0, beta: 0, gamma: a0 === null ? 0 : -(r - a0) * 60 }, timeStamp: 1000 + t * 1000 }); a0 = r;
      if (t > 1.5) ecarts.push(T.C.penche() - r);
    }
    const moyen = ecarts.reduce((x, y) => x + y, 0) / ecarts.length, pire = Math.max(...ecarts.map(Math.abs)); assert.ok(Math.abs(moyen) < 3 && pire < 14, `${ios ? 'iPhone' : 'Android'}, repos ${repos}, force ${force} : ${moyen.toFixed(1)}° en moyenne, ${pire.toFixed(1)}° au pire`);
  }
});
test('tenu immobile, le volant tremble moins que la tolérance du coffre', async () => {
  for (const pente of [30, 60]) {
    const T = await telephone(), brut = [], net = []; jouer(T, () => 10, pente, { ios: false, duree: 1 });
    for (let i = 0; i < 120; i++) { jouer(T, () => 10, pente, { ios: false, duree: 0 }); net.push(T.C.roulis); brut.push((T.C.volant + 180) % 360 - 180); }
    const e = (t) => Math.max(...t) - Math.min(...t); console.log(`pente ${pente} : ancien volant ${e(brut).toFixed(1)}° de tremblement, nouveau ${e(net).toFixed(1)}°`);
    assert.ok(e(net) * 3.3 / 2 < 14, `${e(net)}`);
  }
});
// Une main qui voit avec un quart de seconde de retard, penche de 30° loin du cran, de 13° quand ça brûle, et redresse dessus.
function ouvrir(allure, penche, cran, retour = () => 0) {
  const angles = combinaison(), vu = []; let angle = 0, main = 0, tenu = 0, n = 0, t = 0, depasse = 0; const dt = 1 / 60;
  while (n < 3 && t < 60) {
    vu.push([angles[n] - angle, n]); const [e] = vu[Math.max(0, vu.length - 15)], veut = Math.abs(e) < cran ? 0 : (e > 0 ? 1 : -1) * (Math.abs(e) > 45 ? 30 : 13);
    main += (veut - main) * Math.min(1, dt / 0.09); const p = penche(main + cloche() * 1.2 + retour()), la = Math.abs(angles[n] - angle) < cran, avant = Math.sign(angles[n] - angle);
    angle = Math.max(-150, Math.min(150, angle + allure(p, la) * dt)); if (Math.sign(angles[n] - angle) !== avant && Math.abs(angles[n] - angle) > cran) depasse++;
    tenu = Math.abs(angles[n] - angle) < cran ? tenu + dt : Math.max(0, tenu - dt * 2); if (tenu > 0.6) { n++; tenu = 0; } t += dt;
  } return { t, depasse };
}
test('le coffre s’ouvre au poignet : arrêt net une fois droit, aucun élan, même sens sur iPhone et Android', async () => {
  const c = vm.createContext({ window: {}, location: { search: '', pathname: '/', hash: '' }, navigator: {}, document: { querySelectorAll: () => [] }, setInterval() {}, setTimeout() {}, console, Math, Date, Promise, performance }); vm.runInContext(source, c);
  const penche = vm.runInContext('penche', c), allure = vm.runInContext('allure', c);
  for (const x of [-4.9, -2, 0, 3, 4.9]) assert.equal(allure(x), 0, 'une main presque droite n’avance pas'); for (let x = 6; x < 45; x++) assert.ok(allure(x) > 0 && allure(x) >= allure(x - 1) && allure(-x) === -allure(x) && allure(x, true) < allure(x));
  for (const ios of [true, false]) for (const vers of [25, -25]) { const T = await telephone(); jouer(T, () => 0, 50, { ios, duree: 1 }); assert.ok(Math.abs(penche(T.C.roulis)) < 4, 'droit'); jouer(T, (t) => vers * Math.min(1, t), 50, { ios }); assert.ok(Math.abs(penche(T.C.roulis) - vers) < 5, `${ios} ${vers} ${penche(T.C.roulis)}`); }
  for (const cran of [9, 7.5, 6]) { const R = Array.from({ length: 400 }, () => ouvrir(allure, penche, cran)), t = R.map((x) => x.t).sort((a, b) => a - b); console.log(`cran de ${cran}° : ouvert en ${t[200].toFixed(1)} s (médiane), ${t[380].toFixed(1)} s au plus pour 95 %, ${(R.reduce((a, x) => a + x.depasse, 0) / 400).toFixed(2)} dépassement`); assert.ok(t[380] < 25); }
});
test('les crans du coffre restent à portée de poignet et bien séparés', () => {
  for (let i = 0; i < 2000; i++) { const t = combinaison(); assert.equal(t.length, 3); assert.ok(t.every((a, k) => Math.abs(a) <= 140 && Math.abs(a - (k ? t[k - 1] : 0)) >= 45)); }
});
// La boussole humaine : un joueur qui pivote sur ses pieds, téléphone plus ou moins penché, jusqu'à plus d'un tour.
test('un tour complet est mesuré jusqu’au bout, à gauche comme à droite', async () => {
  for (const ios of [true, false]) for (const pente of [0, 35, 60, 90]) for (const vise of [90, 270, 360, 540, -225, -360]) {
    const { C, bouger } = await telephone(), s = ios ? -1 : 1, duree = 6, depart = C.tourne;
    for (let t = 0; t <= duree; t += 1 / 60) {
      const y = s * Math.sin(pente * rad), z = s * Math.cos(pente * rad), v = vise / duree; // rotation autour de la verticale, vue par le téléphone
      bouger({ accelerationIncludingGravity: { x: cloche(), y: y * 9.81 + cloche(), z: z * 9.81 + cloche() }, rotationRate: { alpha: cloche() * 2, beta: v * Math.sin(pente * rad) + cloche() * 2, gamma: v * Math.cos(pente * rad) + cloche() * 2 }, timeStamp: 1000 + t * 1000 });
    }
    const e = Math.abs(Math.abs(C.tourne - depart) - Math.abs(vise)); assert.ok(e < 8, `${ios ? 'iPhone' : 'Android'} pente ${pente}, ${vise}° : ${(C.tourne - depart).toFixed(1)}°`);
  }
});
// iPhone : secouer après avoir tapé son nom ouvre « Annuler la saisie ». Un cadre posé puis retiré efface la frappe (essayé dans WebKit), mais jamais pendant qu'on écrit.
test('le premier mouvement après une frappe la fait oublier, une seule fois', async () => {
  const T = await telephone(), bouge = () => jouer(T, () => 0, 60, { ios: true, duree: 0.2 }), un = ['iframe posé', 'iframe retiré'];
  bouge(); assert.deepEqual(T.cadres, un, 'le nom a pu être tapé avant d’activer les capteurs'); bouge(); assert.deepEqual(T.cadres, un);
  T.page.activeElement = { tagName: 'INPUT' }; T.e.input(); bouge(); assert.deepEqual(T.cadres, un, 'rien pendant qu’on écrit'); T.page.activeElement = null; bouge(); assert.deepEqual(T.cadres, [...un, ...un]);
});
// Un téléphone serré dans la main se touche tout seul pendant qu'on saute : ni pause, ni menu. Une main ordinaire, elle, est toujours écoutée.
test('la pause et le menu n’écoutent pas un téléphone qu’on secoue', async () => {
  const T = await telephone(); let t = 0; const agiter = (force, duree) => { for (const fin = t + duree; t < fin; t += 1 / 60) T.bouger({ accelerationIncludingGravity: { x: cloche() * 0.4, y: 9.81 + force * Math.sin(t * 38), z: cloche() * 0.4 }, rotationRate: null, timeStamp: 1000 + t * 1000 }); };
  const toucher = (sorte) => { let garde = true; T.e.click({ target: { closest: (q) => q.includes(sorte) }, preventDefault() {}, stopPropagation() { garde = false; } }); return garde; };
  agiter(0.6, 1); assert.ok(toucher('.croix'), 'main ordinaire'); agiter(16, 0.6); for (const q of ['.croix', '.commandes', '.calme']) assert.ok(!toucher(q), q); assert.ok(toucher('.principal'), 'les boutons du jeu répondent toujours');
  T.C.remueA = Date.now() - 1300; assert.ok(toucher('.croix'), 'le calme est revenu');
});
// Safari ne retient l'écran qu'après un toucher, puis garde l'accord pour toute la page (essayé dans WebKit). Le verrou tombe chaque fois que la page se cache.
test('l’écran reste allumé dès le premier toucher, et de nouveau au retour sur la page', async () => {
  const T = await telephone(); let touche = false, demandes = 0; const V = [], essai = async () => { T.E.garder(); await null; await null; };
  T.nav.wakeLock = { request: async () => { demandes++; if (!touche) throw new Error('NotAllowedError'); V.push({ released: false }); return V.at(-1); } };
  await essai(); assert.deepEqual([demandes, V.length], [1, 0], 'refusé au chargement'); touche = true; await essai(); assert.deepEqual([demandes, V.length], [2, 1], 'accordé au toucher');
  await essai(); T.E.garder(); T.E.garder(); assert.equal(demandes, 2, 'une seule demande tant qu’il tient'); V[0].released = true; T.page.hidden = true; await essai(); assert.equal(demandes, 2, 'rien quand la page est cachée');
  T.page.hidden = false; T.E.garder(); T.E.garder(); await null; await null; assert.deepEqual([demandes, V.length], [3, 2], 'repris au retour'); delete T.nav.wakeLock; T.E.garder();
});
// Le haut-parleur d'un téléphone est à deux centimètres de son micro. revient : ce qui en revient, en décibels. retard : en tranches de 21 ms.
test('le téléphone retire ses propres sons de ce que son micro entend, et garde la voix', async () => {
  const { Retour } = await telephone(), DT = 1024 / 48000, P = (d) => 10 ** (d / 10), dB = (p) => 10 * Math.log10(p + 1e-12);
  // Un bip de 120 ms toutes les deux secondes, sur une musique qui joue sans arrêt, ou pas.
  const ecouter = (revient, retard, musique, voix) => { const R = Retour(), sons = Array(16).fill(0), micro = Array(16).fill(0), l = []; for (let i = 0; i < 1400; i++) { const k = i % 94; sons.push((k < 6 ? P(-19 - 7 * k) : 0) + (musique ? P(-27 + 4 * Math.sin(i)) : 0)); const v = voix(i * DT) + P(-55); micro.push(v + sons[sons.length - 1 - retard] * P(revient)); l.push([i * DT, dB(R(DT, micro.slice(-16), sons.slice(-16))), dB(v)]); } return l; };
  for (const revient of [2, -8, -30]) for (const retard of [1, 5, 12]) for (const musique of [false, true]) {
    const nom = `retour ${revient} dB, ${Math.round(retard * DT * 1000)} ms${musique ? ', musique' : ''}`;
    assert.ok(Math.max(...ecouter(revient, retard, musique, () => 0).map((x) => x[1])) < -34, nom + ' : personne ne parle, il n’entend personne');
    const cris = ecouter(revient, retard, musique, (t) => (t > 5 && t % 3 < 0.6 ? P(-9) : 0)).filter(([t]) => t > 5 && t % 3 < 0.6); assert.ok(cris.every(([, e, v]) => e > v - 6), nom + ' : un vrai cri passe toujours, même par-dessus un bip');
  }
  // Un son qui dure, plus ou moins fort, sur un téléphone au volume haut ou bas. D'abord un joueur muet, puis le même qui crie trois secondes toutes les sept.
  for (const [son, revient] of [[-12, -30], [-12, -10], [-18, -20], [-26, 0]]) for (const retard of [1, 7]) for (const muet of [true, false]) {
    const R = Retour(), sons = Array(16).fill(0), micro = Array(16).fill(0), nom = `son de ${son} dB, retour ${revient} dB, ${muet ? 'muet' : 'cri de trois secondes'}`;
    for (let i = 0; i < 2400; i++) { const t = i * DT, crie = !muet && t > 5 && t % 7 > 3 && t % 7 < 6; sons.push(P(son + 3 * Math.sin(t * 9))); micro.push(sons[sons.length - 1 - retard] * P(revient) + (crie ? P(-14) : 0) + P(-55)); const e = dB(R(DT, micro.slice(-16), sons.slice(-16))); assert.ok(crie ? e > -20 : e < -34, `${nom} : ${e.toFixed(0)} dB à ${t.toFixed(1)} s`); }
  }
  const R = Retour(); for (const p of [1e-6, 0.02, 0.3]) assert.equal(R(DT, Array(16).fill(p), Array(16).fill(0)), p, 'un téléphone muet n’enlève rien');
});
test('tout son part par Son.emettre, sinon le micro du téléphone le prend pour une voix', () => {
  const dossier = new URL('../public/', import.meta.url), directs = []; for (const f of readdirSync(dossier)) if (/\.js$/.test(f) && f !== 'trois.js') for (const l of readFileSync(new URL(f, dossier), 'utf8').split('\n')) if (/\.connect\([^)]*\.destination/.test(l) && !/^\s*(emettre:|Micro\.entree\.connect)/.test(l)) directs.push(`${f} : ${l.trim().slice(0, 90)}`);
  assert.deepEqual(directs, []);
});
test('un jeu qui empile les bruits demande un plafond : rien ne change sous 0,6, rien ne dépasse 0,85, et il le rend en partant', async () => {
  const { Son } = await telephone(), noeud = (nom) => ({ nom, vers: [], connect(x) { this.vers.push(x); return x; }, disconnect() { this.vers = []; } }), sortie = noeud('haut-parleur'), sons = [noeud('musique'), noeud('bruits')], finale = () => { const l = []; (function suivre(x) { if (x === sortie) return l.push('haut-parleur'); if (x === Son.temoin) return l.push('témoin'); if (x.curve) l.push('plafond'); x.vers.forEach(suivre); })(sons[1]); return l.join(' '); };
  Son.ctx = { destination: sortie, createGain: () => noeud('gain'), createWaveShaper: () => noeud('plafond') }; sons.forEach((x) => Son.emettre(x)); assert.equal(finale(), 'haut-parleur témoin');
  Son.plafonner(true); assert.equal(finale(), 'plafond haut-parleur témoin', 'le micro entend ce qui sort vraiment'); Son.plafonner(true); assert.equal(finale(), 'plafond haut-parleur témoin', 'un seul plafond'); const c = Son.porte.vers[0].curve; assert.equal(Son.porte.vers.length, 1);
  for (let i = 0; i < c.length; i++) { const x = i / 1024 - 1; assert.ok(Math.abs(c[i]) <= 0.85 && (i === 0 || c[i] >= c[i - 1])); if (Math.abs(x) <= 0.6) assert.ok(Math.abs(c[i] - x) < 1e-6); } Son.plafonner(false); assert.equal(finale(), 'haut-parleur témoin');
});
test('un Android sans gyroscope donne quand même son inclinaison, et un capteur bloqué se voit', async () => {
  for (const [beta, gamma] of [[40, 0], [40, 25], [60, -30], [10, 15], [120, 10]]) {
    const T = await telephone('Android 10'), b = beta * rad, c = gamma * rad, G = 9.81; T.C.brancheA = Date.now() - 5000; assert.ok(T.C.muet());
    T.e.deviceorientation({ alpha: null, beta: null, gamma: null }); assert.ok(!T.C.incline);
    for (let i = 0; i < 240; i++) T.bouger({ accelerationIncludingGravity: { x: -Math.cos(b) * Math.sin(c) * G + cloche() * 0.2, y: Math.sin(b) * G + cloche() * 0.2, z: Math.cos(b) * Math.cos(c) * G + cloche() * 0.2 }, rotationRate: null, timeStamp: 1000 + i * 1000 / 60 });
    assert.ok(T.C.incline && Math.abs(T.C.beta - beta) < 3 && Math.abs(T.C.gamma - gamma) < 4, `${T.C.beta} ${T.C.gamma} pour ${beta} ${gamma}`); assert.ok(!T.C.muet());
    T.e.deviceorientation({ alpha: 0, beta: 77, gamma: 5 }); T.bouger({ accelerationIncludingGravity: { x: 0, y: 0, z: G }, rotationRate: null, timeStamp: 9000 }); assert.equal(T.C.beta, 77); // la vraie mesure passe toujours devant
  }
});
test('Android : seul un vrai refus éteint les capteurs ; iPhone : seul un accord les ouvre', async () => {
  const rend = (x) => () => (x instanceof Error ? Promise.reject(x) : Promise.resolve(x));
  for (const [ua, r, ouvre] of [['Android', 'granted', 1], ['Android', 'prompt', 1], ['Android', new Error('InvalidState'), 1], ['Android', 'denied', 0], ['iPhone', 'granted', 1], ['iPhone', 'denied', 0], ['iPhone', new Error('doigt'), 0]]) {
    const T = await telephone(ua, rend(r)); assert.equal(!!T.C.branche, !!ouvre, `${ua} ${r}`); assert.equal(!T.refus, !!ouvre); if (ua === 'Android' && !ouvre) assert.ok(/Chrome/.test(T.refus) && T.C.bloque);
  }
});
