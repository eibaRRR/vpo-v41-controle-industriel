import React from 'react';
import { ArchitectureDiagram } from '../components/diagrams.jsx';
import { Reveal, SlideShell, Takeaway } from '../components/ui.jsx';

export default function Slide04() {
  return (
    <SlideShell
      index={3}
      accent="#335c81"
      kicker="Architecture du pipeline"
      title="Deux représentations, un même verdict."
      footerNote="ResNet-18 IMAGENET1K_V1 figé jusqu’à layer2 · 12 seuils sur 180 normales de validation"
    >
      <div className="flex h-full flex-col gap-3">
        <Reveal delay={0.05} className="min-h-0 flex-1">
          <ArchitectureDiagram />
        </Reveal>
        <Reveal delay={0.48}>
          <Takeaway color="#335c81">
            Une tache locale ne change presque rien aux histogrammes globaux de A ; B_local la voit parce qu’il compare 784 régions.
          </Takeaway>
        </Reveal>
      </div>
    </SlideShell>
  );
}
