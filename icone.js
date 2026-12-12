/* icône de l'appli téléphone : trois petites arches posées sur le bord bas, comme au mur
   (olive, sable plus haute au centre, terracotta) sur fond ivoire. png généré en mémoire
   au démarrage, sans dépendance (zlib de node) ; ios arrondit lui-même les coins. */
'use strict';
const zlib = require('zlib');

const FOND = [0xf6, 0xf1, 0xe8];
const ARCHES = [ // x du centre, demi-largeur, hauteur, couleur (en fractions du côté)
  { x: 0.25, r: 0.11, h: 0.56, c: [0x75, 0x81, 0x5f] },
  { x: 0.50, r: 0.11, h: 0.64, c: [0xe5, 0xd5, 0xbd] },
  { x: 0.75, r: 0.11, h: 0.56, c: [0xb9, 0x6f, 0x45] },
];

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function bloc(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
// une arche : rectangle surmonté d'un demi-cercle, le pied sur le bord bas
function dedans(a, x, y) {
  const haut = 1 - a.h, centreY = haut + a.r;
  if (Math.abs(x - a.x) > a.r || y < haut) return false;
  if (y >= centreY) return true;
  return (x - a.x) * (x - a.x) + (y - centreY) * (y - centreY) <= a.r * a.r;
}

function arches(cote) {
  const S = 4; // suréchantillonnage pour des bords lisses
  const brut = Buffer.alloc((cote * 3 + 1) * cote);
  for (let py = 0; py < cote; py++) {
    brut[py * (cote * 3 + 1)] = 0; // filtre png : aucun
    for (let px = 0; px < cote; px++) {
      const somme = [0, 0, 0];
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (px + (sx + 0.5) / S) / cote, y = (py + (sy + 0.5) / S) / cote;
          const a = ARCHES.find(ar => dedans(ar, x, y));
          const c = a ? a.c : FOND;
          somme[0] += c[0]; somme[1] += c[1]; somme[2] += c[2];
        }
      }
      const o = py * (cote * 3 + 1) + 1 + px * 3;
      for (let k = 0; k < 3; k++) brut[o + k] = Math.round(somme[k] / (S * S));
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(cote, 0); ihdr.writeUInt32BE(cote, 4); ihdr[8] = 8; ihdr[9] = 2; // 8 bits, rvb
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr), bloc('IDAT', zlib.deflateSync(brut, { level: 9 })), bloc('IEND', Buffer.alloc(0)),
  ]);
}

module.exports = { arches };
