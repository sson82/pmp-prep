#!/usr/bin/env python3
"""ProLab PMP Exam(v26.10 등) 추출 텍스트 → 문항 JSON(분류 전).

사용: python3 scripts/parse_prolab.py <KR.txt> <ENKR.txt> <out.json> [--batch 2610] [--en <EN.txt>]

- KR(한글판)을 기준으로 문항·보기·정답·해설을 파싱한다.
- PDF 줄바꿈 자리에서 띄어쓰기가 사라지므로, 줄 폭이 다른 ENKR(한영판)의 같은 한글 문장과
  공백을 뺀 위치로 맞춰 줄바꿈 자리의 공백 여부를 복원한다. 두 파일이 같은 자리에서 줄바꿈하면
  문장부호 뒤에만 공백을 넣는다.
- 결과는 private/ 아래에만 쓴다 (저작권 자료 — git 금지).
"""
import json, re, sys

NOISE = re.compile(r'^(===== page \d+ =====|\(C\) 20\d\d ProLab|©.*ProLab.*|PMP Exam — .*|pmpquiz\.co\.kr|- \d+ / \d+ -|정답 / 해설|Answers / Explanations.*)$')
HANGUL = re.compile(r'[가-힣]')
OPT = re.compile(r'^\s?([A-F])\.$')
QHEAD = re.compile(r'^Q(\d+)$')
ANS_KR = re.compile(r'^Q(\d+) 정답:\s*([A-F](?:\s*,\s*[A-F])*)\s*$')
ANS_EN = re.compile(r'^Q(\d+) (Ans|Answer):')
BRK = '\x00'


def lines_of(path):
    return [l.rstrip('\n') for l in open(path, encoding='utf-8') if not NOISE.match(l.strip())]


def parse(path, want_hangul_stem):
    """returns {n: {'stem': str(BRK joined), 'options': [..], 'answer': 'A,C', 'expl': str}}"""
    L = lines_of(path)
    qs, i = {}, 0
    cur = None  # (n, field, idx)
    mode = 'q'
    expl_n = None
    for raw in L:
        s = raw.strip()
        if not s:
            continue
        m = QHEAD.match(s)
        if m:
            n = int(m.group(1)); mode = 'q'; expl_n = None
            cur = {'n': n, 'stem': [], 'options': [], 'field': 'stem'}
            # ENKR: 같은 번호가 영문·한글 두 번 나온다 → 한글 쪽만 채택(나중에 판정)
            qs.setdefault(n, []).append(cur)
            continue
        m = ANS_KR.match(s)
        if m:
            mode = 'a'; expl_n = int(m.group(1))
            rec = qs[expl_n]
            for c in rec:
                c['answer'] = m.group(2).replace(' ', '')
                c['expl'] = []
            continue
        if ANS_EN.match(s):
            mode = 'skip'; expl_n = None
            continue
        if mode == 'skip':
            continue
        if mode == 'a' and expl_n is not None:
            for c in qs[expl_n]:
                c['expl'].append(s)
            continue
        if mode == 'q' and cur is not None:
            m = OPT.match(raw)
            if m:
                cur['options'].append([]); cur['field'] = 'opt'
                continue
            if cur['field'] == 'stem':
                cur['stem'].append(s)
            else:
                cur['options'][-1].append(s)
    out = {}
    for n, cands in qs.items():
        pick = [c for c in cands if HANGUL.search(' '.join(c['stem']))] if want_hangul_stem else cands
        if not pick:
            continue
        c = pick[-1] if want_hangul_stem else pick[0]
        out[n] = {
            'stem': BRK.join(c['stem']),
            'options': [BRK.join(o) for o in c['options']],
            'answer': c.get('answer'),
            'expl': BRK.join(c.get('expl', [])),
        }
    return out


PUNCT_END = re.compile(r'[.,?!:;)\]」』”’]$')


def resolve(a, b):
    """a: KR text with BRK at line breaks, b: ENKR text with BRK. Return a with spaces restored."""
    def strip_map(t):
        # 공백·BRK를 뺀 문자열과, 각 압축 위치 앞에 공백/BRK가 있었는지
        chars, before = [], []
        pend = ''
        for ch in t:
            if ch == ' ' or ch == BRK:
                pend += ch
            else:
                chars.append(ch); before.append(pend); pend = ''
        return ''.join(chars), before
    ca, ba = strip_map(a)
    cb, bb = strip_map(b) if b else ('', [])
    same = ca == cb
    res = []
    for k, ch in enumerate(ca):
        p = ba[k]
        if k > 0 and p:
            if BRK in p:
                if ' ' in p:
                    sep = ' '
                elif same and BRK not in bb[k]:
                    sep = ' ' if ' ' in bb[k] else ''
                else:
                    sep = ' ' if (PUNCT_END.search(res[-1]) or not HANGUL.search(res[-1] + ch)) else ''
                res.append(sep)
            else:
                res.append(' ')
        res.append(ch)
    return ''.join(res).strip()


def format_table(t):
    """지문 속 한 줄짜리 마크다운 표('| a | b | |---|---| | 1 | 2 |')를 줄 단위로 편다."""
    i = t.find(' | ')
    if i < 0 or '|---' not in t:
        return t
    head, tbl = t[:i].rstrip(), t[i:].strip()
    tbl = re.sub(r'\|\s+\|', '|\n|', tbl)
    return head + '\n\n' + tbl


def english(en_path):
    """영문판에서 {번호: (stemEn, optionsEn)} 을 뽑는다. 영문 표는 ■ 로 줄이 나뉘어 있다."""
    def en(t):
        t = resolve(t, None)
        if '■' in t:
            return re.sub(r'[ \t]*\n[ \t]*', '\n', t.replace('■', '\n')).strip()
        return format_table(t)
    return {n: (en(e['stem']), [en(o) for o in e['options']]) for n, e in parse(en_path, want_hangul_stem=False).items()}


def main():
    kr, enkr, outp = sys.argv[1:4]
    batch = sys.argv[sys.argv.index('--batch') + 1] if '--batch' in sys.argv else '2610'
    A = parse(kr, want_hangul_stem=False)
    B = parse(enkr, want_hangul_stem=True)
    EN = english(sys.argv[sys.argv.index('--en') + 1]) if '--en' in sys.argv else {}
    out, skipped, stats = [], [], {'aligned': 0, 'fallback': 0}
    for n in sorted(A):
        q, r = A[n], B.get(n, {})
        opts = q['options']
        if not q['answer'] or len(opts) < 4 or any(not o for o in opts):
            skipped.append((n, 'parse')); continue
        def fix(x, y):
            same = y is not None and x.replace(' ', '').replace(BRK, '') == y.replace(' ', '').replace(BRK, '')
            stats['aligned' if same else 'fallback'] += 1
            return resolve(x, y if same else None)
        stem = format_table(fix(q['stem'], r.get('stem')))
        ro = r.get('options') or []
        options = [fix(o, ro[i] if i < len(ro) else None) for i, o in enumerate(opts)]
        expl = fix(q['expl'], r.get('expl'))
        ans = [ord(x) - 65 for x in q['answer'].split(',')]
        if any(a >= len(options) for a in ans):
            skipped.append((n, 'answer-range')); continue
        out.append({
            'id': f'pl-{batch}-{n:04d}',
            **({'stemEn': EN[n][0], 'optionsEn': EN[n][1]} if n in EN and len(EN[n][1]) == len(options) else {}),
            'stem': stem, 'options': options, 'answer': ans, 'explanation': expl,
            'source': f'ProLab PMP Exam v{batch[:2]}.{batch[2:]} #{n}',
            'answerBasis': 'official',
        })
    json.dump(out, open(outp, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print(f'parsed {len(out)} / KR {len(A)} / ENKR {len(B)}; skipped {skipped}; fields {stats}')


if __name__ == '__main__':
    main()
