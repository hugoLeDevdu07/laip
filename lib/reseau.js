import { networkInterfaces } from 'node:os';
import { createSocket } from 'node:dgram';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import selfsigned from 'selfsigned';

const VIRTUEL = /vethernet|virtualbox|vmware|hyper-v|wsl|docker|tailscale|zerotier|vpn|tun|tap|loopback|bluetooth/i;

// L'adresse par laquelle le PC sort sur le réseau. Un socket UDP « connecté » n'envoie rien : il révèle juste la route.
function routePrincipale() {
  return new Promise((oui) => {
    const s = createSocket('udp4'), fini = (x) => { try { s.close(); } catch { /* déjà fermé */ } oui(x); };
    s.on('error', () => fini(null));
    s.connect(53, '192.0.2.1', () => fini(s.address().address));
  });
}
export async function adresses() {
  const route = await routePrincipale(), l = [];
  for (const [nom, ips] of Object.entries(networkInterfaces()))
    for (const i of ips) {
      if (i.family !== 'IPv4' || i.internal || i.address.startsWith('169.254.')) continue;
      const score = (VIRTUEL.test(nom) ? -10 : 0) + (/wi-?fi|wlan|wireless/i.test(nom) ? 3 : 0) + (i.address === route ? 4 : 0) + (i.address.startsWith('192.168.') ? 2 : 0);
      l.push({ nom, ip: i.address, score });
    }
  return l.sort((a, b) => b.score - a.score);
}

// Certificat fait maison, nécessaire pour que les téléphones donnent accès à leurs capteurs.
export async function certificat(dossier, ips) {
  const f = join(dossier, 'certificat.json');
  if (existsSync(f)) {
    const c = JSON.parse(readFileSync(f, 'utf8'));
    if (ips.every((i) => c.ips.includes(i)) && c.expire > Date.now() + 864e5 * 7) return c;
  }
  const fin = new Date(Date.now() + 864e5 * 390);
  const p = await selfsigned.generate([{ name: 'commonName', value: "LAIP" }], {
    keySize: 2048, algorithm: 'sha256', notAfterDate: fin,
    extensions: [
      { name: 'basicConstraints', cA: false }, { name: 'keyUsage', digitalSignature: true, keyEncipherment: true }, { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [{ type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...ips.map((ip) => ({ type: 7, ip }))] },
    ],
  });
  const c = { cle: p.private, cert: p.cert, ips, expire: +fin };
  writeFileSync(f, JSON.stringify(c), { mode: 0o600 });
  return c;
}
