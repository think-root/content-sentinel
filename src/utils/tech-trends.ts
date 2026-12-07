const STOP_WORDS = new Set([
  'the', 'and', 'or', 'of', 'to', 'in', 'a', 'an', 'is', 'for', 'on', 'with', 'by', 'as',
  'at', 'from', 'it', 'that', 'this', 'which', 'be', 'are', 'was', 'were', 'has', 'have',
  'had', 'but', 'not', 'so', 'if', 'then', 'else', 'when', 'where', 'why', 'how', 'all',
  'any', 'some', 'no', 'out', 'up', 'down', 'about', 'into', 'over', 'after', 'before',
  'under', 'above', 'only', 'just', 'more', 'most', 'such', 'like', 'than', 'can', 'could',
  'will', 'would', 'should', 'may', 'might', 'must', 'do', 'does', 'did', 'done', 'get',
  'got', 'make', 'made', 'see', 'saw', 'seen', 'use', 'used', 'using', 'new', 'old',
  'good', 'bad', 'high', 'low', 'great', 'small', 'big', 'large', 'long', 'short',
  'best', 'better', 'top', 'simple', 'complex', 'easy', 'hard', 'real', 'virtual',
  'api', 'app', 'web', 'data', 'code', 'file', 'user', 'system', 'tool', 'agent', 'sdk', 'router',
  // Generic words that open repository descriptions but name no technology.
  'curated', 'automated', 'lightweight', 'minimal', 'modern', 'fast', 'powerful', 'awesome',
  'complete', 'interactive', 'scalable', 'modular', 'native', 'official', 'collection',
  'framework', 'library', 'toolkit', 'platform', 'engine', 'dashboard', 'server', 'client',
  'plugin', 'template', 'guide', 'list', 'build', 'create', 'run', 'manage', 'design', 'desktop',
]);

// Hyphenated English describes rather than names: "High-performance", "Open-source",
// "Experience-Driven", "Black-Box". Segments of one or two letters ("Wi-Fi", "Objective-C",
// "D-Bus") and digits ("GPT-4") keep real names out of it.
const HYPHENATED_MODIFIER_REGEX = /^(?:[A-Z][a-z]+(?:-[a-z]+)+|[A-Z][a-z]{2,}(?:-[A-Z]?[a-z]{2,})+)$/;

// Consecutive capitalized words: "Claude Code", "Composio Tool Router", "Claude Agent SDK".
const MULTI_WORD_REGEX = /\b([A-Z][a-zA-Z0-9-]*\s+(?:[A-Z][a-zA-Z0-9-]*\s*)+)\b/g;

const MAX_PHRASE_WORDS = 3;

const isStopWord = (word: string) => STOP_WORDS.has(word.toLowerCase());
const isHyphenatedModifier = (word: string) => HYPHENATED_MODIFIER_REGEX.test(word);

const phraseFromRun = (run: string): string | null => {
  const parts = run.trim().split(/\s+/);

  while (parts.length > 0 && isStopWord(parts[0])) parts.shift();

  // A longer capitalized run is a slogan ("Experience-Driven Black-Box Cost Control"), not a name.
  if (parts.length > MAX_PHRASE_WORDS) return null;

  // Leading stop words and modifiers describe the name after them: "The OpenAI" -> "OpenAI",
  // "Open-source Framework Kubernetes" -> "Kubernetes". A trailing stop word belongs to the
  // name ("Claude Agent SDK"); a trailing modifier does not.
  while (parts.length > 0 && (isStopWord(parts[0]) || isHyphenatedModifier(parts[0]))) parts.shift();
  while (parts.length > 0 && isHyphenatedModifier(parts[parts.length - 1])) parts.pop();

  if (parts.length === 0 || parts.some(isHyphenatedModifier)) return null;

  const phrase = parts.join(' ');
  if (phrase.length < 2) return null;

  return phrase;
};

/** Technology names mentioned in a repository description. */
export const extractKeywords = (text: string): string[] => {
  const keywords: string[] = [];

  // "OpenAI/Gemini" -> "OpenAI / Gemini"
  let processedText = text.replace(/\//g, ' / ');

  for (const match of processedText.matchAll(MULTI_WORD_REGEX)) {
    const phrase = phraseFromRun(match[0]);
    if (phrase) keywords.push(phrase);
  }

  // Each run counts once, as a whole: "Claude Code" must not also add "Claude" and "Code".
  processedText = processedText.replace(MULTI_WORD_REGEX, ' ');

  const tokens = processedText.replace(/[^\w\s-]/g, ' ').split(/\s+/);

  for (const token of tokens) {
    const cleanToken = token.replace(/^[-_]+|[-_]+$/g, '');
    if (cleanToken.length < 2) continue;

    // Acronyms: AI, CLI, SVGs.
    if (/^[A-Z]{2,}s?$/.test(cleanToken)) {
      keywords.push(cleanToken);
      continue;
    }

    // Capitalized, PascalCase or hyphenated names: Polymarket, CPython, DAW-like, GPT-4.
    if (!/[A-Z]/.test(cleanToken)) continue;
    if (isStopWord(cleanToken) || isHyphenatedModifier(cleanToken)) continue;

    keywords.push(cleanToken);
  }

  return keywords;
};

const ELLIPSIS = '...';

/**
 * A chart axis label of at most two words and maxChars characters, ellipsis included.
 * Hyphens separate words too, so "Experience-Driven Black-Box" counts as four.
 */
export const formatTechLabel = (label: string, maxChars: number): string => {
  const words = label.split(/[\s-]+/).filter(Boolean);
  let text = label;
  let truncated = false;

  if (words.length > 2) {
    text = label.match(/^[\s-]*[^\s-]+[\s-]+[^\s-]+/)?.[0] ?? label;
    truncated = true;
  }

  if (!truncated && text.length <= maxChars) return text;

  if (text.length + ELLIPSIS.length > maxChars) {
    text = text.slice(0, Math.max(1, maxChars - ELLIPSIS.length));
  }

  return `${text.replace(/[\s.-]+$/, '')}${ELLIPSIS}`;
};
