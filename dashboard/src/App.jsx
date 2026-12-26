import React, { useEffect, useMemo, useState } from 'react';

import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import CasesSection from './components/CasesSection.jsx';
import CostsSection from './components/CostsSection.jsx';
import DataSection from './components/DataSection.jsx';
import Hero from './components/Hero.jsx';
import MetricsSection from './components/MetricsSection.jsx';
import NotebookSection from './components/NotebookSection.jsx';
import ProcessSection from './components/ProcessSection.jsx';
import ReplaySection from './components/ReplaySection.jsx';
import ReviewSection from './components/ReviewSection.jsx';
import TimingSection from './components/TimingSection.jsx';
import TopBar from './components/TopBar.jsx';
import { SectionHead } from './components/ui.jsx';
import { fmt0 } from './lib/format.js';
import { NOTEBOOK_STEPS, PROCESS_STEPS } from './lib/content.js';
import { toCsv } from './lib/replay.js';
import { buildTimingShowcase } from './lib/showcase.js';

const SECTION_DEFS = [
  {
    id: 'process',
    plate: '01',
    kicker: 'Démarche complète',
    title: 'Huit étapes, du CSV officiel au verdict coût.',
    lead: 'Acquisition, séparation gelée, pilote, banques A et B, calibration, gel SHA-256, évaluation unique, coûts et revue : le pipeline entier tient ici, avec les extraits de code qui l’exécutent.',
  },
  {
    id: 'notebook',
    plate: '02',
    kicker: 'Notebook · sorties archivées',
    title: 'Douze cellules, chaque chiffre archivé.',
    lead: 'Le notebook, exécuté hors navigateur, relit les CSV archivés et vérifie chaque seuil, chaque matrice et chaque coût. Cette page n’exécute pas Python : elle affiche les sorties enregistrées, cellule par cellule, sur votre clic.',
  },
  {
    id: 'data',
    plate: '03',
    kicker: 'Données & pilote',
    title: 'Ce que le modèle voit — et ce qu’il ne voit jamais.',
    lead: '900 normales officielles réparties en 720 banques et 180 validations, un test scellé de 100 normales et 100 anomalies, et un pilote de cinq images pour comprendre l’aveuglement de la texture globale.',
  },
  {
    id: 'metrics',
    plate: '04',
    kicker: 'Métriques & seuils',
    title: 'La moyenne des régions prend l’avantage.',
    lead: 'Trois méthodes, douze seuils calibrés sur les seules normales de validation, un test évalué une seule fois. Déplacez le seuil : les 200 scores figés sont réévalués en direct sous vos yeux.',
  },
  {
    id: 'costs',
    plate: '05',
    kicker: 'Coûts & scénarios',
    title: 'Le gagnant dépend de la prévalence.',
    lead: 'Une fausse alerte ne coûte pas la même chose qu’un défaut manqué. Réglez la prévalence et la pénalité : les douze politiques sont reclassées en direct, puis comparées à la matrice archivée des 72 coûts.',
  },
  {
    id: 'replay',
    plate: '06',
    kicker: 'Rejeu interactif',
    title: '5 000 produits, vos réglages, en direct.',
    lead: 'Un vrai simulateur, pas une capture : les 200 scores mesurés sont rééchantillonnés avec remise, graine 41, pour trois méthodes qui voient les mêmes produits. Changez la prévalence, le seuil, la pénalité ou importez vos propres scores CSV.',
  },
  {
    id: 'review',
    plate: '07',
    kicker: 'Revue humaine',
    title: 'Quand un contrôle humain rapporte — ou pas.',
    lead: 'Un inspecteur supposé parfait révise au plus 15 % du lot, prioritairement les scores B_local les plus élevés de la zone [P90, P99]. Trois tarifs, trois prévalences, trois pénalités : 27 coûts à explorer.',
  },
  {
    id: 'cases',
    plate: '08',
    kicker: 'Études de cas',
    title: 'Dix erreurs, dix images, dix hypothèses.',
    lead: 'Les dix premières erreurs de B_local au seuil P95 : deux fausses alertes et huit défauts manqués. Image officielle, masque d’annotation superposé, écart au seuil et lecture prudente, cas par cas.',
  },
  {
    id: 'timing',
    plate: '09',
    kicker: 'Vitesse & ressources',
    title: '18 millisecondes pour voir ce que 2 millisecondes ratent.',
    lead: 'Temps par image mesurés sur processeur, de l’extraction au score final, et empreinte mémoire réelle des deux banques. Le doublement de qualité se paie ×7,6 en calcul, sans GPU.',
  },
];

const OBSERVED = ['overview', ...SECTION_DEFS.map((section) => section.id)];

const LIMITS = [
  {
    title: 'Précision non transposable',
    text: 'Le test est équilibré 50 / 50. Une précision de 95,7 % pour B_local à P95 sur ce mélange ne devient pas 95,7 % en usine : à 1 % de défauts, les fausses alertes écrasent la précision.',
  },
  {
    title: 'Revue humaine idéalisée',
    text: 'L’inspecteur est supposé infaillible, le plafond de 15 % est toujours respecté et aucun coût de mobilisation n’est modélisé. Les 27 coûts sont une borne optimiste.',
  },
  {
    title: 'Préentraînement ImageNet',
    text: 'ResNet-18 vient de torchvision avec les poids IMAGENET1K_V1, figé. Un recouvrement de catégories ou d’images avec VisA reste possible ; le protocole ne le mesure pas.',
  },
  {
    title: 'Deux paires proches',
    text: 'Après le gel, 0470/0469 (RMSE 1,30) et 0171/0172 (RMSE 3,26) traversent encore la frontière du test. Aucune exclusion n’a été faite après gel ; la limite est documentée.',
  },
  {
    title: 'Causes des erreurs = hypothèses',
    text: 'Les commentaires des dix cas sont des lectures visuelles, pas des causes établies. Les masques VisA officiels ont été ouverts après l’évaluation unique, jamais avant.',
  },
  {
    title: 'Contre-calcul non indépendant',
    text: 'Le script tests/audit.py (Python stdlib) recontrôle les CSV archivés, mais il a été écrit par le même auteur que le protocole : il détecte les incohérences internes, pas une erreur de conception partagée.',
  },
  {
    title: 'Codex a produit le code et les supports',
    text: 'L’étudiant doit pouvoir expliquer chaque chiffre et chaque choix. Le protocole est gelé (SHA-256) et aucun réglage n’a eu lieu après le test. Le contre-calcul automatisé (Python stdlib, tests/audit.py), écrit par le même auteur, recontrôle les tables.',
  },
];

export default function App({ data, loading = false }) {
  const [section, setSection] = useState('overview');
  const metrics = Array.isArray(data?.metrics) ? data.metrics : [];
  const ready = Boolean(data?.meta) && metrics.length > 0;
  const timing = useMemo(() => (ready ? buildTimingShowcase(data) : null), [data, ready]);

  // Scrollspy: the active section is the last one whose top has crossed a
  // reference line below the sticky header. Deterministic on long sections.
  useEffect(() => {
    if (!ready) return undefined;
    const nodes = OBSERVED.map((id) => ({ id, element: document.getElementById(id) })).filter((item) => item.element);
    if (!nodes.length) return undefined;

    // Deep links: sections only exist once data has loaded, so the native hash
    // jump has nothing to land on. Jump here, then re-align once the self-hosted
    // fonts settle (their swap reflows every section and shifts the target).
    const hash = window.location.hash.slice(1);
    let cancelAlign = null;
    if (hash !== 'overview' && nodes.some((item) => item.id === hash)) {
      const target = document.getElementById(hash);
      setSection(hash);
      let cancelled = false;
      let frame = 0;
      const align = () => {
        if (cancelled || window.location.hash.slice(1) !== hash) return;
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
      };
      const onIntent = () => {
        cancelled = true;
        window.removeEventListener('wheel', onIntent);
        window.removeEventListener('touchstart', onIntent);
        window.removeEventListener('keydown', onIntent);
      };
      window.addEventListener('wheel', onIntent, { passive: true });
      window.addEventListener('touchstart', onIntent, { passive: true });
      window.addEventListener('keydown', onIntent);
      align();
      document.fonts?.ready.then(() => {
        if (!cancelled) frame = window.requestAnimationFrame(align);
      });
      cancelAlign = () => {
        cancelled = true;
        if (frame) window.cancelAnimationFrame(frame);
        window.removeEventListener('wheel', onIntent);
        window.removeEventListener('touchstart', onIntent);
        window.removeEventListener('keydown', onIntent);
      };
    }

    let frame = 0;
    const measure = () => {
      frame = 0;
      const doc = document.documentElement;
      const atBottom = window.scrollY > 0 && window.innerHeight + window.scrollY >= doc.scrollHeight - 2;
      let next = nodes[0].id;
      if (atBottom) {
        next = nodes[nodes.length - 1].id;
      } else {
        const line = Math.max(96, window.innerHeight * 0.28);
        for (const item of nodes) {
          if (item.element.getBoundingClientRect().top <= line) next = item.id;
          else break;
        }
      }
      setSection((previous) => (previous === next ? previous : next));
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(measure);
    };
    const initial = window.requestAnimationFrame(measure);
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAlign?.();
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      window.cancelAnimationFrame(initial);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [ready]);

  if (!ready) {
    if (loading) {
      return (
        <main className="grid min-h-screen place-content-center gap-2 px-6 text-center" role="status" aria-live="polite">
          <p className="m-0 font-mono text-[12px] text-dim">V41 · VisA candle</p>
          <p className="m-0 text-sm text-muted">Chargement des données archivées…</p>
        </main>
      );
    }
    return (
      <main className="grid min-h-screen place-content-center gap-3 px-6 text-center" role="alert">
        <h1 className="m-0 font-display text-3xl text-cream">Données indisponibles</h1>
        <p className="m-0 max-w-[420px] text-sm text-muted">
          Le jeu de données ne peut pas être chargé. Vérifiez le déploiement puis actualisez la page.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mx-auto rounded-md bg-cream px-4 py-2 text-xs font-medium text-white"
        >
          Actualiser
        </button>
      </main>
    );
  }

  const predictionCount = Array.isArray(data.predictions) ? data.predictions.length : 0;

  const exportTables = [
    { file: 'vpo-scores-test.csv', rows: data.predictions, label: 'Scores test' },
    { file: 'vpo-calibration-validation.csv', rows: data.validation, label: 'Calibration' },
    { file: 'vpo-metriques-seuils.csv', rows: data.metrics, label: 'Métriques' },
    { file: 'vpo-couts-scenarios.csv', rows: data.costs, label: 'Coûts' },
    { file: 'vpo-revue-humaine.csv', rows: data.review, label: 'Revue' },
    { file: 'vpo-cas-erreurs.csv', rows: data.cases, label: 'Cas' },
  ];

  const renderSection = (definition, Component, props = {}) => (
    <section id={definition.id} className="py-14 md:py-20" aria-labelledby={`section-${definition.id}`}>
      <SectionHead
        id={`section-${definition.id}`}
        plate={definition.plate}
        kicker={definition.kicker}
        title={definition.title}
        lead={definition.lead}
      />
      <AppErrorBoundary>
        <Component data={data} {...props} />
      </AppErrorBoundary>
    </section>
  );

  return (
    <div className="relative min-h-screen">
      <a
        href="#main-content"
        onClick={(event) => {
          event.preventDefault();
          document.getElementById('main-content')?.focus();
        }}
        className="no-print sr-only z-[60] rounded-md bg-cream px-4 py-2 text-xs font-medium text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Passer au contenu
      </a>

      <TopBar section={section} />

      <main id="main-content" tabIndex={-1} className="mx-auto max-w-[1240px] px-4 pb-16 outline-none sm:px-6 lg:px-8" aria-label="Rapport interactif V41">
        <section id="overview" aria-label="Vue d’ensemble">
          <AppErrorBoundary>
            <Hero data={data} timing={timing} />
          </AppErrorBoundary>
        </section>

        {renderSection(SECTION_DEFS[0], ProcessSection)}
        {renderSection(SECTION_DEFS[1], NotebookSection)}
        {renderSection(SECTION_DEFS[2], DataSection)}
        {renderSection(SECTION_DEFS[3], MetricsSection)}
        {renderSection(SECTION_DEFS[4], CostsSection)}
        {renderSection(SECTION_DEFS[5], ReplaySection)}
        {renderSection(SECTION_DEFS[6], ReviewSection)}
        {renderSection(SECTION_DEFS[7], CasesSection)}
        {renderSection(SECTION_DEFS[8], TimingSection, { timing })}

        <footer className="mt-10 border-t border-line pt-10">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <div>
              <p className="m-0 mb-2 text-[12.5px] text-dim">Limites à garder en tête</p>
              <h2 className="m-0 mb-3 max-w-[440px] text-[clamp(1.5rem,3vw,2rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-cream">
                Ce que cette démo ne prouve pas.
              </h2>
              <p className="m-0 max-w-[480px] text-[13.5px] leading-[1.7] text-muted">
                Un modèle n’est pas exécuté dans le navigateur : le laboratoire de seuil réévalue les {fmt0(predictionCount)} scores
                figés, le rejeu rééchantillonne ces mêmes scores, et l’import CSV traite des scores déjà calculés.
              </p>
              <div className="no-print mt-5 flex flex-col gap-2">
                <span className="text-[12px] text-dim">Exporter les tables (CSV)</span>
                <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                  {exportTables.map(({ file, rows, label }) => (
                    <button
                      key={file}
                      type="button"
                      onClick={() => exportRows(file, rows)}
                      disabled={!Array.isArray(rows) || rows.length === 0}
                      className="link-underline text-left text-[12.5px] font-medium text-muted disabled:cursor-default disabled:opacity-40"
                    >
                      {label} · {fmt0(rows?.length)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="mt-2 self-start rounded-md border border-line-strong bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-cream transition-colors hover:bg-hover"
                >
                  Imprimer / PDF
                </button>
                <p className="m-0 mt-1 max-w-[420px] text-[11.5px] leading-relaxed text-dim">
                  Le PDF imprime tout le dossier : les {NOTEBOOK_STEPS.length} cellules du notebook avec leurs sorties archivées
                  et les {PROCESS_STEPS.length} étapes de la démarche. Les simulateurs s’impriment dans leur état courant, sans
                  exécution.
                </p>
              </div>
            </div>

            <ul className="m-0 grid list-none gap-x-6 gap-y-4 p-0 sm:grid-cols-2">
              {LIMITS.map((limit) => (
                <li key={limit.title} className="border-t border-line-soft pt-3">
                  <strong className="block text-[12.5px] font-semibold text-cream">{limit.title}</strong>
                  <p className="m-0 mt-1 text-[12px] leading-[1.65] text-muted">{limit.text}</p>
                </li>
              ))}
            </ul>
          </div>

          <div className="mt-9 flex flex-col gap-1 border-t border-line pt-5 text-[11.5px] text-dim sm:flex-row sm:items-center sm:justify-between">
            <span>V41 · VisA candle · Maaroufi Rabie · EMSI Tanger · décembre 2026</span>
            <span>VisA © Amazon Science, CC BY 4.0 · chiffres issus de results/*.csv · contre-calcul tests/audit.py (même auteur)</span>
          </div>
        </footer>
      </main>
    </div>
  );
}

function exportRows(filename, rows) {
  const csv = toCsv(rows);
  if (!csv) return;
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
