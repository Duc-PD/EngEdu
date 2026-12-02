// Rebuild from dictionary_en_vi.db, the same CC BY-SA dictionary used for the Oxford glossary.
const { writeFileSync } = require('node:fs');
const { DatabaseSync } = require('node:sqlite');
const { resolve } = require('node:path');

const db = new DatabaseSync(process.argv[2], { readOnly: true });
const rows = db.prepare(`
  SELECT w.word, d.pos, d.definition, wd.example
    FROM words w
    JOIN word_definitions wd ON w.id = wd.word_id
    JOIN definitions d ON wd.definition_id = d.id
   WHERE w.lang_code = 'en' AND d.definition_lang = 'vi'
     AND d.pos IN ('idiom', 'V') AND instr(trim(w.word), ' ') > 0
     AND length(trim(d.definition)) > 0 AND length(trim(wd.example)) > 0
   ORDER BY lower(w.word), wd.id
`);
const particles = new Set(
  'about above across after against ahead along apart around aside at away back behind by down for forth forward from in into of off on onto out over round through to together towards under up upon with without'.split(
    ' ',
  ),
);
const normal = (text) => text.trim().replace(/\s+/g, ' ');
const entries = [];
const seen = new Set();
for (const row of rows.iterate()) {
  const term = normal(row.word)
    .replace(/[’‘]/g, "'")
    .replace(/[.!]+$/, '');
  const words = term.toLowerCase().split(' ');
  const kind = row.pos === 'idiom' ? 'Idioms' : 'Phrasal Verbs';
  // Import verb + particle/preposition combinations, excluding unrelated multiword verb labels.
  if (
    row.pos === 'V' &&
    !(
      words.length >= 2 &&
      words.length <= 3 &&
      /^[a-z-]+$/.test(words[0]) &&
      words.slice(1).every((word) => particles.has(word))
    )
  )
    continue;
  const example = normal(row.example);
  if (/helped the team finish the project|she saw the .+ yesterday/i.test(example)) continue;
  const meaning = normal(row.definition);
  const key = JSON.stringify([
    kind,
    term.toLowerCase(),
    meaning.toLowerCase(),
    example.toLowerCase(),
  ]);
  if (seen.has(key)) continue;
  seen.add(key);
  entries.push([kind, term, meaning, example]);
}
db.close();
writeFileSync(
  resolve(__dirname, '../src/data/phrase-dictionary.json'),
  '[\n' + entries.map((row) => '  ' + JSON.stringify(row)).join(',\n') + '\n]\n',
);
console.log(entries.length + ' bilingual phrase senses.');
