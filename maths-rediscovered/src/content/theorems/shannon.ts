import type { Theorem } from '../../types';

const t = String.raw;

const entry: Theorem = {
  slug: 'shannon-source-coding',
  catalog: 'MR-005',
  title: "Shannon's Source Coding Theorem",
  aka: ['noiseless coding theorem', 'entropy as the limit of compression', 'Kraft–McMillan inequality'],
  status: 'proven',
  year: 1948,
  authors: ['Claude Shannon', 'Leon Kraft', 'Brockway McMillan', 'David Huffman'],
  domains: ['information-theory', 'llm-training'],
  oneLiner: t`No lossless code can use fewer bits per symbol, on average, than the source's entropy — and codes exist that come within one bit, or arbitrarily close by coding long blocks.`,
  statement: t`H(X) \;\le\; \min_{\text{prefix codes}} \mathbb E[\ell(X)] \;<\; H(X)+1, \qquad H(X) = -\sum_x p(x)\log_2 p(x)`,
  statementNote: t`Coding blocks of $n$ i.i.d. symbols, the optimal rate per symbol $L_n^*/n$ satisfies $H \le L_n^*/n < H + 1/n \to H$.`,
  intuition: t`An outcome with probability $p$ carries $-\log_2 p$ bits of surprise. An ideal code spends exactly that many bits on it: common symbols get short codewords, rare ones long codewords. The average surprise — the entropy — is therefore the cost of describing the source, and no amount of cleverness gets below it without losing information.

For language models this is not an analogy but an identity: the cross-entropy loss a model reports *is* the number of bits per token it would need to compress text using its own predictions with an arithmetic coder.`,
  history: {
    summary: t`Claude Shannon's “A Mathematical Theory of Communication” (Bell System Technical Journal, 1948) defined entropy, proved the source and channel coding theorems, and founded information theory in a single paper. Leon Kraft's 1949 MIT master's thesis gave the inequality characterising prefix codes, and Brockway McMillan extended it to all uniquely decodable codes in 1956. In 1952 David Huffman, then a graduate student in Robert Fano's class, found the greedy algorithm that produces an optimal prefix code — beating his professor, who had been working on the problem with Shannon. Arithmetic coding (Rissanen, Pasco, 1976) removed the one-bit overhead, and today it turns neural predictors into state-of-the-art compressors.`,
    timeline: [
      { year: '1948', event: 'Shannon defines entropy and proves the source coding theorem.' },
      { year: '1949', event: 'Kraft characterises prefix codes: $\\sum 2^{-\\ell_i} \\le 1$.' },
      { year: '1952', event: 'Huffman publishes his optimal prefix-code algorithm.' },
      { year: '1956', event: 'McMillan extends Kraft’s inequality to all uniquely decodable codes.' },
      { year: '1976', event: 'Rissanen and Pasco introduce arithmetic coding.' },
      { year: '1994', event: 'Gage’s byte-pair encoding (BPE) compression algorithm — later the standard LLM tokenizer.' },
      { year: '2023', event: '“Language Modeling Is Compression”: LLMs plus arithmetic coding outperform gzip and PNG.' },
    ],
  },
  uses: [
    { area: 'File & media compression', detail: t`ZIP, PNG, JPEG, MP3 and video codecs all end with an entropy coder (Huffman, arithmetic or ANS) operating near this limit.` },
    { area: 'Tokenisation', detail: t`Byte-pair encoding merges frequent byte pairs, a compression heuristic that shortens sequences and lowers the cost of each training step.` },
    { area: 'Model metrics', detail: t`Perplexity $=2^{\text{cross-entropy in bits}}$ and bits-per-byte are entropy-coding quantities; lower means better compression and better prediction.` },
    { area: 'Experiment design', detail: t`Choosing the most informative question (Wordle, 20 questions, active learning) maximises expected entropy reduction.` },
  ],
  proof: {
    approach: t`The lower bound uses Kraft's inequality plus Gibbs' inequality; the upper bound exhibits a concrete code (the Shannon code) with lengths $\lceil -\log_2 p(x)\rceil$.`,
    steps: [
      {
        title: "Kraft's inequality",
        body: t`A prefix code with lengths $\ell_1,\dots,\ell_m$ over $\{0,1\}$ satisfies $\sum_i 2^{-\ell_i}\le 1$. Reason: let $\ell_{\max}$ be the longest length; codeword $i$ “owns” the $2^{\ell_{\max}-\ell_i}$ leaves below it in the full binary tree of depth $\ell_{\max}$, and prefix-freeness makes these sets disjoint, so $\sum_i 2^{\ell_{\max}-\ell_i}\le 2^{\ell_{\max}}$. Conversely, any lengths satisfying the inequality can be realised by a prefix code.`,
      },
      {
        title: 'Lower bound',
        body: t`Let $Z = \sum_i 2^{-\ell_i}\le 1$ and $q_i = 2^{-\ell_i}/Z$. Then $\mathbb E\ell - H = \sum_i p_i \ell_i + \sum_i p_i\log_2 p_i = \sum_i p_i \log_2\frac{p_i}{q_i} - \log_2 Z = D(p\,\|\,q) - \log_2 Z \;\ge\; 0$, since KL divergence is non-negative (Gibbs) and $\log_2 Z\le 0$.`,
      },
      {
        title: 'Upper bound (Shannon code)',
        body: t`Choose $\ell_i = \lceil -\log_2 p_i\rceil$. Then $2^{-\ell_i}\le p_i$, so $\sum_i 2^{-\ell_i}\le 1$ and a prefix code with these lengths exists. Its expected length is $\sum_i p_i\lceil -\log_2 p_i\rceil < \sum_i p_i(-\log_2 p_i + 1) = H+1$.`,
      },
      {
        title: 'Block coding closes the gap',
        body: t`Apply both bounds to blocks $X^n$ of $n$ i.i.d. symbols, whose entropy is $nH$: $nH \le L_n^* < nH + 1$. Dividing by $n$ gives $H\le L_n^*/n < H + 1/n$.`,
      },
      {
        title: 'Optimality of Huffman',
        body: t`Huffman's greedy merge of the two least likely symbols yields a prefix code with minimum expected length (exchange argument: some optimal code has the two rarest symbols as sibling leaves at maximum depth). So Huffman always lands in $[H, H+1)$, as the live diagram shows.`,
      },
    ],
  },
  inAI: {
    summary: t`Pre-training a language model minimises the cross-entropy $\mathbb E[-\log p_\theta(x_t\mid x_{<t})]$ — by this theorem, the expected code length of the training data under the model. Better models literally compress text better, and with an arithmetic coder a language model becomes a working compressor. The same lens explains tokenisers (compression front-ends), perplexity (an exponentiated code length) and scaling-law plots, whose $y$-axis is bits.`,
    pipeline: [
      { stage: 'Tokenise', detail: t`BPE compresses raw bytes into ~3–4 characters per token for English, so each prediction covers more text.` },
      { stage: 'Predict', detail: t`The transformer outputs $p_\theta(\cdot\mid x_{<t})$ over the vocabulary.` },
      { stage: 'Score', detail: t`The loss $-\log_2 p_\theta(x_t\mid x_{<t})$ is the number of bits an ideal coder would spend on the actual next token.` },
      { stage: 'Report', detail: t`Average over a corpus for bits per token; divide by bytes for bits-per-byte (tokenizer-independent); exponentiate for perplexity.` },
      { stage: 'Compress (optional)', detail: t`Feed the same probabilities to an arithmetic coder to produce a file whose size is within a few bits of the summed loss.` },
    ],
    code: {
      language: 'python',
      caption: 'From cross-entropy loss to compression metrics',
      source: t`
import math

def metrics(total_nll_nats, n_tokens, n_bytes):
    bits = total_nll_nats / math.log(2)          # code length of the corpus under the model
    return {
        "bits_per_token": bits / n_tokens,
        "bits_per_byte": bits / n_bytes,         # comparable across tokenizers
        "perplexity": math.exp(total_nll_nats / n_tokens),
        "compression_ratio": (8 * n_bytes) / bits,
    }
`,
    },
  },
  viz: 'source-coding',
  vizCaption: t`Edit the symbol frequencies. The table shows each symbol's surprise $-\log_2 p$ and its Huffman codeword; the strip shows entropy $H$, the guaranteed window $[H,H+1)$, and how coding blocks of 2 or 3 symbols moves the rate toward $H$.`,
  videos: [
    { id: 'v68zYyaEmEA', title: 'Solving Wordle using information theory', channel: '3Blue1Brown' },
  ],
  references: [
    { label: 'Shannon, C. E. (1948). A Mathematical Theory of Communication. Bell System Technical Journal 27.', url: 'https://doi.org/10.1002/j.1538-7305.1948.tb01338.x', kind: 'paper' },
    { label: 'Huffman, D. A. (1952). A Method for the Construction of Minimum-Redundancy Codes. Proc. IRE 40(9).', url: 'https://doi.org/10.1109/JRPROC.1952.273898', kind: 'paper' },
    { label: 'Delétang et al. (2023). Language Modeling Is Compression.', url: 'https://arxiv.org/abs/2309.10668', kind: 'paper' },
    { label: 'Sennrich, Haddow & Birch (2015). Neural Machine Translation of Rare Words with Subword Units (BPE).', url: 'https://arxiv.org/abs/1508.07909', kind: 'paper' },
    { label: 'Cover & Thomas, Elements of Information Theory, ch. 5 (Wiley, 2006).', url: 'https://doi.org/10.1002/047174882X', kind: 'book' },
  ],
  related: ['kl-divergence-gibbs-inequality', 'softmax-gibbs-variational-principle', 'kelly-criterion'],
};

export default entry;
