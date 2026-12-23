// Laisser entrer les téléphones du Wi-Fi, sur Mac et Linux. Sous Windows, c'est l'installateur (outils/pare-feu.ps1).
// On ne demande un mot de passe que si un pare-feu actif risque vraiment de bloquer LAIP, et une seule fois.
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PRIVES = ['192.168.0.0/16', '10.0.0.0/8', '172.16.0.0/12', '100.64.0.0/10']; // maison et Tailscale, jamais Internet
const executer = (exe, args) => new Promise((oui) => execFile(exe, args, { timeout: 120000 }, (e, sortie) => oui({ ok: !e, texte: String(sortie || '') })));
const lire = (f) => { try { return readFileSync(f, 'utf8'); } catch { return ''; } };

// Le pare-feu du Mac laisse passer seul un programme signé, et le Node livré l'est. Restent les réglages plus stricts.
async function mac(faire) {
  const P = '/usr/libexec/ApplicationFirewall/socketfilterfw', node = process.execPath;
  if (!/State = [12]/.test((await faire(P, ['--getglobalstate'])).texte)) return null;
  const signes = (await faire(P, ['--getallowsigned'])).texte, bloque = /block incoming/i.test((await faire(P, ['--getappblocked', node])).texte);
  if (!bloque && !/downloaded signed software.*disabled/i.test(signes)) return null;
  const q = `'${node.replaceAll("'", `'\\''`)}'`, commande = `${P} --add ${q} && ${P} --unblockapp ${q}`;
  return ['osascript', ['-e', `do shell script ${JSON.stringify(commande)} with prompt "LAIP veut laisser entrer les téléphones de ton Wi-Fi." with administrator privileges`]];
}
async function linux(faire, port, ufw) {
  const ports = `${port}:${port + 1}`, sh = (l) => ['pkexec', ['sh', '-c', l.join(' && ')]];
  if (/^ENABLED=yes/m.test(ufw)) return sh(PRIVES.map((r) => `ufw allow proto tcp from ${r} to any port ${ports} comment LAIP`));
  if ((await faire('firewall-cmd', ['--state'])).ok) {
    if ((await Promise.all([port, port + 1].map((p) => faire('firewall-cmd', [`--query-port=${p}/tcp`])))).every((r) => r.ok)) return null;
    const regles = PRIVES.map((r) => `--add-rich-rule='rule family="ipv4" source address="${r}" port port="${port}-${port + 1}" protocol="tcp" accept'`).join(' ');
    return sh([`firewall-cmd --permanent ${regles}`, `firewall-cmd ${regles}`]);
  }
  return null;
}

export async function autoriser(donnees, port, { os = process.platform, faire = executer, ufw = lire('/etc/ufw/ufw.conf') } = {}) {
  if (os === 'win32') return 'installateur';
  const fait = join(donnees, 'pare-feu.txt'); if (existsSync(fait)) return 'déjà demandé';
  const c = os === 'darwin' ? await mac(faire) : await linux(faire, port, ufw);
  if (!c) return 'rien à faire';
  console.log('Un pare-feu est actif : autorise LAIP dans la fenêtre qui s’ouvre, sinon les téléphones ne pourront pas se connecter.');
  const { ok } = await faire(...c); writeFileSync(fait, ok ? 'autorisé' : 'refusé');
  console.log(ok ? 'Pare-feu : les téléphones du Wi-Fi peuvent entrer.' : `Pare-feu : pas d’autorisation. Pour redemander au prochain lancement, supprime ${fait}`);
  return ok ? 'autorisé' : 'refusé';
}
