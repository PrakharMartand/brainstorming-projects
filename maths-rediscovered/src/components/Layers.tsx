import { useState } from 'react';
import { Prose } from './Prose';

/** The stages of a production system as a stack of plates you can pull apart. */
export function Layers({ stages }: { stages: { stage: string; detail: string }[] }) {
  const [on, setOn] = useState(0);
  const n = stages.length;
  return (
    <div className="layers">
      <div className="layers-stack" aria-hidden="true" style={{ '--n': n } as React.CSSProperties}>
        {stages.map((s, i) => (
          <button key={s.stage} tabIndex={-1} className={i === on ? 'on' : undefined} style={{ '--i': n - 1 - i } as React.CSSProperties} onClick={() => setOn(i)} onPointerEnter={() => setOn(i)}>
            <span>{i + 1}</span>
          </button>
        ))}
      </div>
      <ol>
        {stages.map((s, i) => (
          <li key={s.stage} className={i === on ? 'on' : undefined} onPointerEnter={() => setOn(i)}>
            <b>{s.stage}</b>
            <Prose text={s.detail} />
          </li>
        ))}
      </ol>
    </div>
  );
}
