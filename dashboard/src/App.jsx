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
    kicker: 'Démarche',
    title: 'Huit étapes, du CSV au verdict de coût.',
    sentences: [
      'Tout part de 1 100 images de bougies : 900 images normales pour apprendre et 200 images pour tester.',
      'Avant de regarder le test, les seuils et le code sont figés par une empreinte numérique, puis les 200 images ne sont évaluées qu’une seule fois.',
      'Chaque étape laisse une trace vérifiable : le code exécuté, les fichiers produits et les chiffres obtenus.',
    ],
  },
  {
    id: 'notebook',
    plate: '02',
    kicker: 'Notebook · sorties archivées',
    title: 'Douze cellules pour vérifier chaque chiffre.',
    sentences: [
      'Le notebook relit les résultats déjà enregistrés et vérifie chaque seuil, chaque matrice et chaque coût.',
      'Rien n’est recalculé dans la page : chaque sortie s’affiche à la demande, telle qu’elle a été archivée.',
      'Dès la première cellule, on voit la différence : une petite tache de 16 pixels fait réagir le score local, pas la méthode de référence.',
    ],
  },
  {
    id: 'data',
    plate: '03',
    kicker: 'Données & pilote',
    title: 'Ce que le modèle voit — et ce qu’il ne voit jamais.',
    sentences: [
      'Les 900 images normales sont réparties en 720 images de référence et 180 images de validation qui servent à fixer les seuils.',
      'Les 200 images de test, dont la moitié contient un défaut, restent à part et ne servent qu’à l’évaluation finale.',
      'Deux paires d’images presque identiques se retrouvent de part et d’autre de la frontière du test ; elles sont signalées, mais aucune image n’a été retirée après le gel.',
    ],
  },
  {
    id: 'metrics',
    plate: '04',
    kicker: 'Métriques & seuils',
    title: 'La moyenne des régions prend l’avantage.',
    sentences: [
      'La moyenne des régions classe le mieux les anomalies : elle obtient le meilleur résultat global, devant le score local et la méthode de référence.',
      'Au seuil de référence, elle détecte environ trois défauts sur quatre, contre moins d’un sur deux pour le score local.',
      'Ce dernier déclenche toutefois moins de fausses alertes, et aucun seuil ne sépare parfaitement les images saines des images défectueuses.',
    ],
  },
  {
    id: 'costs',
    plate: '05',
    kicker: 'Coûts & scénarios',
    title: 'Le gagnant dépend de la prévalence.',
    sentences: [
      'Le coût dépend de deux choses : la fréquence des défauts et le prix d’un défaut manqué par rapport à une fausse alerte.',
      'Quand le défaut manqué coûte peu cher, le score local limite les fausses alertes et reste le moins cher.',
      'Quand il coûte cher ou que les défauts deviennent fréquents, la moyenne des régions prend l’avantage, car elle en laisse passer beaucoup moins.',
    ],
  },
  {
    id: 'replay',
    plate: '06',
    kicker: 'Rejeu interactif',
    title: '5 000 produits, vos réglages, en direct.',
    sentences: [
      'Le simulateur tire au hasard 5 000 produits dans les scores déjà mesurés et présente exactement les mêmes produits aux trois méthodes.',
      'On peut alors changer la fréquence des défauts, le seuil, la pénalité ou une dérive des scores, et voir le coût se recalculer en direct.',
      'Il est aussi possible d’importer ses propres scores en fichier CSV : les seuils sont alors recalculés sur les images normales de ce fichier.',
    ],
  },
  {
    id: 'review',
    plate: '07',
    kicker: 'Revue humaine',
    title: 'Quand un contrôle humain rapporte — ou pas.',
    sentences: [
      'Un contrôle humain, supposé parfait, examine en priorité les produits dont le score local est incertain, dans la limite de 15 % du lot.',
      'Ce contrôle réduit le coût dans 23 des 27 combinaisons testées.',
      'En revanche, quand chaque inspection coûte 0,50, il devient perdant dans 4 cas : tout dépend du prix du contrôle.',
    ],
  },
  {
    id: 'cases',
    plate: '08',
    kicker: 'Études de cas',
    title: 'Dix erreurs, dix images, dix hypothèses.',
    sentences: [
      'Les dix cas montrent les premières erreurs du score local : deux fausses alertes sur des images saines et huit défauts qui passent inaperçus.',
      'Pour chaque image, le masque officiel est superposé au produit et le score est comparé au seuil.',
      'Les explications proposées sont des hypothèses visuelles, pas des causes démontrées.',
    ],
  },
  {
    id: 'timing',
    plate: '09',
    kicker: 'Vitesse & ressources',
    title: '18 ms pour voir ce que 2 ms ratent.',
    sentences: [
      'La méthode de référence note une image en 2,4 millisecondes environ, contre 18,5 millisecondes pour le score local et la moyenne des régions.',
      'Ces deux dernières sont donc environ huit fois plus lentes, car elles partagent la même extraction de caractéristiques par le réseau de neurones.',
      'Le tout tient sur un simple processeur, sans carte graphique, et la banque de références ne pèse que quelques mégaoctets.',
    ],
  },
];

const OBSERVED = ['overview', ...SECTION_DEFS.map((section) => section.id)];

const LIMITS = [
  {
    title: 'Précision non transposable',
    text: 'Test équilibré 50 / 50 : à 1 % de défauts, les fausses alertes écrasent la précision.',
  },
  {
    title: 'Revue humaine idéalisée',
    text: 'Inspecteur supposé infaillible, plafond de 15 % respecté, aucun coût de mobilisation : une borne optimiste.',
  },
  {
    title: 'Préentraînement ImageNet',
    text: 'ResNet-18 est figé avec ses poids ImageNet-1K ; un recouvrement avec VisA reste possible.',
  },
  {
    title: 'Deux paires proches',
    text: '0470/0469 et 0171/0172 traversent encore la frontière du test ; aucune exclusion après gel.',
  },
  {
    title: 'Causes des erreurs = hypothèses',
    text: 'Les commentaires des dix cas sont des lectures visuelles ; les masques VisA ont été ouverts après l’évaluation.',
  },
  {
    title: 'Contre-calcul non indépendant',
    text: 'tests/audit.py recontrôle les CSV mais a été écrit par le même auteur : il détecte les incohérences internes, pas une erreur de conception.',
  },
  {
    title: 'Codex a produit le code et les supports',
    text: 'L’étudiant doit pouvoir expliquer chaque chiffre ; le protocole est gelé par SHA-256 et aucun réglage n’a suivi le test.',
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
        sentences={definition.sentences}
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
                Aucun modèle n’est exécuté dans le navigateur : le laboratoire et le rejeu réévaluent les {fmt0(predictionCount)} scores
                figés, et l’import CSV traite des scores déjà calculés.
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
                  Le PDF imprime les {NOTEBOOK_STEPS.length} cellules et les {PROCESS_STEPS.length} étapes ; les simulateurs
                  s’impriment dans leur état courant, sans exécution.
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
