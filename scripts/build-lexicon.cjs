// Inputs: the Oxford 3000/5000 word-list HTML and the English–Vietnamese SQLite dictionary.
const { readFileSync, writeFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const [htmlFile, dictionaryFile] = process.argv.slice(2);
const html = readFileSync(htmlFile, 'utf8');
const db = new DatabaseSync(dictionaryFile, { readOnly: true });
const definitions = db.prepare(
  "SELECT d.pos,d.definition,wd.example FROM words w JOIN word_definitions wd ON w.id=wd.word_id JOIN definitions d ON wd.definition_id=d.id WHERE w.word=? AND d.definition_lang='vi' ORDER BY wd.id",
);
const phonetics = db.prepare(
  'SELECT p.ipa FROM words w JOIN pronunciations p ON w.id=p.word_id WHERE w.word=? AND p.ipa IS NOT NULL ORDER BY p.id LIMIT 1',
);
const codes = {
  verb: ['verb', 'V'],
  noun: ['noun', 'N'],
  adverb: ['adv', 'D'],
  adjective: ['adj', 'A'],
  preposition: ['prep', 'E'],
  pronoun: ['pron', 'P'],
  conjunction: ['C'],
  determiner: ['X', 'P'],
  number: ['M'],
  exclamation: ['O'],
  'indefinite article': ['X'],
  'modal verb': ['V'],
  'auxiliary verb': ['V'],
};
const decode = (str) =>
  str
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"');
const supplement = new Map(
  readFileSync('src/data/lexicon-supplement.txt', 'utf8')
    .trim()
    .split(/\r?\n/)
    .map((line) => {
      const [word, pos, ipa, meaning, example] = line.split('|');
      return [word + '|' + pos, ['/' + ipa + '/', meaning, example]];
    }),
);
const rows = [];
for (const [, attrs, body] of html.matchAll(/<li (data-hw=[^>]+)>([\s\S]*?)<\/li>/g)) {
  const att = (name) => attrs.match(new RegExp(name + '="([^"]*)"'))?.[1];
  const level = att('data-ox5000');
  const slug = body.match(/href="\/definition\/english\/([^"]+)"/)?.[1];
  const p = body.match(/class="pos">([^<]+)/)?.[1];
  if (!level || !slug || !p) continue;
  const word = decode(att('data-hw')).replace('&#x2122;', '™');
  let defs = definitions.all(word);
  const wanted = codes[p] ?? [];
  const score = (d) =>
    (wanted.includes(d.pos) ? 10 : 0) +
    (d.example ? 1 : 0) -
    (d.definition.startsWith('(') ? 2 : 0) -
    (/A \w+ helped the team|She saw the \w+ yesterday/i.test(d.example || '') ? 3 : 0);
  defs.sort((a, b) => score(b) - score(a));
  const best = defs[0];
  const detail = supplement.get(word + '|' + p) ?? [
    phonetics.get(word)?.ipa || '',
    best?.definition || '',
    best?.example || '',
  ];
  rows.push([word, p, level.toUpperCase(), att('data-ox3000') ? 3000 : 5000, slug, ...detail]);
}
if (rows.length < 5000) throw Error('Incomplete Oxford index');
writeFileSync('src/data/oxford.json', JSON.stringify(rows));
console.log({
  entries: rows.length,
  glosses: rows.filter((x) => x[6]).length,
  IPA: rows.filter((x) => x[5]).length,
  examples: rows.filter((x) => x[7]).length,
});
