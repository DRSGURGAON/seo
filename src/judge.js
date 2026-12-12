// Blind side-by-side review of two blog articles for the same business. The judge sees only "Article A" and
// "Article B", never who wrote them; each pair is judged twice with A and B swapped to cancel position bias.
export const CRITERIA = [
  ['intent', 'Search intent: does it fully answer what someone typing the keyword wants, and answer it in the first paragraph?'],
  ['usefulness', 'Usefulness: concrete, specific, practical help for a real customer in this city (steps, checks, what to ask), not generic filler'],
  ['accuracy', 'Accuracy and honesty: nothing that contradicts the business facts, no invented services, equipment, numbers, timings or guarantees'],
  ['readability', 'Readability: plain, natural English an Indian customer would understand; short sentences; no corporate jargon'],
  ['trust', 'Trust (E-E-A-T): reads like an experienced local operator, balanced advice, no hype'],
  ['seo', 'On-page SEO: keyword in title, meta description, first paragraph and a heading; question headings; FAQ; good meta description'],
  ['conversion', 'Conversion: after reading, how likely is the reader to contact this business'],
];

export const JUDGE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    A: { type: 'OBJECT', properties: Object.fromEntries(CRITERIA.map(([k]) => [k, { type: 'INTEGER' }])), required: CRITERIA.map(([k]) => k) },
    B: { type: 'OBJECT', properties: Object.fromEntries(CRITERIA.map(([k]) => [k, { type: 'INTEGER' }])), required: CRITERIA.map(([k]) => k) },
    invented_or_wrong_A: { type: 'ARRAY', items: { type: 'STRING' } },
    invented_or_wrong_B: { type: 'ARRAY', items: { type: 'STRING' } },
    winner: { type: 'STRING', enum: ['A', 'B', 'tie'] },
    reason: { type: 'STRING' },
  },
  required: ['A', 'B', 'invented_or_wrong_A', 'invented_or_wrong_B', 'winner', 'reason'],
};

const show = b => `Keyword: ${b.keyword}\nTitle: ${b.title}\nMeta description: ${b.description}\n\n${b.body}`;
export function judgePrompt(biz, A, B) {
  return [
    `You are a strict, independent SEO and content quality reviewer. Two blog articles were written for the same business website. Judge them on merit only. Length alone is not quality.`,
    `Business: ${biz.name}, a ${biz.category || 'packers and movers'} business in ${biz.city}. Services it offers (anything else is invented): ${biz.services.join(', ')}.`,
    `Facts about how it works (anything contradicting these is wrong): ${biz.facts.join(' ')}`,
    `Score each article 1-10 on each criterion:\n${CRITERIA.map(([k, d]) => `- ${k}: ${d}`).join('\n')}`,
    `List every invented or wrong claim you find in each article (services not offered, equipment, specific times or distances stated as fact, guarantees, contradictions of the facts). Then pick the article more likely to rank on Google, be quoted by AI answer engines and bring this business enquiries, or "tie".`,
    `===== Article A =====\n${show(A)}`,
    `===== Article B =====\n${show(B)}`,
    `Return JSON only.`,
  ].join('\n\n');
}

// Scores of both orders mapped back to the writers. order1: A=gemini, B=claude; order2: A=claude, B=gemini.
export function combine(r1, r2) {
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const g = [r1.A, r2.B], c = [r1.B, r2.A];
  const avg = arr => Object.fromEntries(Object.keys(arr[0]).map(k => [k, (arr[0][k] + arr[1][k]) / 2]));
  const wins = { gemini: 0, claude: 0, tie: 0 };
  wins[r1.winner === 'A' ? 'gemini' : r1.winner === 'B' ? 'claude' : 'tie']++;
  wins[r2.winner === 'A' ? 'claude' : r2.winner === 'B' ? 'gemini' : 'tie']++;
  return { gemini: avg(g), claude: avg(c), gemini_total: (sum(g[0]) + sum(g[1])) / 2, claude_total: (sum(c[0]) + sum(c[1])) / 2, wins,
    invented: { gemini: [...r1.invented_or_wrong_A, ...r2.invented_or_wrong_B], claude: [...r1.invented_or_wrong_B, ...r2.invented_or_wrong_A] },
    reasons: [r1.reason, r2.reason] };
}
