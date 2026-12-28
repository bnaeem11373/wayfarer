/**
 * Simple on-device word filter for Feed posts and comments.
 * Catches common swears, slurs and look-alike spellings (sh1t, f.u.c.k, fuuuck) and replaces them with asterisks.
 * IMPORTANT: when the online server is connected, run the same check on the server too,
 * so a modified app can't skip it.
 */
const ROOTS = [
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'cock', 'pussy', 'asshole', 'bastard', 'slut', 'whore', 'wank', 'twat', 'prick',
  'motherfucker', 'bullshit', 'dumbass', 'jackass', 'retard', 'nigger', 'nigga', 'faggot', 'fag', 'chink', 'spic', 'kike',
  'tranny', 'dyke', 'paki', 'raghead', 'wetback', 'gook', 'coon', 'cracker', 'beaner', 'kys',
];
const LEET: Record<string, string> = { '0': 'o', '1': 'i', '!': 'i', '3': 'e', '4': 'a', '@': 'a', '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g' };
/** Words that contain a root but are fine (Scunthorpe problem). */
const ALLOW = new Set(['scunthorpe', 'cockpit', 'cocktail', 'peacock', 'hancock', 'shitake', 'shiitake', 'dickens', 'assess', 'assassin', 'classic', 'passion', 'bassist', 'cocker', 'crackers', 'pakistan', 'pakistani', 'spice', 'spicy', 'fagioli', 'dikes', 'class', 'grass', 'glass', 'mass', 'pass', 'bass', 'brass', 'embassy', 'harass']);

const normalize = (w: string) =>
  w.toLowerCase().split('').map(c => LEET[c] ?? c).join('')
    .replace(/[^a-z]/g, '')        // drop dots, dashes, spaces inside the word
    .replace(/(.)\1{2,}/g, '$1$1'); // fuuuuck -> fuuck

/** Strong words are caught even inside other words (e.g. "fuckface"); the rest only as whole words, so names like Hitchcock or Dickinson pass. */
const STRONG = ['fuck', 'shit', 'cunt', 'bitch', 'nigger', 'nigga', 'faggot', 'motherfucker', 'whore', 'asshole', 'bullshit', 'slut', 'pussy', 'wank', 'twat'];
const SUFFIX = '(?:s|es|ed|er|ers|ing|in|y|ie|ies|head|face|hole|bag)?';
const rx = (r: string) => r.split('').map(ch => `${ch}+`).join('');
const STRONG_RE = new RegExp(STRONG.map(rx).join('|'));
const WEAK_RE = new RegExp(`^(?:${ROOTS.filter(r => !STRONG.includes(r)).map(rx).join('|')})${SUFFIX}$`);

export function isBad(word: string) {
  const n = normalize(word);
  if (!n || ALLOW.has(n)) return false;
  return STRONG_RE.test(n) || WEAK_RE.test(n);
}

/** Returns cleaned text and how many words were filtered. */
export function cleanText(text: string): { text: string; filtered: number } {
  let filtered = 0;
  const out = text.replace(/[\p{L}\p{N}@$!+.*_-]+/gu, tok => {
    if (!isBad(tok)) return tok;
    filtered++;
    const letters = tok.replace(/[^\p{L}\p{N}]/gu, '');
    return letters[0] + '*'.repeat(Math.max(2, letters.length - 1));
  });
  return { text: out, filtered };
}
