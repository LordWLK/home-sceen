/* ménage · roulement fixe (config.menage), calcul pur sans date système ni réseau.
   utilisé par server.js (écran) et test/menage.js.

   config.menage = {
     depart: 'AAAA-MM-JJ',            lundi de la semaine 1 du cycle
     semaines: [{ jours: [[qui, tâche] × 5], we: 'tâche à deux' }, …],
     uneSemaineSurDeux: { taches: ['wc', …], depuis: 'AAAA-MM-JJ' } | false
   }
   le cycle se déplie jour par jour (lun → dim, week-end à deux), puis on y applique
   l'alternance : les tâches qui correspondent à un motif de `taches` n'ont lieu
   qu'une semaine sur deux, la semaine de `depuis` comprise. une tâche composée
   (« SDB complète + draps ») ne perd que sa partie concernée. d'une semaine faite
   à l'autre, la personne qui s'en charge alterne : le cycle de 6 semaines étant pair,
   sans ça ce serait toujours la même. */
'use strict';

// demandé le 29/11/2026 : WC et salle de bain une semaine sur deux, la semaine du 30/11 comprise
const ALTERNANCE_DEFAUT = { taches: ['wc', 'sdb', 'salle de bain'], depuis: '2026-11-30' };

const sansAccents = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
function joursEntre(a, b) { // jours de la date a à la date b ('AAAA-MM-JJ'), sans fuseau
  const u = s => { const m = String(s).split('-'); return Date.UTC(+m[0], +m[1] - 1, +m[2]); };
  return Math.round((u(b) - u(a)) / 86400000);
}
const mod = (a, n) => ((a % n) + n) % n;

function cycle(menage) {
  const cy = [];
  ((menage && menage.semaines) || []).forEach(s => {
    (s.jours || []).forEach(j => cy.push({ qui: j[0], tache: j[1] }));
    cy.push({ qui: 'tous', tache: s.we });
    cy.push({ qui: 'tous', tache: s.we });
  });
  return cy; // 42 entrées pour 6 semaines
}

function alternance(menage) {
  const a = menage && menage.uneSemaineSurDeux;
  if (a === false) return null;
  const r = Object.assign({}, ALTERNANCE_DEFAUT, a || {});
  if (!Array.isArray(r.taches) || !r.taches.length || !/^\d{4}-\d{2}-\d{2}$/.test(String(r.depuis))) return null;
  const motifs = r.taches.map(t => sansAccents(t).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  r.re = new RegExp('(^|[^a-z0-9])(' + motifs.join('|') + ')($|[^a-z0-9])');
  return r;
}
const concerne = (partie, alt) => alt.re.test(sansAccents(partie));
const parties = tache => String(tache || '').split(/\s*\+\s*/).filter(Boolean);
// pour le rappel d'une semaine sans : « WC », « salle de bain »
function nomCourt(partie) {
  const s = sansAccents(partie);
  if (/(^|[^a-z])wc([^a-z]|$)/.test(s)) return 'WC';
  if (/(^|[^a-z])sdb([^a-z]|$)|salle de bain/.test(s)) return 'salle de bain';
  return String(partie).toLowerCase();
}
function autrePersonne(qui, cy) {
  const noms = [];
  cy.forEach(e => { if (e.qui !== 'tous' && noms.indexOf(e.qui) === -1) noms.push(e.qui); });
  return noms.length === 2 ? noms[1 - noms.indexOf(qui)] : qui;
}

/* entree(menage, jd) → { qui, tache } du jour situé jd jours après menage.depart.
   qui : un prénom, 'tous' (week-end à deux) ou 'repos' (plus rien ce jour-là) */
function entree(menage, jd) {
  const cy = cycle(menage);
  if (!cy.length) return null;
  const e = cy[mod(jd, cy.length)];
  const alt = alternance(menage);
  if (!alt) return e;
  const ps = parties(e.tache), touchees = ps.filter(p => concerne(p, alt));
  if (!touchees.length) return e;
  // écart en semaines (lundi → dimanche) avec la semaine de référence, comptées depuis le départ
  const ecart = Math.floor(jd / 7) - Math.floor(joursEntre(menage.depart, alt.depuis) / 7);
  // avant la semaine de repère (sans, « on ne l'a pas fait cette semaine »), le planning tel qu'il était
  if (ecart < -1) return e;
  if (mod(ecart, 2) === 1) {
    const reste = ps.filter(p => !concerne(p, alt));
    if (reste.length) return { qui: e.qui, tache: reste.join(' + ') };
    const rappel = [];
    touchees.forEach(p => { const c = nomCourt(p); if (rappel.indexOf(c) === -1) rappel.push(c); });
    return { qui: 'repos', tache: rappel.join(' et ') + ' la semaine prochaine' };
  }
  if (e.qui === 'tous') return e;
  // semaine avec : la personne de la semaine de référence, puis l'autre, puis la première…
  const ref = Math.floor(joursEntre(menage.depart, alt.depuis) / 7) * 7;
  let premiere = null;
  for (let d = 0; d < 7 && !premiere; d++) {
    const r = cy[mod(ref + d, cy.length)];
    if (r.qui !== 'tous' && parties(r.tache).some(p => concerne(p, alt))) premiere = r.qui;
  }
  if (!premiere) return e;
  const qui = mod(ecart / 2, 2) === 0 ? premiere : autrePersonne(premiere, cy);
  return qui === e.qui ? e : { qui: qui, tache: e.tache };
}

module.exports = { ALTERNANCE_DEFAUT, cycle, alternance, entree, joursEntre };
