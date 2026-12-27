// La Table vivante : ce qu'un téléphone sent quand on le pose, qu'on le tape ou qu'on le soulève. Rien ici ne touche à la page.
var VivanteCapteurs = (function () {
  // leve : l'angle au-dessus duquel il est franchement en l'air, tenu un tiers de seconde ; repose : celui où il est de nouveau à plat.
  // bouge : une main qui le déplace dure plus longtemps qu'un doigt qui le tape, et le penche ou le secoue un peu.
  var LEVE = 28, REPOSE = 16, TENU = 300, CALME = 180, AGITE = 0.9, PENTE = 11, BOUGE = 220;
  // dit(bouge, enLair) est appelée à chaque changement. On donne l'heure en millisecondes, la pesanteur sentie (x, y, z) et la vivacité, en m/s².
  function Pose(dit) {
    var haut = false, depuis = null, bas = null, remue = null, vu = null, dernier = 0;
    return function (t, x, y, z, agite) {
      var g = Math.sqrt(x * x + y * y + z * z); if (g < 3) return; var a = Math.acos(Math.min(1, Math.abs(z) / g)) * 180 / Math.PI, saute = vu !== null && t - vu > 400; vu = t; if (saute) depuis = bas = remue = null;
      if (agite > AGITE || a > PENTE) { if (remue === null) remue = t; } else remue = null;
      if (!haut) { if (a > LEVE) { if (depuis === null) depuis = t; if (t - depuis >= TENU) { haut = true; bas = null; dernier = t; dit(1, 1); } } else depuis = null; }
      else if (a < REPOSE) { if (bas === null) bas = t; if (t - bas >= CALME) { haut = false; depuis = null; dernier = t; dit(1, 0); } } else bas = null;
      if (!haut && remue !== null && t - remue >= BOUGE && a > 5 && t - dernier > 900) { dernier = t; dit(1, 0); }
    };
  }
  return { Pose: Pose, LEVE: LEVE };
})();
if (typeof globalThis !== 'undefined') globalThis.VivanteCapteurs = VivanteCapteurs;
