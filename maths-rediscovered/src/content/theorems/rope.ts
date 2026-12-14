import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'rope-relative-position',
  catalog: 'MR-013',
  title: 'Rotary Position Embedding Identity',
  aka: ['RoPE', 'RoFormer relative-position property', "Euler's formula in attention"],
  status: 'proven',
  year: 2021,
  authors: ['Jianlin Su', 'Yu Lu', 'Shengfeng Pan', 'Ahmed Murtadha', 'Bo Wen', 'Yunfeng Liu'],
  domains: ['llm-inference', 'linear-algebra'],
  oneLiner: t`Rotating queries and keys by angles proportional to their positions makes every attention score depend only on the *relative* distance between tokens — absolute position encoded, relative position computed for free.`,
  statement: t`\big\langle R_{\Theta,m}\,q,\ R_{\Theta,n}\,k\big\rangle \;=\; \big\langle q,\ R_{\Theta,n-m}\,k\big\rangle \;=\; \operatorname{Re}\sum_{i=1}^{d/2}\tilde q_i\,\overline{\tilde k_i}\;e^{\mathrm i(m-n)\theta_i},\qquad \theta_i = b^{-2(i-1)/d}`,
  statementNote: t`$R_{\Theta,m}$ is block-diagonal with $2\times2$ rotations by angle $m\theta_i$; $\tilde q_i = q_{2i-1} + \mathrm i\,q_{2i}$. The base $b$ is $10{,}000$ in the original paper; Llama 3 uses $500{,}000$ for longer context.`,
  intuition: t`Split each query and key into pairs of coordinates and treat each pair as an arrow in the plane (a complex number). Before attention, spin every arrow by an angle proportional to the token's position — slow spins in some pairs, fast spins in others, like the hands of many clocks. When a query at position $m$ meets a key at position $n$, the dot product only sees the *difference* between their angles, $(m-n)\theta$, because rotating both arrows by the same amount does not change the angle between them.

So a model trained on sentences at the start of a document recognises the same patterns anywhere, and because the high-frequency pairs decorrelate quickly, attention naturally weakens with distance.`,
  history: {
    summary: t`The original transformer (2017) added fixed sinusoidal vectors to token embeddings, an absolute encoding. Relative-position schemes (Shaw et al. 2018, Transformer-XL 2019, T5's learned biases) followed because language cares about distance more than absolute index. In 2021 Jianlin Su and colleagues at Zhuiyi Technology proposed rotary position embedding in the RoFormer paper, observing that Euler's formula $e^{\mathrm i\phi} = \cos\phi + \mathrm i\sin\phi$ makes multiplicative rotations turn absolute positions into relative ones inside the dot product. RoPE was adopted by GPT-J and GPT-NeoX, then PaLM and LLaMA, and is now the dominant positional scheme in open LLMs. Its frequency structure also enabled cheap context extension: Position Interpolation, NTK-aware scaling and YaRN all rescale the rotation frequencies.`,
    timeline: [
      { year: '1748', event: 'Euler publishes $e^{\\mathrm i x} = \\cos x + \\mathrm i\\sin x$.' },
      { year: '2017', event: 'Transformers use additive sinusoidal position encodings.' },
      { year: '2021', event: 'Su et al. introduce rotary position embedding (RoFormer).' },
      { year: '2022', event: 'GPT-NeoX-20B and PaLM adopt RoPE.' },
      { year: '2023', event: 'LLaMA standardises RoPE in open models; Position Interpolation and YaRN extend context by rescaling frequencies.' },
      { year: '2024', event: 'Llama 3 raises the RoPE base to 500,000 for long-context training.' },
    ],
  },
  uses: [
    { area: 'Decoder-only LLMs', detail: t`LLaMA, Mistral, Qwen, DeepSeek and most open models apply RoPE to queries and keys in every attention layer.` },
    { area: 'Context extension', detail: t`Rescaling $\theta_i$ (interpolation, NTK scaling, YaRN) lets a model trained at 4k–8k tokens run at 32k–128k with brief fine-tuning.` },
    { area: 'Vision & multimodal', detail: t`2-D and 3-D variants rotate by row/column (and time) indices for image patches and video frames.` },
    { area: 'KV-cache efficiency', detail: t`Because rotation is applied before caching, cached keys need no recomputation as generation proceeds.` },
  ],
  proof: {
    approach: t`Rotation matrices form a group: $R_a^\top = R_{-a}$ and $R_aR_b = R_{a+b}$. The identity is a two-line consequence, applied block by block.`,
    steps: [
      {
        title: 'One 2-D block',
        body: t`Let $R(\phi) = \begin{pmatrix}\cos\phi & -\sin\phi\\ \sin\phi & \cos\phi\end{pmatrix}$. Then $R(\phi)^\top = R(-\phi)$ (orthogonality) and $R(\alpha)R(\beta) = R(\alpha+\beta)$ (angle addition formulas).`,
      },
      {
        title: 'Inner product of rotated vectors',
        body: t`For $q,k\in\mathbb R^2$: $\langle R(m\theta)q, R(n\theta)k\rangle = q^\top R(m\theta)^\top R(n\theta)k = q^\top R(-m\theta)R(n\theta)k = q^\top R((n-m)\theta)k$.`,
      },
      {
        title: 'Block-diagonal extension',
        body: t`$R_{\Theta,m}$ acts independently on the $d/2$ coordinate pairs, and the inner product is the sum of the per-pair inner products. Applying step 2 to each pair with its own $\theta_i$ gives $\langle R_{\Theta,m}q, R_{\Theta,n}k\rangle = \langle q, R_{\Theta,n-m}k\rangle$.`,
      },
      {
        title: 'Complex form',
        body: t`Identify a pair with $\tilde q_i\in\mathbb C$; rotation by $\phi$ is multiplication by $e^{\mathrm i\phi}$, and $\langle a,b\rangle = \operatorname{Re}(\tilde a\,\overline{\tilde b})$. So each term is $\operatorname{Re}\big(\tilde q_ie^{\mathrm im\theta_i}\,\overline{\tilde k_ie^{\mathrm in\theta_i}}\big) = \operatorname{Re}\big(\tilde q_i\overline{\tilde k_i}e^{\mathrm i(m-n)\theta_i}\big)$.`,
      },
      {
        title: 'Shift invariance',
        body: t`Replacing $(m,n)$ by $(m+s,n+s)$ leaves $n-m$ and hence every score unchanged — the property the live diagram lets you test.`,
      },
    ],
    remark: t`The RoFormer paper also shows, via Abel summation, that $\big|\sum_i \tilde q_i\overline{\tilde k_i}e^{\mathrm i(m-n)\theta_i}\big|$ is bounded by a quantity that decays as $|m-n|$ grows, for geometric $\theta_i$ — a long-term decay that matches linguistic intuition.`,
  },
  inAI: {
    summary: t`In a RoPE model, positions never enter the residual stream. Instead, inside each attention layer the query and key vectors are rotated just before the dot product, using precomputed cos/sin tables indexed by token position. During generation the key for each token is rotated once and cached; a new query at position $m$ is rotated by $m$ and compared to all cached keys, automatically producing relative-position-aware scores.`,
    pipeline: [
      { stage: 'Project', detail: t`Compute $q = W_Qh$, $k = W_Kh$ for each token (per head).` },
      { stage: 'Rotate', detail: t`Multiply each coordinate pair by $(\cos m\theta_i, \sin m\theta_i)$ — an elementwise operation, fused into the attention kernel.` },
      { stage: 'Cache', detail: t`Store the rotated keys; they are valid for all future queries.` },
      { stage: 'Score', detail: t`$\operatorname{softmax}(q_m^\top k_n/\sqrt d)$ now depends on content and on $n-m$ only.` },
      { stage: 'Extend context', detail: t`To serve longer prompts than trained on, rescale $\theta_i$ (e.g. YaRN) and briefly fine-tune.` },
    ],
    code: {
      language: 'python',
      caption: 'Applying rotary embeddings (interleaved-pair convention of RoFormer and the original LLaMA code)',
      source: t`
import torch

def rope_tables(seq_len, head_dim, base=10_000.0):
    inv_freq = base ** (-torch.arange(0, head_dim, 2).float() / head_dim)   # θ_i
    angles = torch.outer(torch.arange(seq_len).float(), inv_freq)           # m·θ_i
    return angles.cos(), angles.sin()

def apply_rope(x, cos, sin):            # x: [..., seq, head_dim]
    x1, x2 = x[..., ::2], x[..., 1::2]  # coordinate pairs
    return torch.stack((x1 * cos - x2 * sin, x1 * sin + x2 * cos), dim=-1).flatten(-2)
`,
    },
  },
  viz: 'rope',
  vizCaption: t`Left: one 2-D slice of a query and key, rotated by their positions. Slide “shift both”: the arrows swing, the score does not. Right: average score versus distance for a 128-dimensional head — the long-term decay — and how raising the base stretches it.`,
  videos: [
    { id: 'GQPOtyITy54', title: 'RoPE (Rotary positional embeddings) explained: The positional workhorse of modern LLMs' },
    { id: 'V8r__fXx7tU', title: 'Rotary Positional Embeddings Explained' },
  ],
  references: [
    { label: 'Su et al. (2021). RoFormer: Enhanced Transformer with Rotary Position Embedding.', url: 'https://arxiv.org/abs/2104.09864', kind: 'paper' },
    { label: 'Touvron et al. (2023). LLaMA: Open and Efficient Foundation Language Models.', url: 'https://arxiv.org/abs/2302.13971', kind: 'paper' },
    { label: 'Chen et al. (2023). Extending Context Window of Large Language Models via Positional Interpolation.', url: 'https://arxiv.org/abs/2306.15595', kind: 'paper' },
    { label: 'Peng et al. (2023). YaRN: Efficient Context Window Extension of Large Language Models.', url: 'https://arxiv.org/abs/2309.00071', kind: 'paper' },
    { label: 'Llama Team (2024). The Llama 3 Herd of Models.', url: 'https://arxiv.org/abs/2407.21783', kind: 'paper' },
  ],
  related: ['softmax-gibbs-variational-principle', 'johnson-lindenstrauss-lemma', 'eckart-young-mirsky'],
};

export default entry;
