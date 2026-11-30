// private/prolab/enrich/out-NN.json(보강 결과)을 private/questions/prolab-2610.json 에 합친다.
// 사용: node scripts/merge_enrich.mjs   → 그 뒤 seed.mjs 로 DB 반영. 여러 번 돌려도 된다.
import fs from 'node:fs'
const F = 'private/questions/prolab-2610.json'
const qs = JSON.parse(fs.readFileSync(F, 'utf8'))
const Q = new Map(qs.map((q) => [q.id, q]))
let n = 0, files = 0, diff = 0
for (const f of fs.readdirSync('private/prolab/enrich').filter((x) => /^out-\d+\.json$/.test(x)).sort()) {
  files++
  for (const o of JSON.parse(fs.readFileSync('private/prolab/enrich/' + f, 'utf8'))) {
    const q = Q.get(o.id)
    if (!q || o.optionNotes?.length !== q.options.length) throw new Error(`${f}: ${o.id} 보기 수 불일치`)
    const ko = q.stem + '\n' + q.options.join('\n'), en = (q.stemEn + '\n' + q.optionsEn.join('\n')).toLowerCase()
    Object.assign(q, {
      optionNotes: o.optionNotes, intent: o.intent, perspective: o.perspective, tip: o.tip, edition: o.edition,
      keyPhrases: o.ko.filter((p) => ko.includes(p)), keyPhrasesEn: o.en.filter((p) => en.includes(p.toLowerCase())),
    })
    if (o.diffNote) { q.diffNote = o.diffNote; diff++ } else delete q.diffNote
    n++
  }
}
fs.writeFileSync(F, JSON.stringify(qs, null, 2))
console.log(`보강 ${n}문항 (${files}묶음), diffNote ${diff}, 미보강 ${qs.filter((q) => !q.optionNotes).length}`)
