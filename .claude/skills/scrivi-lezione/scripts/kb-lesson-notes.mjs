// Regenerates the Obsidian note of every published lesson (and nothing else) from the real content files.
// Usage, from the project root: node .claude/skills/scrivi-lezione/scripts/kb-lesson-notes.mjs
// Lab descriptions come from lab-summaries.json (next to this script): add one line for every new lab.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = process.cwd();
const outDir = join(root, 'MachineLearingTheory', '03 Curriculum', 'Lezioni');
if (!existsSync(join(root, 'src/content/deep-learning/modules.yaml'))) {
  console.error('Run this script from the Visual Theory project root.');
  process.exit(2);
}
const { rolldown } = await import(pathToFileURL(join(root, 'node_modules/rolldown/dist/index.mjs')).href);
const { parse } = await import(pathToFileURL(join(root, 'node_modules/yaml/dist/index.js')).href);
const labSummary = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'lab-summaries.json'), 'utf8'));
const modules = parse(readFileSync(join(root, 'src/content/deep-learning/modules.yaml'), 'utf8')).modules;
const base = join(root, 'src/content/deep-learning/lessons');
const lessons = {};
const strip = (s) => s.replace(/^(```|~~~)[^\n]*\n[\s\S]*?^\1[ \t]*$/gm, '');
for (const slug of readdirSync(base)) {
  const dir = join(base, slug);
  if (!existsSync(join(dir, 'meta.yaml'))) continue;
  const meta = parse(readFileSync(join(dir, 'meta.yaml'), 'utf8'));
  const theory = strip(readFileSync(join(dir, 'it.theory.mdx'), 'utf8'));
  const ex = strip(readFileSync(join(dir, 'it.exercises.mdx'), 'utf8'));
  const count = (n) => (ex.match(new RegExp(`<${n}(?![\w.])`, 'g')) ?? []).length;
  const bundle = await rolldown({ input: join(root, 'src/labs', slug, 'scenarios.ts'), logLevel: 'silent', external: [/\.css$/] });
  const { output } = await bundle.generate({ format: 'esm' });
  const mod = await import('data:text/javascript;base64,' + Buffer.from(output[0].code).toString('base64'));
  lessons[slug] = {
    level: meta.level, minutes: meta.readingMinutes, oneLiner: meta.oneLiner.it, prerequisites: meta.prerequisites ?? [],
    knowledge: meta.knowledge.it,
    videos: meta.videos.map((v) => `${v.channel} — ${v.title} (${v.youtubeId})`),
    readings: meta.readings.map((r) => `${r.title} — ${r.url}`),
    h2: [...theory.matchAll(/^##[ \t]+(.+?)[ \t]*$/gm)].map((m) => m[1]),
    h3: [...theory.matchAll(/^###[ \t]+(.+?)[ \t]*$/gm)].map((m) => m[1]),
    quiz: count('Quiz'), pen: count('PenPaper'), code: count('CodeExercise'),
    labFiles: readdirSync(join(root, 'src/labs', slug)).filter((f) => !f.startsWith('.')),
    scenarioTitles: mod.scenarios.map((s) => s.title.it),
    // Some labs export `scenarios` without the prompts (e.g. graph-neural-networks): fall back to the full scenario objects.
    prompts: (mod.scenarios.every((s) => Array.isArray(s.prompts))
      ? mod.scenarios
      : Object.values(mod).filter((v) => v && typeof v === 'object' && Array.isArray(v.prompts) && v.title)
    ).flatMap((s) => s.prompts.map((p) => p.text.it)),
  };
}
const kb = { modules, lessons };
mkdirSync(outDir, { recursive: true });
const missing = Object.keys(lessons).filter((slug) => !labSummary[slug]);
if (missing.length) console.warn('Missing in lab-summaries.json: ' + missing.join(', '));

const published = new Set(Object.keys(kb.lessons));
const index = {};
for (const m of kb.modules) for (const l of m.lessons) index[l.slug] = { ...l, module: m };
const noteName = (slug) => `${index[slug].code} ${index[slug].title.it}`.replace(/[\/:*?"<>|]/g, '');
const levelIt = { base: 'Base', intermediate: 'Intermedio', advanced: 'Avanzato' };
const md = (s) => s.replace(/\$\\tfrac\{\\lambda\}\{2\}x\^2\$/g, '$\\tfrac{\\lambda}{2}x^2$');

for (const [slug, L] of Object.entries(kb.lessons)) {
  const info = index[slug];
  const prereq = L.prerequisites.map((p) => (published.has(p) ? `- [[${noteName(p)}]]` : `- ${index[p].code} ${index[p].title.it} *(in arrivo)*`));
  const ytId = (v) => v.match(/\(([A-Za-z0-9_-]{11})\)$/)[1];
  const videos = L.videos.map((v) => `- [${v.replace(/ \([A-Za-z0-9_-]{11}\)$/, '')}](https://www.youtube.com/watch?v=${ytId(v)})`);
  const readings = L.readings.map((r) => { const i = r.lastIndexOf(' — '); return `- [${r.slice(0, i)}](${r.slice(i + 3)})`; });
  const tree = [];
  for (const h of L.h2) tree.push(`- **${h}**`);
  const prompts = L.prompts.map((p) => `- ${p.trim()}`);
  const nsrc = readFileSync(`${root}/src/content/deep-learning/lessons/${slug}/it.nutshell.mdx`, 'utf8');
  const intro = nsrc.slice(0, nsrc.indexOf('<Example')).trim();
  const exTitle = nsrc.match(/<Example title="([^"]+)"/)[1];
  const exBody = nsrc.slice(nsrc.indexOf('>', nsrc.indexOf('<Example')) + 1, nsrc.indexOf('</Example>')).trim().replace(/\n+/g, ' ');
  const nutshell = `${intro}

> [!example] Esempio: ${exTitle}
> ${exBody}`;
  const usedBy = Object.entries(kb.lessons).filter(([, o]) => o.prerequisites.includes(slug)).map(([s]) => `- [[${noteName(s)}]]`);

  const body = `---
tags: [lezione, deep-learning, ${info.module.id}, ${info.wave === 'mvp' ? 'mvp' : info.wave}]
codice: "${info.code}"
slug: ${slug}
modulo: "${info.module.id} · ${info.module.title.it}"
livello: ${levelIt[L.level]}
minuti: ${L.minutes}
stato: pubblicata
lingue: [it, en]
---

# ${info.code} ${info.title.it}

> [!abstract] In una frase
> ${L.oneLiner}

**Titolo EN:** ${info.title.en} · **Livello:** ${levelIt[L.level]} · **Lettura:** ${L.minutes} min · **Modulo:** ${info.module.title.it} → [[Mappa del curriculum]]

## In breve
${nutshell}

## Prerequisiti
${prereq.join('\n') || '- Nessuno'}

**Conoscenze necessarie**
${L.knowledge.map((k) => `- ${k}`).join('\n')}

## Teoria — struttura
Sezioni principali (identiche in IT ed EN, verificate da \`content-rules\`):
${tree.join('\n')}

Sottosezioni:
${L.h3.map((h) => `- ${md(h)}`).join('\n')}

## Laboratorio interattivo
${labSummary[slug] ?? '_(descrizione del laboratorio da aggiungere in lab-summaries.json)_'}

**Scenari** (Facile → Medio → Difficile)
${L.scenarioTitles.map((t, i) => `${i + 1}. ${t}`).join('\n')}

**Esempi guidati «Prova a…»** (${L.prompts.length}, l'esito di ciascuno è verificato da un test in \`scenarios.test.ts\`)
${prompts.join('\n')}

File del laboratorio: \`src/labs/${slug}/\` → ${L.labFiles.map((f) => `\`${f}\``).join(', ')}

## Esercizi
| Gruppo | Quantità |
|---|---|
| ① Concettuali (quiz con correzione automatica) | ${L.quiz} |
| ② Carta e penna (soluzione completa a scomparsa) | ${L.pen} |
| ③ Codice (Python eseguibile nel browser, con test) | ${L.code} |

## Video (ID verificati con oEmbed)
${videos.join('\n')}

## Letture
${readings.join('\n')}

## Dove si trova
- Contenuti: \`src/content/deep-learning/lessons/${slug}/\` (\`meta.yaml\`, \`it.nutshell.mdx\`, \`it.theory.mdx\`, \`it.exercises.mdx\`, \`en.nutshell.mdx\`, \`en.theory.mdx\`, \`en.exercises.mdx\`, \`code/\`)
- Pagine: \`/it/deep-learning/${slug}/\` · \`/en/deep-learning/${slug}/\`
- In locale: http://localhost:4400/it/deep-learning/${slug}/

## Lezioni che la richiedono
${usedBy.join('\n') || '- Nessuna lezione pubblicata, per ora'}

## Collegamenti
[[Template della lezione]] · [[Lab kit e contratto dei laboratori]] · [[Esercizi e runner Python]]${slug === 'gradient-descent' ? ' · [[Cronologia]] (lezione pilota)' : ''}
`;
  writeFileSync(`${outDir}/${noteName(slug).replace(/[\\/:*?"<>|]/g, '')}.md`, body, 'utf8');
}
console.log('generated', Object.keys(kb.lessons).length);
