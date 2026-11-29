#!/usr/bin/env node
/* vérifie le roulement du ménage sans réseau ni date système :
   WC et salle de bain une semaine sur deux à partir de la semaine du 30/11/2026,
   en alternant la personne d'une fois sur l'autre.   node test/menage.js */
'use strict';
const path = require('path');
const roulement = require(path.join(__dirname, '..', 'menage.js'));
const CFG = require(path.join(__dirname, '..', 'config.example.json')).menage;

let echecs = 0;
const verif = (cond, msg) => { console.log((cond ? '  ok   ' : '  ÉCHEC ') + msg); if (!cond) echecs++; };
const jd = date => roulement.joursEntre(CFG.depart, date);
const jour = (lundi, k) => roulement.entree(CFG, jd(lundi) + k);
const txt = e => e.qui + ' · ' + e.tache;
const lundis = ['2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11'];

console.log('vendredi et samedi, semaine par semaine :');
lundis.forEach(l => console.log('  ' + l + '   ven ' + txt(jour(l, 4)).padEnd(40) + 'sam ' + txt(jour(l, 5))));

verif(jour('2026-11-16', 4).qui === 'Inès' && /WC/.test(jour('2026-11-16', 4).tache) && /SDB/.test(jour('2026-11-16', 5).tache), 'semaine du 16/11 : le passé reste tel qu\'il était (Inès au WC le 20/11)');
verif(jour('2026-11-23', 4).qui === 'repos' && jour('2026-11-23', 5).qui === 'repos', 'semaine du 23/11 : sans, comme demandé (rien vendredi ni samedi)');
verif(/WC/.test(jour('2026-11-30', 4).tache) && jour('2026-11-30', 4).qui === 'Inès', 'semaine du 30/11 : WC vendredi 4/12, par Inès comme prévu au planning');
verif(/SDB/.test(jour('2026-11-30', 5).tache) && /SDB/.test(jour('2026-11-30', 6).tache), 'semaine du 30/11 : salle de bain samedi 5 et dimanche 6/12');
verif(jour('2026-12-07', 4).qui === 'repos' && !/SDB/.test(jour('2026-12-07', 5).tache), 'semaine du 7/12 : sans');
verif(jour('2026-12-07', 5).tache === 'sols chambre' && jour('2026-12-07', 5).qui === 'tous', 'semaine du 7/12 : le reste du week-end garde ses autres tâches (sols chambre)');
verif(jour('2026-12-14', 4).qui === 'Antoine' && /WC/.test(jour('2026-12-14', 4).tache), 'semaine du 14/12 : WC par Antoine, chacun son tour');
verif(jour('2026-12-28', 4).qui === 'Inès' && jour('2027-01-11', 4).qui === 'Antoine', 'puis Inès le 1/01, Antoine le 15/01');
verif(jour('2027-01-04', 5).qui === 'repos' && /salle de bain la semaine prochaine/.test(jour('2027-01-04', 5).tache), 'week-end sans rien d\'autre : « repos », avec le rappel');

// équité et reste du planning intact, sur 24 semaines
const cy = roulement.cycle(CFG), compte = {};
let autresIntacts = true, sansAlternance = true;
for (let w = 0; w < 24; w++) {
  for (let k = 0; k < 7; k++) {
    const j = jd('2026-11-30') + w * 7 + k, e = roulement.entree(CFG, j), brut = cy[((j % cy.length) + cy.length) % cy.length];
    if (/WC/.test(e.tache) && e.qui !== 'repos') compte[e.qui] = (compte[e.qui] || 0) + 1;
    if (!/WC|SDB/.test(brut.tache) && (e.qui !== brut.qui || e.tache !== brut.tache)) autresIntacts = false;
    const sans = roulement.entree(Object.assign({}, CFG, { uneSemaineSurDeux: false }), j);
    if (sans.qui !== brut.qui || sans.tache !== brut.tache) sansAlternance = false;
  }
}
verif(compte.Antoine === 6 && compte['Inès'] === 6, 'sur 24 semaines : 12 WC, 6 chacun (' + JSON.stringify(compte) + ')');
verif(autresIntacts, 'les autres tâches de la semaine ne bougent pas');
verif(sansAlternance, 'uneSemaineSurDeux: false rend le planning d\'origine');
process.exit(echecs ? 1 : 0);
