import React, { useMemo, useState } from 'react';
import { fmt0, fmt1, fmtPct, fmtSigned } from '../lib/format.js';
import { buildReviewShowcase } from '../lib/showcase.js';
import { Panel, Reveal, Segmented } from './ui.jsx';

export default function ReviewSection({ data }) {
  const showcase = useMemo(() => buildReviewShowcase(data), [data]);
  const { rows, fees, feeLabels, savingCount, totalCount } = showcase;
  const [pi, setPi] = useState(0.1);
  const [ratio, setRatio] = useState(20);
  const [fee, setFee] = useState(0.2);
  const refName = data.meta?.referenceThreshold || 'P95';
  const reviewRows = Array.isArray(data.review) ? data.review : [];
  const capRate = Math.max(0, ...reviewRows.map((item) => Number(item.review_rate)).filter(Number.isFinite));
  const capLabel = fmtPct(capRate, 0);
  const ratioOptions = [...new Set(rows.map((item) => item.ratio))]
    .sort((a, b) => a - b)
    .map((value) => ({ value, label: `×${value}` }));

  const row = rows.find((item) => Math.abs(item.pi - pi) < 1e-9 && item.ratio === ratio) || rows[0];
  const cell = row.cells.find((item) => Math.abs(item.fee - fee) < 1e-9) || row.cells[0];
  const bestCell = row.cells.reduce((a, b) => (a.cost <= b.cost ? a : b));
  const maxCost = Math.max(1, row.noReview, ...row.cells.map((item) => item.cost));
  const delta = cell.delta;
  const saving = delta < 0;
  const losing = row.cells.filter((item) => !item.saving).length;
  const expensiveFee = fees[fees.length - 1];
  const expensiveFeeLabel = feeLabels[feeLabels.length - 1];
  const losingAtExpensive = rows.filter((item) =>
    item.cells.some((entry) => Math.abs(entry.fee - expensiveFee) < 1e-9 && !entry.saving)
  ).length;
  const source = (data.review || []).find((item) => Math.abs(item.pi - row.pi) < 1e-9 && item.ratio === row.ratio) || {};

  const groups = [...new Set(rows.map((item) => item.pi))].map((value) => ({
    pi: value,
    label: rows.find((item) => Math.abs(item.pi - value) < 1e-9)?.piLabel || fmtPct(value, 0),
    items: rows.filter((item) => Math.abs(item.pi - value) < 1e-9),
  }));

  return (
    <div className="space-y-5">
      <Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-lg border border-line bg-white p-5">
            <span className="text-[12.5px] text-dim">Combinaisons gagnantes</span>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <strong className="text-[30px] font-semibold leading-none tracking-[-0.025em] text-cream">{savingCount}</strong>
              <span className="font-mono text-[13px] text-dim">/ {totalCount}</span>
            </div>
            <p className="m-0 mt-2.5 text-[12.5px] leading-relaxed text-muted">
              La revue humaine réduit la facture dans {savingCount} combinaisons sur {totalCount}, avec un inspecteur supposé
              infaillible et un plafond de {capLabel} du lot.
            </p>
          </div>
          <div className="rounded-lg border border-line bg-white p-5">
            <span className="text-[12.5px] text-dim">Capacité de contrôle</span>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <strong className="text-[30px] font-semibold leading-none tracking-[-0.025em] text-cream">
                {fmtPct(source.review_rate ?? 0, 0)}
              </strong>
              <span className="font-mono text-[13px] text-dim">du lot</span>
            </div>
            <p className="m-0 mt-2.5 text-[12.5px] leading-relaxed text-muted">
              {fmt0(source.reviewed)} produits revus sur {fmt0(source.N)} à {fmtPct(row.pi, 0)} de défauts. Zone d’incertitude
              B_local [P90, P99], tri par score décroissant.
            </p>
          </div>
          <div className="rounded-lg border border-line bg-white p-5">
            <span className="text-[12.5px] text-dim">Combinaisons perdantes</span>
            <div className="mt-1.5 flex items-baseline gap-1.5">
              <strong className="text-[30px] font-semibold leading-none tracking-[-0.025em] text-cream">
                {totalCount - savingCount}
              </strong>
              <span className="font-mono text-[13px] text-dim">/ {totalCount}</span>
            </div>
            <p className="m-0 mt-2.5 text-[12.5px] leading-relaxed text-muted">
              Au tarif {expensiveFeeLabel} par contrôle, la revue coûte plus cher que l’absence de revue dans{' '}
              {losingAtExpensive} combinaisons sur {rows.length}. Le tarif de l’inspection est décisif.
            </p>
          </div>
        </div>
      </Reveal>

      <Reveal>
        <Panel className="overflow-hidden">
          <div className="border-b border-line px-5 py-4 sm:px-6">
            <p className="m-0 text-[12.5px] text-dim">Revue humaine simulée · B_local {refName} hors zone</p>
            <p className="m-0 mt-2 max-w-[820px] text-[13px] leading-relaxed text-muted">
              Un inspecteur parfait révise les produits dont le score B_local tombe entre P90 et P99, dans la limite de{' '}
              {capLabel} du lot ; les scores au-dessus de P99 restent des alertes automatiques, les autres sont acceptés.
              Choisissez la prévalence, la pénalité et le tarif d’un contrôle.
            </p>
          </div>

          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]">
            <div>
              <div className="space-y-4">
                <div>
                  <span className="mb-1.5 block text-[12px] text-dim">Prévalence</span>
                  <Segmented
                    label="Prévalence de la revue"
                    value={pi}
                    onChange={setPi}
                    options={groups.map((group) => ({ value: group.pi, label: group.label }))}
                    size="sm"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-[12px] text-dim">Pénalité d’un défaut manqué</span>
                  <Segmented
                    label="Pénalité de la revue"
                    value={ratio}
                    onChange={setRatio}
                    options={ratioOptions}
                    size="sm"
                  />
                </div>
                <div>
                  <span className="mb-1.5 block text-[12px] text-dim">Tarif d’un contrôle humain</span>
                  <Segmented
                    label="Tarif d’un contrôle"
                    value={fee}
                    onChange={setFee}
                    options={fees.map((value, index) => ({ value, label: feeLabels[index] }))}
                    size="sm"
                  />
                </div>
              </div>

              <div className="mt-5 rounded-lg border border-line bg-panel-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[12px] text-dim">Coût pour 1 000 inspections</span>
                  <span className={`text-[12.5px] font-medium ${saving ? 'text-sage' : 'text-coral'}`}>
                    {saving ? 'Économie' : 'Surcoût'}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
                  <div>
                    <span className="block text-[11.5px] text-dim">Sans revue</span>
                    <strong className="mt-1 block text-[24px] font-semibold leading-none tracking-[-0.02em] text-muted">
                      {fmt1(row.noReview)}
                    </strong>
                  </div>
                  <span className="pb-0.5 text-[15px] text-dim" aria-hidden="true">→</span>
                  <div className="text-right">
                    <span className="block text-[11.5px] text-dim">Avec revue</span>
                    <strong
                      key={`${row.pi}-${row.ratio}-${cell.fee}-${cell.cost}`}
                      className={`step-enter mt-1 block text-[30px] font-semibold leading-none tracking-[-0.025em] ${saving ? 'text-sage' : 'text-coral'}`}
                    >
                      {fmt1(cell.cost)}
                    </strong>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-[12px]">
                  <span className={saving ? 'text-sage' : 'text-coral'}>
                    {fmtSigned(delta, 1)} par rapport à l’absence de revue
                  </span>
                  <span className="text-dim">
                    {fmt0(source.reviewed)} revus · {fmtPct(source.review_rate, 2)} du lot
                  </span>
                </div>
              </div>

              <p className="m-0 mt-3 text-[12.5px] leading-relaxed text-muted">
                À {fmtPct(row.pi, 0)} de défauts et ×{row.ratio}, la revue automatique laisse {fmt0(source.FP)} fausse(s)
                alerte(s) et {fmt0(source.FN)} défaut(s) manqué(s) après contrôle. La couverture automatique hors zone atteint{' '}
                {fmtPct(source.auto_coverage, 1)}.
              </p>
            </div>

            <div>
              <div className="mb-2.5 flex items-center justify-between gap-3">
                <span className="text-[12px] text-dim">Les trois tarifs pour ce réglage</span>
                <span className="font-mono text-[11px] text-dim">coût / 1 000</span>
              </div>
              <div className="space-y-2">
                {row.cells.map((item) => {
                  const isSelected = Math.abs(item.fee - fee) < 1e-9;
                  const isBest = Math.abs(item.cost - bestCell.cost) < 1e-9;
                  return (
                    <button
                      key={item.fee}
                      type="button"
                      onClick={() => setFee(item.fee)}
                      aria-pressed={isSelected}
                      className={`w-full rounded-lg border bg-white p-3 text-left transition-colors ${
                        isSelected ? 'border-cream ring-1 ring-cream' : 'border-line hover:border-line-strong'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-[12px] text-muted">
                          Contrôle à {item.feeLabel}
                          {isBest ? (
                            <>
                              <span className="ml-1.5 text-sage" aria-hidden="true">★</span>
                              <span className="sr-only"> coût le plus bas</span>
                            </>
                          ) : null}
                        </span>
                        <span className="font-mono text-[12.5px] font-semibold text-cream">{fmt1(item.cost)}</span>
                      </div>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-selected" aria-hidden="true">
                        <div
                          className={`h-full rounded-full transition-[width] duration-300 ease-out ${item.saving ? 'bg-sage' : 'bg-coral'}`}
                          style={{ width: `${Math.max(2, (item.cost / maxCost) * 100)}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2 text-[11.5px]">
                        <span className={item.saving ? 'text-sage' : 'text-coral'}>
                          {fmtSigned(item.delta, 1)} vs sans revue
                        </span>
                        <span className="text-dim">{item.saving ? 'économie' : 'surcoût'}</span>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 rounded-lg border border-line bg-white px-3.5 py-3 text-[12px] leading-[1.75] text-dim">
                <span className="text-muted">Inspecteur :</span> parfait (aucune erreur de contrôle)
                <br />
                <span className="text-muted">Zone :</span> B_local ∈ [P90, P99], tri décroissant, plafond {capLabel}
                <br />
                <span className="text-muted">Réglage :</span> π {fmtPct(row.pi, 0)} · C_FN ×{row.ratio} · C_review {cell.feeLabel}
                <br />
                <span className="text-muted">Perdants ici :</span> {losing} tarif(s) sur {row.cells.length}
              </div>
            </div>
          </div>

          <div className="border-t border-line p-5 sm:p-6">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="m-0 text-[12.5px] text-dim">
                  Matrice complète · {rows.length} réglages × {fees.length} tarifs = {totalCount} coûts
                </p>
                <h3 className="m-0 mt-1 text-[17px] font-semibold tracking-[-0.01em] text-cream">
                  Cliquez une cellule pour la charger ci-dessus.
                </h3>
              </div>
              <span className="font-mono text-[11px] text-dim">coût pour 1 000 inspections</span>
            </div>
            <div className="overflow-x-auto rounded-lg border border-line">
              <table className="data-table min-w-[620px]">
                <caption className="sr-only">
                  Coût pour 1 000 inspections de la revue humaine selon la prévalence, la pénalité et le tarif du contrôle
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Pénalité</th>
                    <th scope="col" className="num">Sans revue</th>
                    {feeLabels.map((label) => (
                      <th key={label} scope="col" className="num">
                        Contrôle à {label}
                      </th>
                    ))}
                  </tr>
                </thead>
                {groups.map((group) => {
                  const groupSource = (data.review || []).find((item) => Math.abs(item.pi - group.pi) < 1e-9);
                  return (
                    <tbody key={group.pi}>
                      <tr>
                        <th colSpan={2 + fees.length} scope="rowgroup" className="bg-panel-2">
                          <span className="text-[12px] font-medium text-cream">Prévalence {group.label}</span>
                          <span className="ml-2.5 text-[11.5px] font-normal text-dim">
                            {fmt0(groupSource?.N)} produits simulés
                          </span>
                        </th>
                      </tr>
                      {group.items.map((item) => {
                        const rowBest = Math.min(...item.cells.map((cellItem) => cellItem.cost));
                        return (
                          <tr key={`${item.pi}-${item.ratio}`}>
                            <th scope="row" className="font-mono text-[12px] font-normal text-muted">
                              {item.ratioLabel}
                            </th>
                            <td className="num font-mono text-[12px] text-muted">{fmt1(item.noReview)}</td>
                            {item.cells.map((entry) => {
                              const isSelected =
                                Math.abs(item.pi - pi) < 1e-9 &&
                                item.ratio === ratio &&
                                Math.abs(entry.fee - fee) < 1e-9;
                              const isBest = Math.abs(entry.cost - rowBest) < 1e-9;
                              return (
                                <td key={entry.fee} className="num">
                                  <button
                                    type="button"
                                    onClick={() => { setPi(item.pi); setRatio(item.ratio); setFee(entry.fee); }}
                                    className={`inline-flex min-h-6 min-w-6 items-center justify-center gap-1 rounded px-1 py-0.5 font-mono text-[12px] transition-colors hover:bg-black/[0.04] ${
                                      isSelected ? 'ring-1 ring-cream' : ''
                                    } ${entry.saving ? 'text-sage' : 'text-coral'}`}
                                    title={`${item.piLabel} · ${item.ratioLabel} · contrôle à ${entry.feeLabel} : ${fmt1(entry.cost)} pour 1 000${isBest ? ' · meilleur coût de la ligne' : ''}`}
                                  >
                                    {isBest ? <span aria-hidden="true">★</span> : null}
                                    {fmt1(entry.cost)}
                                  </button>
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  );
                })}
              </table>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-[12px] text-dim">
              <span>
                <i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-sage/70 align-middle" aria-hidden="true" />
                économie vs sans revue
              </span>
              <span>
                <i className="mr-1.5 inline-block h-2 w-2 rounded-sm bg-coral/70 align-middle" aria-hidden="true" />
                surcoût
              </span>
              <span>
                <span className="text-sage" aria-hidden="true">★</span> coût le plus bas de la ligne
              </span>
            </div>
            <p className="m-0 mt-3 max-w-[820px] text-[12.5px] leading-relaxed text-muted">
              <strong className="font-medium text-cream">Une borne optimiste.</strong> L’inspecteur est supposé parfait et la
              revue n’est jamais saturée au-delà de {capLabel} du lot. Dans la réalité, un contrôle humain a ses propres erreurs et
              son propre coût de mobilisation : ces chiffres montrent un potentiel, pas une promesse opérationnelle.
            </p>
          </div>
        </Panel>
      </Reveal>
    </div>
  );
}
