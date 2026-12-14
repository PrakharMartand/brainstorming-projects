import { useState } from 'react';
import { Tex } from '../components/Prose';
import { pct } from '../lib/format';
import { C, Note, Readout, Readouts, Segmented, Slider, VizLayout } from './kit';

type Preset = 'classifier' | 'medical' | 'spam';
const PRESETS: Record<Preset, { prior: number; tpr: number; fpr: number; h: string; e: string }> = {
  classifier: { prior: 0.02, tpr: 0.95, fpr: 0.04, h: 'output is hallucinated', e: 'detector flags it' },
  medical: { prior: 0.01, tpr: 0.9, fpr: 0.09, h: 'patient has condition', e: 'test is positive' },
  spam: { prior: 0.45, tpr: 0.8, fpr: 0.02, h: 'email is spam', e: 'contains "wire transfer"' },
};

/**
 * Unit-square area diagram: width = prior split, heights = likelihoods.
 * The posterior is the share of the highlighted area that belongs to H.
 */
export default function Bayes() {
  const [preset, setPreset] = useState<Preset>('classifier');
  const [prior, setPrior] = useState(PRESETS.classifier.prior);
  const [tpr, setTpr] = useState(PRESETS.classifier.tpr);
  const [fpr, setFpr] = useState(PRESETS.classifier.fpr);
  const p = PRESETS[preset];

  const evidence = prior * tpr + (1 - prior) * fpr;
  const post = (prior * tpr) / evidence;
  const lr = tpr / fpr;

  const W = 560, H = 320, pad = 30;
  const sq = H - pad * 2;
  const x0 = pad, y0 = pad;
  // Visual prior width is floored so tiny priors remain visible; true value shown in label.
  const wH = Math.max(sq * prior, 6);
  const wN = sq - wH;

  return (
    <VizLayout
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Posterior probability ${pct(post)}`}>
          <rect x={x0} y={y0} width={sq} height={sq} fill={C.paper2} stroke={C.ruleStrong} />
          {/* H column */}
          <rect x={x0} y={y0 + sq * (1 - tpr)} width={wH} height={sq * tpr} fill={C.accent} opacity={0.9} />
          {/* not-H column */}
          <rect x={x0 + wH} y={y0 + sq * (1 - fpr)} width={wN} height={sq * fpr} fill={C.blue} opacity={0.75} />
          <line x1={x0 + wH} x2={x0 + wH} y1={y0} y2={y0 + sq} stroke={C.ink} strokeDasharray="3 3" />
          <text className="svg-label-mono" x={x0} y={y0 - 8}>P(H) = {pct(prior, 1)}</text>
          <text className="svg-label-mono" x={x0 + sq} y={y0 + sq + 18} textAnchor="end">unit square = all cases</text>
          <text className="svg-label-mono" x={x0 + wH + 6} y={y0 + sq * (1 - fpr) - 6}>P(E|¬H) = {pct(fpr, 1)}</text>

          {/* posterior bar */}
          <g transform={`translate(${x0 + sq + 50}, ${y0})`}>
            <text className="svg-label" y={-8}>Among cases where E is observed</text>
            <rect width={150} height={sq} fill={C.blue} opacity={0.75} />
            <rect y={sq * (1 - post)} width={150} height={sq * post} fill={C.accent} />
            <text className="svg-label-mono" x={158} y={sq * (1 - post) + 12} style={{ fill: 'var(--accent)' }}>
              P(H|E)
            </text>
            <text className="svg-label-mono" x={158} y={sq * (1 - post) + 26} style={{ fill: 'var(--accent)', fontSize: 15 }}>
              {pct(post)}
            </text>
          </g>
        </svg>
      }
      controls={
        <>
          <Segmented
            label="Scenario"
            value={preset}
            options={[
              { value: 'classifier', label: 'LLM detector' },
              { value: 'medical', label: 'Diagnostic test' },
              { value: 'spam', label: 'Spam filter' },
            ]}
            onChange={(v) => {
              setPreset(v);
              setPrior(PRESETS[v].prior);
              setTpr(PRESETS[v].tpr);
              setFpr(PRESETS[v].fpr);
            }}
          />
          <Note>H = {p.h}; E = {p.e}.</Note>
          <Slider label="Prior P(H)" value={prior} min={0.001} max={0.99} step={0.001} onChange={setPrior} format={(v) => pct(v, 1)} />
          <Slider label="Sensitivity P(E|H)" value={tpr} min={0.01} max={1} step={0.01} onChange={setTpr} format={(v) => pct(v, 0)} />
          <Slider label="False-positive P(E|¬H)" value={fpr} min={0.001} max={0.5} step={0.001} onChange={setFpr} format={(v) => pct(v, 1)} />
          <Readouts>
            <Readout label="Evidence P(E)" value={pct(evidence, 2)} />
            <Readout label="Likelihood ratio" value={`${lr.toFixed(1)}×`} />
            <Readout label="Posterior P(H|E)" value={pct(post, 1)} hl />
          </Readouts>
          <div style={{ fontSize: 13 }}>
            <Tex tex={`\\tfrac{${(prior * tpr).toFixed(4)}}{${(prior * tpr).toFixed(4)} + ${((1 - prior) * fpr).toFixed(4)}}`} />
          </div>
        </>
      }
    />
  );
}
