#!/usr/bin/env node
/* vérifie le programme maison préparamétré (programme.js) tel qu'Antoine l'a demandé le 28/11/2026,
   et qu'il tient dans les limites d'un planning netatmo. aucun réseau.
   usage : node test/programme.js */
'use strict';
const assert = require('assert');
const programme = require('../programme');

const PIECES = [
  { id: 'chambre', nom: 'Chambre', type: 'bedroom' },
  { id: 'doudou', nom: 'Bureau de Doudou', type: 'custom' },
  { id: 'nines', nom: 'Bureau de Ninès', type: 'custom' },
  { id: 'sdb', nom: 'Salle de bain', type: 'bathroom' },
  { id: 'cuisine', nom: 'Cuisine', type: 'kitchen' },
  { id: 'salon', nom: 'Salon', type: 'livingroom' },
  { id: 'sam', nom: 'Salle à manger', type: 'dining_room' },
];
const comp = programme.compiler(programme.copie(programme.DEFAUT), PIECES, { hg_temp: 7, away_temp: 12 });
assert.ok(!comp.erreur, comp.erreur);
assert.ok(comp.nbZones <= programme.MAX_ZONES, comp.nbZones + ' zones');
assert.ok(comp.nbCreneaux <= programme.MAX_CRENEAUX, comp.nbCreneaux + ' créneaux');
assert.strictEqual(comp.timetable[0].m_offset, 0);
[0, 1, 3, 4].forEach(id => assert.ok(comp.zones.some(z => z.id === id), 'zone standard ' + id));

// température d'une pièce à un moment de la semaine (j : 0 = lundi, 'HH:MM')
function temp(piece, j, h) {
  const k = j * 1440 + programme.minutes(h, 0);
  let c = comp.timetable[0];
  comp.timetable.forEach(x => { if (x.m_offset <= k) c = x; });
  const z = comp.zones.find(x => x.id === c.zone_id);
  return z.rooms.find(r => r.id === piece).therm_setpoint_temperature;
}
const attendu = (piece, j, liste) => liste.forEach(([h, t]) => assert.strictEqual(temp(piece, j, h), t, piece + ' jour ' + j + ' à ' + h));

// mardi (réveil 8 h, chauffe dès 7 h)
attendu('chambre', 1, [['06:59', 18], ['07:00', 21], ['11:29', 21], ['11:30', 17], ['20:59', 17], ['21:00', 18], ['23:59', 18]]);
attendu('doudou', 1, [['06:59', 17], ['07:00', 21], ['11:30', 17], ['18:00', 20], ['23:59', 20]]);
attendu('doudou', 2, [['00:00', 17]]);
attendu('nines', 1, [['06:59', 17], ['07:00', 21], ['19:59', 21], ['20:00', 17]]);
attendu('sdb', 1, [['00:59', 20], ['01:00', 17], ['07:00', 25], ['09:29', 25], ['09:30', 22], ['11:00', 20], ['18:30', 23], ['22:59', 23], ['23:00', 20]]);
['cuisine', 'salon', 'sam'].forEach(p => attendu(p, 1, [['00:59', 21], ['01:00', 17], ['07:00', 23], ['09:30', 20], ['17:59', 20], ['18:00', 21]]));
// samedi (réveil 9 h 30, chauffe dès 8 h 30 ; salon et salle de bain au chaud jusqu'à 11 h)
attendu('chambre', 5, [['08:29', 18], ['08:30', 21], ['11:30', 17]]);
attendu('nines', 5, [['08:29', 17], ['08:30', 21], ['20:00', 17]]);
attendu('sdb', 5, [['08:29', 17], ['08:30', 25], ['10:59', 25], ['11:00', 20], ['18:30', 23]]);
attendu('salon', 5, [['00:30', 21], ['08:30', 23], ['10:59', 23], ['11:00', 20], ['18:00', 21]]);
// la nuit de dimanche à lundi suit le dimanche soir
attendu('salon', 0, [['00:30', 21], ['01:00', 17]]);

// reconnaissance des pièces : nom sans accents, sinon type, sinon pièce de vie
const rep = programme.repartir(programme.DEFAUT, [
  { id: 'a', nom: 'Salle de bains', type: 'custom' }, { id: 'b', nom: 'Séjour', type: 'custom' },
  { id: 'c', nom: 'Chambre d\'amis', type: 'bedroom' }, { id: 'd', nom: 'Entrée', type: 'lobby' },
  { id: 'e', nom: 'Bureau de Ninès', type: 'custom' }, { id: 'f', nom: 'SDB haut', type: 'custom' },
]).par;
assert.deepStrictEqual(rep, { a: 'salle-de-bain', b: 'vie', c: 'chambre', d: 'vie', e: 'bureau-nines', f: 'salle-de-bain' });

// retouches : bornes, réveil au quart d'heure, et trop de combinaisons refusées
const def = programme.copie(programme.DEFAUT);
assert.strictEqual(programme.changerTemp(def, 'salle-de-bain', 0, 40), programme.BORNES.max);
assert.strictEqual(programme.changerReveil(def, 'semaine', 7 * 60 + 40), 7 * 60 + 45);
assert.throws(() => programme.changerReveil(def, 'semaine', 3 * 60));
assert.deepStrictEqual(programme.verifier(def), []);
const touffu = programme.copie(programme.DEFAUT);
touffu.groupes[2].plages = [];
for (let h = 6; h < 22; h++) touffu.groupes[2].plages.push({ de: h + ':00', a: h + ':30', t: 18 + (h % 3) });
assert.ok(programme.compiler(touffu, PIECES, null).erreur, 'trop de zones devrait être refusé');

// horaires d'une plage, depuis l'écran : la voisine qui la touche suit, une heure liée au réveil le reste
const tempDe = (d, g, j, h) => {
  const s = programme.semaineGroupe(d, d.groupes.find(x => x.cle === g));
  return s.t[j * 1440 + programme.minutes(h, 0)];
};
const h1 = programme.copie(programme.DEFAUT);
programme.changerPlage(h1, 'salle-de-bain', 'semaine', 0, { de: 420, a: 600, t: 25 }); // 25° jusqu'à 10 h au lieu de 9 h 30
const sdb1 = h1.groupes.find(g => g.cle === 'salle-de-bain');
assert.strictEqual(sdb1.plages[0].a, 'r+120');
assert.strictEqual(sdb1.plages[1].de, 'r+120'); // le 22° démarre là où le 25° s'arrête
[['09:59', 25], ['10:00', 22], ['10:59', 22], ['11:00', 20]].forEach(([h, t]) => assert.strictEqual(tempDe(h1, 'salle-de-bain', 1, h), t, 'sdb mardi ' + h));
[['10:59', 25], ['11:00', 20]].forEach(([h, t]) => assert.strictEqual(tempDe(h1, 'salle-de-bain', 6, h), t, 'sdb dimanche ' + h));
assert.ok(!Array.isArray(sdb1.plagesWeekend), 'le week-end suit encore la semaine');
assert.strictEqual(programme.compiler(h1, PIECES, null).nbZones, 12);
// une fin qui passe minuit (ici une 13e combinaison : netatmo la refuserait, le serveur propose d'autres heures)
programme.changerPlage(h1, 'vie', 'semaine', 2, { de: 1080, a: 1470, t: 21 });
[['00:29', 21], ['00:30', 17]].forEach(([h, t]) => assert.strictEqual(tempDe(h1, 'vie', 2, h), t, 'vie mercredi ' + h));
assert.strictEqual(h1.groupes.find(g => g.cle === 'vie').plages[2].a, '24:30');
assert.deepStrictEqual(programme.verifier(h1), []);
assert.ok(/12/.test(programme.compiler(h1, PIECES, null).erreur || ''), 'plus de 12 combinaisons refusées');
// une heure liée au réveil reste liée : le week-end se décale d'autant
const h3 = programme.copie(programme.DEFAUT);
programme.changerPlage(h3, 'bureau-nines', 'semaine', 0, { de: 450, a: 1200, t: 21 }); // 7 h 30 au lieu de 7 h
assert.strictEqual(h3.groupes.find(g => g.cle === 'bureau-nines').plages[0].de, 'r-30');
[['07:29', 17], ['07:30', 21]].forEach(([h, t]) => assert.strictEqual(tempDe(h3, 'bureau-nines', 1, h), t, 'ninès mardi ' + h));
[['08:59', 17], ['09:00', 21]].forEach(([h, t]) => assert.strictEqual(tempDe(h3, 'bureau-nines', 5, h), t, 'ninès samedi ' + h));
// une heure fixe vaut aussi le week-end, et la plage d'après suit
programme.changerPlage(h3, 'chambre', 'semaine', 0, { de: 420, a: 720, t: 21 }); // 21° jusqu'à midi
[1, 6].forEach(j => [['11:59', 21], ['12:00', 17]].forEach(([h, t]) => assert.strictEqual(tempDe(h3, 'chambre', j, h), t, 'chambre jour ' + j + ' ' + h)));
// une bordure qui tombe sur une autre (même minute, heures écrites différentes) : la voisine suit aussi
const h4 = programme.copie(programme.DEFAUT);
programme.changerPlage(h4, 'salle-de-bain', 'semaine', 0, { de: 420, a: 660, t: 25 }); // 25° jusqu'à 11 h : le 22° disparaît en semaine
programme.changerPlage(h4, 'salle-de-bain', 'semaine', 0, { de: 420, a: 675, t: 25 }); // puis 11 h 15 : le 20° démarre à 11 h 15
[['11:14', 25], ['11:15', 20]].forEach(([h, t]) => assert.strictEqual(tempDe(h4, 'salle-de-bain', 1, h), t, 'sdb mardi ' + h));
// le week-end : seule la température se règle, les horaires suivent la semaine
assert.throws(() => programme.changerPlage(programme.copie(programme.DEFAUT), 'chambre', 'weekend', 0, { de: 480, a: 690, t: 21 }), /en semaine/);
const h5 = programme.copie(programme.DEFAUT);
programme.changerPlage(h5, 'chambre', 'weekend', 0, { de: 510, a: 690, t: 21.5 }); // horaires du week-end inchangés, 21,5°
assert.strictEqual(tempDe(h5, 'chambre', 1, '08:00'), 21.5);

// refus : plage vide, ou qui en recouvrirait une autre ; la définition reste valable pour l'appelant
assert.throws(() => programme.changerPlage(programme.copie(programme.DEFAUT), 'salle-de-bain', 'semaine', 0, { de: 420, a: 420, t: 25 }), /quart d'heure/);
assert.throws(() => programme.changerPlage(programme.copie(programme.DEFAUT), 'bureau-doudou', 'semaine', 1, { de: 360, a: 1440, t: 20 }), /recouvrirait/);
const h2 = programme.copie(programme.DEFAUT);
programme.changerPlage(h2, 'chambre', 'weekend', -1, { t: 17.5 });
assert.strictEqual(h2.groupes[0].base, 17.5);

// aperçu envoyé à l'écran : une journée type complète par ligne
const a = programme.apercu(programme.DEFAUT, PIECES);
a.groupes.forEach(g => ['semaine', 'weekend'].forEach(q => {
  assert.strictEqual(g[q][0].de, 0);
  assert.strictEqual(g[q][g[q].length - 1].a, 1440);
}));

console.log('programme maison : ' + comp.nbZones + ' zones, ' + comp.nbCreneaux + ' créneaux par semaine · tout est conforme');
