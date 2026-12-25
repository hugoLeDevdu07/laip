// L'IA générative, en coulisses. Le jeu ne l'attend jamais : elle remplit des réserves,
// et si elle n'est pas prête, la Bête continue avec son propre moteur.
//   • Claude : la commande `claude` installée sur le PC, avec le compte déjà connecté (aucune clé ici).
//   • Modèle local : tout serveur compatible OpenAI (Ollama, LM Studio, llama.cpp…).
// Les prénoms ne quittent jamais le PC : les joueurs partent sous les alias J1, J2…
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { lancerEnFond } from './ia-fond.js';
import { CIBLES, DECLENCHEURS, EFFETS, FILTRES, orienter, validerRegle } from './bete.js';
import { portrait } from './memoire.js';
import { enImage, SAIT_DESSINER } from './gribouille.js';
import { ASSEZ, commande, inedites, niveauVise, ranger, soigner } from './questions.js';

const melanger = (t) => t.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
// De qui la Bête va parler : les performances surprenantes d'abord, et de préférence quelqu'un qu'elle n'a pas encore commenté ce soir.
export function choisirSujets(s, n, depuis = 0) {
  const force = (j) => Math.max(0.15, ...s.faits.filter((f) => f.id === j.id && f.manche >= depuis).map((f) => f.force)) * (j.bot ? 0.4 : 1) / (1 + (j.commente || 0)) ** 2;
  return melanger(s.joueurs).map((j) => [force(j) * (0.8 + Math.random() * 0.4), j]).sort((a, b) => b[0] - a[0]).slice(0, n).map((x) => x[1]);
}

const objet = (properties) => ({ type: 'object', properties, required: Object.keys(properties), additionalProperties: false });
const liste = (items) => ({ type: 'array', items });
const T = { type: 'string' }, N = { type: 'integer' }, DEFAUT = { type: 'string', enum: ['aucun', 'mal écrite', 'devinable'] };
const REGLE = objet({ nom: T, quand: { type: 'string', enum: Object.keys(DECLENCHEURS) }, filtre: { type: 'string', enum: Object.keys(FILTRES) }, cible: { type: 'string', enum: Object.keys(CIBLES) }, effet: { type: 'string', enum: Object.keys(EFFETS) }, valeur: N });

const VOIX = `Tu es « la Bête », la créature d'un jeu de soirée entre amis adultes, joué en français. Tu observes les joueurs, tu apprends leurs habitudes et tu fais évoluer le jeu. Ton : malicieux, joueur, concis, jamais méchant.
Limites : aucun contenu sexuel explicite, rien d'humiliant, de dangereux ou d'illégal, aucun contact physique imposé, et ne demande jamais de boire. Les joueurs sont désignés par des alias (J1, J2…) : utilise ces alias tels quels.`;

// Abonnement épuisé pour quelques heures, ou service saturé : à retenter plus tard, tel quel.
// La réponse a atteint sa longueur maximale, souvent sans une ligne de code : tout est parti en réflexion. Rien à voir avec les limites de l'abonnement.
const PLEINE = /output token (?:maximum|limit)|max_output_tokens/i;
const LIMITE = /limit (?:reached|exceeded)|(?:hit|reached) your .{0,30}limit|usage limit|rate.?limit|overloaded|\b(?:429|529)\b/i;
const txt = (x, max) => { const s = typeof x === 'string' ? x.replace(/\s+/g, ' ').trim() : ''; return s && s.length <= max ? s : null; };

export function creerIA(pf) {
  const reglages = () => ({ claude: true, modele: 'sonnet', local: true, url: '', modeleLocal: '', ...(pf.db.reglage('ia') || {}) });
  const etat = { claude: { ok: null, detail: 'Pas encore essayé', appels: 0 }, local: { ok: null, detail: 'Pas encore essayé', appels: 0 } };
  const files = { claude: Promise.resolve(), local: Promise.resolve() };
  let localTrouve = null, vide = null, ecrit = false; // ecrit : une commande de questions est en cours

  // ---------- Claude Code ----------
  function trouverClaude() {
    if (process.env.PARTY_CLAUDE) return process.env.PARTY_CLAUDE;
    const win = process.platform === 'win32', noms = win ? ['claude.exe', 'claude.cmd'] : ['claude'];
    const dossiers = [...(process.env.PATH || '').split(delimiter), join(homedir(), '.local', 'bin'), ...(win && process.env.APPDATA ? [join(process.env.APPDATA, 'npm')] : [])];
    for (const n of noms) for (const d of dossiers) if (d && existsSync(join(d, n))) return join(d, n);
    return null;
  }
  // schema absent : Claude répond en texte libre. suivi reçoit le programme lancé, pour pouvoir l'arrêter.
  // fond : { dossier, cle }, pour un appel long qui doit survivre à l'arrêt de LAIP.
  // images : des JPEG en base64, ou { type, data } pour un autre format, montrées avant la consigne.
  function appelerClaude(consigne, schema, { modele: voulu, effort = 'low', delai = 120, suivi, images = [], fond } = {}) {
    return new Promise((oui, non) => {
      const exe = trouverClaude();
      if (!exe) return non(new Error('Claude Code n’est pas installé sur ce PC (commande « claude » introuvable).'));
      vide ||= mkdtempSync(join(tmpdir(), 'party-ia-'));
      const modele = [voulu, reglages().modele].find((m) => m && /^[a-z0-9.-]+$/i.test(m)) || 'sonnet';
      const args = ['-p', '--safe-mode', '--strict-mcp-config', '--no-session-persistence', ...(images.length ? ['--input-format', 'stream-json'] : []), ...(images.length || !schema || fond ? ['--output-format', 'stream-json', '--verbose'] : ['--output-format', 'json']), '--model', modele, '--effort', effort, '--tools'];
      // Installation npm sous Windows : claude.cmd passe par l'interpréteur de commandes. On n'y met que des mots simples,
      // tout le reste (consigne, schéma) voyage par l'entrée standard.
      const cmd = exe.endsWith('.cmd');
      if (cmd) args.push('""'); else { args.push(''); if (schema) args.push('--json-schema', JSON.stringify(schema)); }
      const env = { ...process.env };
      // Sans cela, une clé présente dans l'environnement serait facturée à la place de l'abonnement.
      for (const k of Object.keys(env)) if (/^(ANTHROPIC_API_KEY|ANTHROPIC_AUTH_TOKEN|CLAUDECODE)$/i.test(k)) delete env[k];
      if (!schema) env.CLAUDE_CODE_MAX_OUTPUT_TOKENS = '128000'; // la réflexion compte dedans, et un écran riche en demande beaucoup ; Claude Code redescend seul au maximum du modèle
      const entree = images.length ? JSON.stringify({ type: 'user', message: { role: 'user', content: [...images.map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.type || 'image/jpeg', data: i.data || i } })), { type: 'text', text: consigne }] } }) + '\n' : consigne;
      if (fond) { const x = cmd ? { exe: [`"${exe}"`, ...args].join(' '), args: [], options: { cwd: vide, env, shell: true } } : { exe, args, options: { cwd: vide, env } }; return void lancerEnFond({ ...fond, ...x, entree, delai, suivi }).then((r) => comprendre(r.sortie, r.erreur, oui, (x) => { r.oublier(); non(x); })).catch(non); }
      const p = cmd ? spawn([`"${exe}"`, ...args].join(' '), { cwd: vide, env, shell: true, windowsHide: true }) : spawn(exe, args, { cwd: vide, env, windowsHide: true });
      if (suivi) suivi(p);
      let s = '', e = '';
      p.stdout.setEncoding('utf8'); p.stderr.setEncoding('utf8');
      const garde = setTimeout(() => { p.kill(); non(Object.assign(new Error(`Claude a mis plus de ${Math.round(delai / 60)} minutes à répondre.`), { lent: true })); }, delai * 1000);
      p.stdout.on('data', (d) => (s += d)); p.stderr.on('data', (d) => (e += d));
      p.on('error', (x) => { clearTimeout(garde); non(x); });
      p.on('close', () => { clearTimeout(garde); comprendre(s, e, oui, non); });
      p.stdin.on('error', () => {}); p.stdin.end(entree);
      function comprendre(s, e, oui, non) {
        let r, ecrit = ''; try {
          const l = images.length || !schema || fond ? s.split('\n').filter((x) => x.trim()).map((x) => JSON.parse(x)) : [JSON.parse(s)]; r = l.filter((m) => m.type === 'result' || !m.type).pop(); if (!r) throw new Error('vide');
          for (const m of l) if (m.type === 'assistant' && m.message && Array.isArray(m.message.content)) ecrit += m.message.content.filter((x) => x.type === 'text').map((x) => x.text).join('');
        } catch { const m = (e || s || 'Réponse illisible de Claude Code.').slice(0, 300); return non(Object.assign(new Error(m), { limite: LIMITE.test(m) })); }
        if (r.is_error) { const m = String(r.result || [].concat(r.errors || [])[0] || 'Claude Code a renvoyé une erreur.').slice(0, 300), pleine = PLEINE.test(m) || PLEINE.test(r.terminal_reason || ''); return non(Object.assign(new Error(pleine ? 'Claude a atteint la longueur maximale d’une réponse avant d’avoir fini.' : m), { pleine, limite: !pleine && LIMITE.test(m), brut: m, ecrit: ecrit.length })); }
        if (!schema) { const fin = String(r.result || ''); return oui(ecrit.length > fin.length ? ecrit : fin); } // une longue réponse arrive en plusieurs messages, et « result » n'en garde que le dernier
        try { oui(r.structured_output || extraire(r.result)); } catch (x) { non(x); }
      }
    });
  }

  // ---------- modèle local ----------
  async function trouverLocal() {
    const r = reglages();
    const bases = r.url ? [r.url.replace(/\/+$/, '').replace(/\/v1$/, '')] : ['http://127.0.0.1:11434', 'http://127.0.0.1:1234', 'http://127.0.0.1:8080'];
    for (const base of bases) {
      try {
        const rep = await fetch(base + '/v1/models', { signal: AbortSignal.timeout(2500) });
        const noms = ((await rep.json()).data || []).map((m) => m.id).filter((n) => !/embed/i.test(n));
        if (noms.length) return { base, noms, modele: r.modeleLocal || noms.find((n) => /qwen/i.test(n)) || noms[0] };
      } catch { /* rien à cette adresse */ }
    }
    throw new Error(r.url ? `Aucun modèle ne répond à ${r.url}.` : 'Aucun modèle local détecté (Ollama, LM Studio et llama.cpp essayés).');
  }
  async function appelerLocal(consigne, schema) {
    const l = (localTrouve ||= await trouverLocal());
    const corps = { model: l.modele, messages: [{ role: 'user', content: consigne }], temperature: 0.95, max_tokens: 3000, reasoning_effort: 'none', chat_template_kwargs: { enable_thinking: false } }; // pas de longue réflexion : Ollama lit le premier réglage, llama.cpp le second
    const poster = (c) => fetch(l.base + '/v1/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(c), signal: AbortSignal.timeout(180000) });
    try {
      let r = await poster({ ...corps, response_format: { type: 'json_schema', json_schema: { name: 'reponse', strict: true, schema } } });
      if (r.status === 400) { delete corps.reasoning_effort; delete corps.chat_template_kwargs; r = await poster(corps); }
      if (!r.ok) throw new Error(`Le modèle local a répondu ${r.status} : ${(await r.text()).slice(0, 200)}`);
      return extraire((await r.json()).choices[0].message.content);
    } catch (e) { localTrouve = null; throw e; }
  }
  function extraire(t) {
    const s = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, ''), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b < a) throw new Error('La réponse ne contenait pas de JSON.');
    return JSON.parse(s.slice(a, b + 1));
  }

  // ---------- aiguillage ----------
  const moteurs = { claude: appelerClaude, local: appelerLocal };
  const actifs = (ordre) => { const r = reglages(); return ordre.filter((m) => r[m]); };
  // Essaie les moteurs dans l'ordre. `nettoyer` renvoie null si la réponse est inutilisable.
  async function demander(ordre, consigne, schema, nettoyer) {
    const complet = `${VOIX}\n\n${consigne}\n\nRéponds uniquement par un objet JSON conforme à ce schéma :\n${JSON.stringify(schema)}`;
    for (const m of actifs(ordre)) {
      const tache = files[m].then(() => moteurs[m](complet, schema)); // une demande à la fois par moteur
      files[m] = tache.catch(() => {});
      try {
        const net = nettoyer(await tache);
        if (!net) throw new Error('Réponse reçue, mais inutilisable pour le jeu.');
        etat[m].appels++; Object.assign(etat[m], { ok: true, detail: 'Fonctionne' });
        return net;
      } catch (e) {
        Object.assign(etat[m], { ok: false, detail: String(e.message || e) });
        console.log(`IA (${m}) indisponible : ${etat[m].detail}`);
      }
    }
    return null;
  }

  function alias(s) {
    // Ordre tiré au sort à chaque demande : un modèle parle surtout du premier de la liste, et l'hôte était toujours J1.
    const joueurs = melanger(s.joueurs), noms = joueurs.map((j) => j.nom);
    const nommer = (x) => String(x).replace(/\b(?:J|joueur)\s?(\d+)\b/gi, (m, n) => noms[n - 1] || m);
    return {
      joueurs, alias: (id) => 'J' + (joueurs.findIndex((j) => j.id === id) + 1),
      faits: (l) => l.map((f) => '- ' + f.texte.replace('{nom}', 'J' + (joueurs.findIndex((j) => j.id === f.id) + 1))).join('\n'),
      // Les alias cités. Un numéro qui n'existe pas veut dire que le modèle a inventé un joueur.
      cites: (x) => [...String(x).matchAll(/\b(?:J|joueur)\s?(\d+)\b/gi)].map((m) => +m[1]),
      fiche: joueurs.map((j, i) => {
        const st = j.stats, t = Object.entries(j.profil.traits).filter(([, x]) => x.n > 1).map(([k, x]) => `${k} ${Math.round(x.v * 100)}`).join(', ');
        return `J${i + 1} : ${portrait(j.profil).titre}. Case ${j.pos}/${s.nbCases}. Dés sage/normal/fou ${st.sage}/${st.normal}/${st.fou}. Défis réussis ${st.reussis}/${st.joues}, dominés ${st.premiers}. Trahisons ${st.trahisons}, percé à jour ${st.lus} fois. Traits sur 100 : ${t || 'inconnus'}.`;
      }).join('\n'),
      retablir: nommer,
    };
  }
  const ambiance = (s) => ['tranquille, tout public', 'soirée, taquin', 'soirée +18, audacieux et suggestif mais jamais explicite'][s.options.ambiance];

  const ia = {
    // L'atelier parle à Claude hors de la file des parties : une création de dix minutes ne doit pas priver un jeu en cours.
    claude: (consigne, schema, options) => appelerClaude(schema ? `${consigne}\n\nRéponds uniquement par un objet JSON conforme à ce schéma :\n${JSON.stringify(schema)}` : consigne, schema, options),
    claudeInstalle: () => !!trouverClaude(),
    // Questions de culture : Claude seulement, un petit modèle local invente trop souvent les faits. Elles restent en réserve pour
    // les soirées suivantes, donc Claude les relit d'abord sans voir les réponses : une question fausse ou ambiguë est jetée.
    async questions(s) {
      if (ecrit || !s.familles().some((f) => f === 'culture' || f === 'estimation') || inedites(s, 'culture') >= ASSEZ) return;
      ecrit = true;
      try {
        const { lignes, texte } = commande(s, niveauVise(s));
        const r = await demander(['claude'], texte,
          objet({ questions: liste(objet({ n: N, texte: T, bonne: T, faux: liste(T) })), estimations: liste(objet({ texte: T, valeur: N, unite: T, min: N, max: N })) }), (x) => {
            const q = (x.questions || []).filter((y) => lignes[y.n - 1]).map((y) => ({ cat: lignes[y.n - 1].cat, diff: lignes[y.n - 1].diff, texte: txt(y.texte, 200), bonne: txt(y.bonne, 60), faux: (Array.isArray(y.faux) ? y.faux : []).map((f) => txt(f, 60)).filter(Boolean).slice(0, 3) }))
              .filter((y) => y.texte && y.bonne && new Set([y.bonne, ...y.faux].map((f) => f.toLowerCase())).size === 4);
            const e = (x.estimations || []).filter((y) => txt(y.texte, 200) && [y.valeur, y.min, y.max].every(Number.isFinite) && y.min < y.valeur && y.valeur < y.max).map((y) => ({ texte: txt(y.texte, 200), valeur: Math.round(y.valeur), unite: txt(y.unite, 20) || '', min: Math.round(y.min), max: Math.round(y.max) }));
            const propres = { q: q.map((y) => soigner('culture', y)).filter(Boolean), e: e.map((y) => soigner('estimation', y)).filter(Boolean) };
            return propres.q.length || propres.e.length ? { ...propres, recues: (x.questions || []).length + (x.estimations || []).length } : null;
          });
        if (!r) return;
        const choix = r.q.map((q) => melanger([q.bonne, ...q.faux]));
        const v = await demander(['claude'], `Relis ces questions de quiz avant qu'elles soient posées. Réponds à chacune comme un joueur très cultivé, sans indulgence.
Choix multiples (c : numéro de la bonne réponse, de 1 à 4 ; 0 si aucune ne convient, si plusieurs peuvent se défendre, si la question est confuse ou si tu n'es pas certain). defaut : « mal écrite » si la phrase est bancale, incomplète ou peu naturelle en français ; « devinable » si la bonne réponse se repère à sa forme ou à la question, sans rien savoir ; sinon « aucun » :
${r.q.map((q, i) => `${i + 1}. ${q.texte} ${choix[i].map((c, k) => `(${k + 1}) ${c}`).join(' ')}`).join('\n') || 'aucune'}
Estimations (v : la valeur exacte selon toi ; −1 si elle n'est pas connue ou pas stable ; defaut : comme plus haut) :
${r.e.map((e, i) => `${i + 1}. ${e.texte}${e.unite ? ` (en ${e.unite})` : ''}`).join('\n') || 'aucune'}`,
          objet({ choix: liste(objet({ n: N, c: N, defaut: DEFAUT })), estimations: liste(objet({ n: N, v: N, defaut: DEFAUT })) }), (x) => (Array.isArray(x.choix) && Array.isArray(x.estimations) ? x : null));
        if (!v) return;
        // Pourquoi une question tombe, compté pour le journal : sans cela, impossible de savoir si la relecture est trop sévère.
        const motifs = { 'mal formées': r.recues - r.q.length - r.e.length }, jeter = (m) => { motifs[m] = (motifs[m] || 0) + 1; return false; };
        const garde = (y, doute, juste) => (!y || doute(y) ? jeter('douteuses') : !juste(y) ? jeter('réponse différente à la relecture') : /mal/.test(y.defaut) ? jeter('mal écrites') : /devin/.test(y.defaut) ? jeter('devinables') : true);
        const bonnes = r.q.filter((q, i) => garde(v.choix.find((y) => y.n === i + 1), (y) => !choix[i][y.c - 1], (y) => choix[i][y.c - 1] === q.bonne));
        const justes = r.e.filter((e, i) => garde(v.estimations.find((y) => y.n === i + 1), (y) => y.v === -1, (y) => Math.abs(y.v - e.valeur) <= (e.max - e.min) * 0.03));
        const n = ranger(pf, 'culture', bonnes) + ranger(pf, 'estimation', justes); motifs['déjà posées'] = bonnes.length + justes.length - n;
        const detail = Object.entries(motifs).filter(([, k]) => k > 0).map(([m, k]) => `${m} ${k}`).join(', ');
        console.log(`Culture : ${n} nouvelles questions gardées sur ${r.recues} écrites par Claude.${detail ? ` Écartées : ${detail}.` : ''}`);
      } finally { ecrit = false; }
    },
    // Undercover dessiné : à quel point chaque dessin colle à chacun des deux mots, de 0 à 10, pour que les joueurs IA votent d'après ce qu'ils voient.
    // Claude ne sait ni qui a dessiné, ni quel mot est celui des civils. Rend [[note du premier mot, note du second], ...], ou null.
    async regarder(mots, dessins) {
      if (!reglages().claude || !dessins.length) return null;
      const note = { type: 'integer', minimum: 0, maximum: 10 }, schema = objet({ dessins: liste(objet({ numero: N, a: note, b: note })) }), inverse = Math.random() < 0.5, [A, B] = inverse ? [mots[1], mots[0]] : mots;
      try {
        const r = await appelerClaude(`Ces ${dessins.length} images sont des dessins faits au doigt en moins d'une minute, pendant un jeu entre amis. Chacun devait évoquer un mot secret sans le dessiner trop clairement : soit A, « ${A} », soit B, « ${B} ». Les deux mots se ressemblent. Pour chaque image, note de 0 à 10 à quel point elle évoque A, puis à quel point elle évoque B. Un dessin qui va aussi bien aux deux reçoit deux notes égales. numero suit l'ordre des images, à partir de 1. Réponds uniquement par un objet JSON conforme à ce schéma :\n${JSON.stringify(schema)}`,
          schema, { delai: 25, images: dessins.map((t) => ({ type: 'image/png', data: enImage(t, 260).toString('base64') })) });
        const n = dessins.map((_, i) => { const x = r.dessins.find((y) => y.numero === i + 1); return x ? (inverse ? [x.b, x.a] : [x.a, x.b]) : [NaN]; });
        if (!n.flat().every((x) => x >= 0 && x <= 10)) throw new Error('notes incomplètes');
        etat.claude.appels++; return n;
      } catch (e) { console.log('Undercover, les joueurs IA votent sans regarder les dessins :', String(e.message || e).slice(0, 200)); return null; }
    },
    // Gribouille : Claude regarde les dessins et les note, pour que les joueurs IA votent vraiment pour le meilleur. Aucun nom ne part.
    // Sans passer par la file : les votes n'attendent pas la fin d'une fournée de questions. Rend les notes sur 100, dans l'ordre, ou null.
    async jury(mot, dessins) {
      if (!reglages().claude) return null;
      const note = { type: 'integer', minimum: 0, maximum: 10 }, schema = objet({ dessins: liste(objet({ numero: N, sujet: note, idee: note, soin: note })) });
      try {
        const r = await appelerClaude(`Ces ${dessins.length} images sont des gribouillis faits au doigt en moins d'une minute, pendant un jeu entre amis. Tous devaient dessiner : « ${mot} ». Regarde chaque image et note-la de 0 à 10 sur trois points : sujet (reconnaît-on ce qui était demandé, avec sa situation ou son humeur ?), idee (est-ce drôle, original, plein de caractère ?), soin (détails, couleurs, composition). Utilise toute l'échelle et départage les dessins. Un trait maladroit mais très drôle peut battre un dessin propre et banal. numero suit l'ordre des images, à partir de 1. Réponds uniquement par un objet JSON conforme à ce schéma :\n${JSON.stringify(schema)}`,
          schema, { delai: 20, images: dessins.map((t) => ({ type: 'image/png', data: enImage(t, 260).toString('base64') })) });
        const n = dessins.map((_, i) => { const x = r.dessins.find((y) => y.numero === i + 1); return x ? 4.5 * x.sujet + 3 * x.idee + 2.5 * x.soin : NaN; });
        if (!n.every((x) => x >= 0 && x <= 100)) throw new Error('notes incomplètes');
        etat.claude.appels++; return n;
      } catch (e) { console.log('Gribouille, les joueurs IA votent sans Claude :', String(e.message || e).slice(0, 200)); return null; }
    },
    // Votes et gages : aucune vérité à respecter, le modèle local s'en charge en premier.
    async soiree(s) {
      if (!s.familles().some((f) => ['vote', 'gage', 'dessin'].includes(f))) return;
      const r = await demander(['local', 'claude'], `Écris 4 questions « Qui… ? » auxquelles le groupe répond en votant pour l'un des siens, et 4 gages réalisables tout de suite dans un salon, en moins d'une minute, sans accessoire particulier. Ajoute 3 sujets de dessin absurdes mais faciles à gribouiller en 40 secondes, de 2 à 6 mots, tout public : chacun met en scène l'un de ceux-ci, dans une situation ou une humeur inattendue : ${melanger(SAIT_DESSINER).slice(0, 14).join(', ')}. Ambiance : ${ambiance(s)}. Pour chaque gage, niveau vaut 0 (tout public), 1 (soirée) ou 2 (+18, suggestif), au plus ${s.options.ambiance}. Ne cite aucun joueur. Moins de 130 caractères chacun.`,
        objet({ votes: liste(T), gages: liste(objet({ niveau: N, texte: T })), dessins: liste(T) }), (x) => {
          const v = (x.votes || []).map((y) => txt(y, 180)).filter(Boolean).map((texte) => ({ texte }));
          const g = (x.gages || []).map((y) => ({ niveau: [0, 1, 2].includes(y.niveau) ? y.niveau : 2, texte: txt(y.texte, 200) })).filter((y) => y.texte);
          const d = (x.dessins || []).map((y) => txt(y, 60)).filter(Boolean).map((texte) => ({ texte }));
          return v.length || g.length ? { v, g, d } : null;
        });
      if (r) { (s.iaReserve.votes ||= []).push(...r.v); (s.iaReserve.gages ||= []).push(...r.g); (s.iaReserve.dessins ||= []).push(...r.d); }
    },
    // Spiritueux : des questions pour l'esprit, qui rebondissent sur la façon de jouer du groupe. Sans IA, celles de spiritueux-contenu.js suffisent.
    async esprit(s, habitudes) {
      const r = await demander(['local', 'claude'], `Une séance de spiritisme pour rire : l'esprit désigne un joueur en réponse à une question « Qui… ? ». Écris 5 questions drôles et surprenantes, sans citer personne, sans alcool forcé ni humiliation. Ambiance : ${ambiance(s)}. Ce que l'esprit sait du groupe, à évoquer à demi-mot dans une ou deux questions : ${habitudes || 'rien encore'}. Moins de 110 caractères chacune.`,
        objet({ questions: liste(T) }), (x) => { const q = (x.questions || []).map((y) => txt(y, 130)).filter((y) => y && /^qui\b.*\?$/i.test(y)); return q.length ? q : null; });
      if (r) (s.iaReserve.esprit ||= []).push(...r.map((texte) => ({ texte })));
    },
    preparer(s) {
      const r = s.iaReserve;
      ia.questions(s).catch(console.error);
      if (!r.votes || r.votes.length < 3) ia.soiree(s).catch(console.error);
    },
    // Une observation sur un ou deux joueurs, choisis par le jeu et non par le modèle, et deux règles à voter.
    inventer(s) {
      const a = alias(s), partie = s.debut, manche = s.manche, sujets = choisirSujets(s, 2, manche - 3), J = sujets.map((j) => a.alias(j.id));
      const faits = a.faits(s.faits.filter((f) => sujets.some((j) => j.id === f.id)).slice(-6));
      demander(['claude', 'local'], `Voici la partie en cours.\n${a.fiche}\nCe qui m'a surpris récemment :\n${faits || '- rien de marquant'}\nRègles déjà actives : ${s.regles.map((r) => r.texte).join(' ') || 'aucune'}\nDis en une phrase (moins de 150 caractères) ce que tu as remarqué chez ${J.join(' ou ')}, et chez personne d'autre. Appuie-toi sur une performance surprenante de la liste s'il y en a une, sinon sur ses choix. N'invente aucun fait et ne parle pas du classement, qui aura changé quand on te lira. Puis propose deux nouvelles règles différentes qui rebondissent dessus. Elles seront soumises au vote. Les règles sont composées uniquement avec les valeurs du schéma. Déclencheurs : ${JSON.stringify(DECLENCHEURS)}. « voisin » est le joueur suivant, « tete » le premier, « dernier » le dernier. valeur va de 1 à 3. nom : 2 à 4 mots imagés, sans alias.`,
        objet({ observation: T, regles: liste(REGLE) }), (x) => {
          const regles = (x.regles || []).map(validerRegle).filter(Boolean).map((r) => validerRegle(orienter(r))).slice(0, 2), o = txt(x.observation, 240), cites = o ? a.cites(o) : [];
          if (regles.length !== 2 || !o || cites.some((n) => !a.joueurs[n - 1])) return null;
          const vus = [...new Set(cites)].map((n) => a.joueurs[n - 1].id);
          return { observation: a.retablir(o), regles, manche, sujets: vus.length ? vus : [sujets[0].id] };
        }).then((m) => { if (m && s.debut === partie && s.manche === manche) s.iaReserve.mutation = m; }).catch(console.error);
    },
    // Le mot de la fin : seulement pour les performances les plus surprenantes de la partie. Les autres gardent la leçon écrite par le moteur.
    bilan(s) {
      const a = alias(s), id = s.partieId, hum = s.humains(), force = (j) => Math.max(0, ...s.faits.filter((f) => f.id === j.id).map((f) => f.force));
      const marquants = hum.filter((j) => force(j) > 0), sujets = choisirSujets({ faits: s.faits, joueurs: marquants.length ? marquants : hum }, Math.max(1, Math.ceil(hum.length / 2)));
      if (!sujets.length) return;
      const J = sujets.map((j) => a.alias(j.id)), faits = a.faits(s.faits.filter((f) => sujets.some((j) => j.id === f.id)).sort((x, y) => y.force - x.force).slice(0, 10));
      demander(['local', 'claude'], `La partie est finie.\n${a.fiche}\nCe qui m'a surpris :\n${faits || '- rien de marquant'}\nÉcris une phrase de moins de 110 caractères pour chacun de ces joueurs, et pour eux seuls : ${J.join(', ')}. Dis ce que sa performance la plus surprenante t'a appris de sa façon de jouer. Adresse-toi à lui (« tu… »), avec humour et bienveillance, sans inventer de fait.`,
        objet({ lecons: liste(objet({ joueur: T, phrase: T })) }), (x) => {
          const l = (x.lecons || []).map((y) => ({ j: a.joueurs[+String(y.joueur).replace(/\D/g, '') - 1], phrase: txt(y.phrase, 180) })).filter((y) => y.j && y.phrase && sujets.includes(y.j));
          return l.length ? l : null;
        }).then((l) => {
        if (!l || s.partieId !== id) return;
        for (const { j, phrase } of l) { // j est le joueur lui-même, pas son numéro : quelqu'un a pu partir entre-temps
          const c = s.classement && s.classement.find((x) => x.id === j.id); if (j.bot || !c) continue;
          j.commente = (j.commente || 0) + 1;
          c.lecon = a.retablir(phrase); j.profil.journal[0].texte = c.lecon; pf.db.ajouterLecon(id, j.id, c.lecon);
        }
        s.sauver(); s.change();
      }).catch(console.error);
    },
    etat: () => ({ reglages: reglages(), etat, claudeTrouve: !!trouverClaude(), local: localTrouve }),
    regler(r) {
      const u = String(r.url || '').trim();
      if (u && !/^https?:\/\/[^\s]+$/.test(u)) throw new Error('L’adresse du modèle local doit commencer par http://');
      pf.db.reglage('ia', { claude: !!r.claude, local: !!r.local, modele: ['haiku', 'sonnet', 'opus'].includes(r.modele) ? r.modele : 'sonnet', url: u, modeleLocal: String(r.modeleLocal || '').trim().slice(0, 120) });
      localTrouve = null;
    },
    async tester(m) {
      if (!moteurs[m]) return;
      const debut = Date.now();
      try {
        const r = await moteurs[m](`${VOIX}\n\nPrésente-toi en une phrase de moins de 100 caractères. Réponds uniquement en JSON : {"phrase": "…"}`, objet({ phrase: T }));
        if (!txt(r.phrase, 400)) throw new Error('Réponse vide.');
        Object.assign(etat[m], { ok: true, detail: `« ${r.phrase} » (${((Date.now() - debut) / 1000).toFixed(1)} s)` });
      } catch (e) { Object.assign(etat[m], { ok: false, detail: String(e.message || e) }); }
    },
  };
  return ia;
}
