// Fabrique l'application à double-cliquer du système sur lequel on est : LAIP-Windows.exe, LAIP-Mac.dmg ou LAIP-Linux.AppImage,
// dans dist/. Node.js officiel est dedans : rien d'autre à installer. Voir docs/DEVELOPPEMENT.md, « Application ».
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ICI = dirname(fileURLToPath(import.meta.url)), RACINE = join(ICI, '..', '..'), DIST = join(RACINE, 'dist'), CACHE = join(DIST, 'cache'), SCENE = join(DIST, 'scene');
const VERSION = JSON.parse(readFileSync(join(RACINE, 'package.json'), 'utf8')).version;
// Changer de version : les empreintes sont dans https://nodejs.org/dist/v<version>/SHASUMS256.txt
const NODE = '24.24.0', EMPREINTES = {
  'win-x64.zip': '97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc',
  'darwin-arm64.tar.gz': 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14',
  'darwin-x64.tar.gz': '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272',
  'linux-x64.tar.xz': 'e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17',
};
const APPIMAGE = [
  ['https://github.com/AppImage/appimagetool/releases/download/1.9.1/appimagetool-x86_64.AppImage', 'ed4ce84f0d9caff66f50bcca6ff6f35aae54ce8135408b3fa33abfc3cb384eb0'],
  ['https://github.com/AppImage/type2-runtime/releases/download/20251108/runtime-x86_64', '2fca8b443c92510f1483a883f60061ad09b46b978b2631c807cd873a47ec260d'],
];
const faire = (exe, args, options = {}) => execFileSync(exe, args, { stdio: 'inherit', ...options });

async function telecharger(url, empreinte, somme = (f) => createHash('sha256').update(readFileSync(f)).digest('hex')) {
  const f = join(CACHE, url.split('/').pop()), bon = () => somme(f) === empreinte;
  if (existsSync(f) && bon()) return f;
  const r = await fetch(url); if (!r.ok) throw new Error(`${url} : ${r.status}`);
  writeFileSync(f, Buffer.from(await r.arrayBuffer()));
  if (!bon()) throw new Error(`Empreinte inattendue : ${url}`);
  return f;
}
// Le Node officiel, tel que ses auteurs l'ont signé : Windows et macOS reconnaissent la signature, il ne faut pas y toucher.
async function node(sorte, vers) {
  const archive = await telecharger(`https://nodejs.org/dist/v${NODE}/node-v${NODE}-${sorte}`, EMPREINTES[sorte]), win = sorte.endsWith('.zip');
  const dossier = `node-v${NODE}-${sorte.replace(/\.(zip|tar\..z)$/, '')}`, dedans = win ? 'node.exe' : 'bin/node';
  // Le tar de Windows lit les zip ; celui de Git, souvent trouvé en premier, non.
  faire(win ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', ['-xf', archive, '-C', CACHE, `${dossier}/${dedans}`, `${dossier}/LICENSE`]);
  mkdirSync(vers, { recursive: true });
  copyFileSync(join(CACHE, dossier, dedans), join(vers, win ? 'node.exe' : 'node')); copyFileSync(join(CACHE, dossier, 'LICENSE'), join(vers, 'LICENSE-node.txt'));
}
function application(vers) {
  mkdirSync(join(vers, 'outils'), { recursive: true });
  for (const f of ['lib', 'public', 'lanceur.js', 'server.js', 'serveur.js', 'package.json', 'package-lock.json', 'LICENSE', 'README.md', 'outils/pare-feu.ps1']) cpSync(join(RACINE, f), join(vers, f), { recursive: true });
  faire('npm', ['ci', '--omit=dev', '--omit=optional', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: vers, shell: process.platform === 'win32' });
}

// Le moteur des voix naturelles (sherpa-onnx, licence Apache 2.0), pour les processeurs du système. Mêmes versions et empreintes que package-lock.json.
// Le modèle, lui, se télécharge depuis LAIP, chez son éditeur : voir lib/voix-modele.js.
async function moteurVoix(vers, ...sortes) {
  const l = JSON.parse(readFileSync(join(RACINE, 'package-lock.json'), 'utf8')).packages;
  for (const nom of ['node', ...sortes].map((x) => 'sherpa-onnx-' + x)) {
    const p = l['node_modules/' + nom], d = join(vers, 'node_modules', nom), f = await telecharger(p.resolved, p.integrity, (x) => 'sha512-' + createHash('sha512').update(readFileSync(x)).digest('base64'));
    mkdirSync(d, { recursive: true }); faire(process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar', ['-xzf', f, '-C', d, '--strip-components=1']);
  }
}

async function windows() {
  application(join(SCENE, 'app')); await moteurVoix(join(SCENE, 'app'), 'win-x64'); await node('win-x64.zip', join(SCENE, 'runtime')); copyFileSync(join(ICI, 'laip.ico'), join(SCENE, 'laip.ico'));
  const iscc = [process.env.ISCC, 'C:\\Program Files (x86)\\Inno Setup 6\\ISCC.exe', 'C:\\Program Files\\Inno Setup 6\\ISCC.exe'].find((f) => f && existsSync(f));
  if (!iscc) throw new Error('Inno Setup 6 est introuvable : https://jrsoftware.org/isdl.php');
  faire(iscc, ['/Qp', `/DVersion=${VERSION}`, `/DScene=${SCENE}`, `/O${DIST}`, join(ICI, 'windows.iss')]);
}
async function mac() {
  const app = join(SCENE, 'LAIP.app'), dedans = join(app, 'Contents', 'Resources'), plist = join(app, 'Contents', 'Info.plist'), icones = join(CACHE, 'laip.iconset');
  faire('osacompile', ['-s', '-o', app, join(ICI, 'mac.applescript')]); // -s : reste ouverte, avec son icône dans le Dock
  application(join(dedans, 'app')); await moteurVoix(join(dedans, 'app'), 'darwin-arm64', 'darwin-x64'); copyFileSync(join(ICI, 'mac.sh'), join(dedans, 'laip.sh')); chmodSync(join(dedans, 'laip.sh'), 0o755);
  for (const p of ['arm64', 'x64']) await node(`darwin-${p}.tar.gz`, join(dedans, `node-${p}`));
  rmSync(icones, { recursive: true, force: true }); mkdirSync(icones);
  for (const t of [16, 32, 128, 256]) for (const x of [1, 2]) faire('sips', ['-z', String(t * x), String(t * x), join(ICI, 'laip.png'), '--out', join(icones, `icon_${t}x${t}${x > 1 ? '@2x' : ''}.png`)], { stdio: 'ignore' });
  faire('iconutil', ['-c', 'icns', icones, '-o', join(dedans, 'laip.icns')]);
  for (const f of ['applet.icns', 'Assets.car']) rmSync(join(dedans, f), { force: true });
  try { faire('plutil', ['-remove', 'CFBundleIconName', plist], { stdio: 'ignore' }); } catch { /* absent selon la version de macOS */ }
  for (const [k, v] of Object.entries({ CFBundleIconFile: 'laip', CFBundleIdentifier: 'io.github.hugoledevdu07.laip', CFBundleName: 'LAIP', CFBundleShortVersionString: VERSION, CFBundleVersion: VERSION, LSMinimumSystemVersion: '13.5' })) faire('plutil', ['-replace', k, '-string', v, plist]);
  // Signature locale, sans compte Apple. Sans --deep, pour garder celle de Node.
  faire('codesign', ['--force', '--sign', '-', app]); faire('codesign', ['--verify', '--strict', app]);
  symlinkSync('/Applications', join(SCENE, 'Applications'));
  faire('hdiutil', ['create', '-volname', 'LAIP', '-srcfolder', SCENE, '-format', 'UDZO', '-ov', join(DIST, 'LAIP-Mac.dmg')]);
}
async function linux() {
  application(join(SCENE, 'app')); await moteurVoix(join(SCENE, 'app'), 'linux-x64'); await node('linux-x64.tar.xz', join(SCENE, 'runtime'));
  for (const f of ['AppRun', 'laip.desktop']) copyFileSync(join(ICI, 'linux', f), join(SCENE, f));
  copyFileSync(join(ICI, 'laip.png'), join(SCENE, 'laip.png')); chmodSync(join(SCENE, 'AppRun'), 0o755);
  const [outil, moteur] = await Promise.all(APPIMAGE.map((x) => telecharger(...x))); chmodSync(outil, 0o755);
  faire(outil, ['--no-appstream', '--runtime-file', moteur, SCENE, join(DIST, 'LAIP-Linux.AppImage')], { env: { ...process.env, ARCH: 'x86_64', VERSION, APPIMAGE_EXTRACT_AND_RUN: '1' } });
}

rmSync(SCENE, { recursive: true, force: true }); mkdirSync(CACHE, { recursive: true }); mkdirSync(SCENE);
await { win32: windows, darwin: mac, linux }[process.platform]();
