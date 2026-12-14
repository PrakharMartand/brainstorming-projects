import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { VizKey } from '../types';

// Each diagram is its own chunk so an entry page only downloads the one it shows.
export const VIZ: Record<VizKey, LazyExoticComponent<ComponentType>> = {
  bayes: lazy(() => import('./Bayes')),
  'universal-approximation': lazy(() => import('./UniversalApprox')),
  backprop: lazy(() => import('./Backprop')),
  'gradient-descent': lazy(() => import('./GradientDescent')),
  softmax: lazy(() => import('./Softmax')),
  'source-coding': lazy(() => import('./SourceCoding')),
  kl: lazy(() => import('./KL')),
  'eckart-young': lazy(() => import('./EckartYoung')),
  'johnson-lindenstrauss': lazy(() => import('./JL')),
  clt: lazy(() => import('./CLT')),
  hoeffding: lazy(() => import('./Hoeffding')),
  markov: lazy(() => import('./Markov')),
  minimax: lazy(() => import('./Minimax')),
  zermelo: lazy(() => import('./Zermelo')),
  bellman: lazy(() => import('./Bellman')),
  ucb: lazy(() => import('./UCB')),
  kelly: lazy(() => import('./Kelly')),
  'black-scholes': lazy(() => import('./BlackScholes')),
  rope: lazy(() => import('./Rope')),
  'p-vs-np': lazy(() => import('./PvsNP')),
};
