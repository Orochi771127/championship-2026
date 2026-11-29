"""Runtime table for the contact shadow under a partner's feet (ranch, hunt, battle).

Per species and ranch sequence: the median lower-body (lowest 30%) mass-centre offset from the
drawn bounds centre and the lower-body width, both as fractions of the drawn width. Rows equal
to the default (offset 0, width >= the clamp .92) are left out. Row = [speciesId, sequence,
offset, width]. `sequences` lists what was measured: a missing row for one of them means the
default was measured; any other sequence falls back to the species' idle row at run time.
`measuredFrom` names the artwork read (scripts/qa/footprint/selection-digest.mjs).

usage: build_footprint_table.py FRAMES_CSV OUT_JSON SETS SHA256
"""
import csv, json, statistics as st, sys

src, out, sets, sha = sys.argv[1:5]
rows = list(csv.DictReader(open(src, encoding='utf-8-sig')))
by = {}
for r in rows:
    by.setdefault(r['speciesId'], {}).setdefault(r['seq'], []).append(r)
species = {}
for sp in sorted(by):
    seqs = {}
    for q in sorted(by[sp], key=int):
        v = by[sp][q]
        lat = round(st.median(float(x['lowerLat']) for x in v), 2)
        lw = round(min(st.median(float(x['lowerW']) for x in v), .92), 2)
        if abs(lat) < .01 and lw >= .92:
            continue
        seqs[q] = [lat, lw]
    if seqs:
        species[sp] = seqs
doc = {'schemaVersion': 1, 'kind': 'RAISING_CONTACT_FOOTPRINTS',
       'method': 'Rows [speciesId, sequence, offset, width]: median over the ranch sequences 0/2/3/13/14 of every frame (alpha > 32): [lower-body mass-centre offset, lower-body width], fractions of the drawn width. Missing rows: [0, 0.92].',
       'frames': len(rows), 'sequences': [0, 2, 3, 13, 14], 'measuredFrom': {'sets': int(sets), 'sha256': sha},
       'default': [0, .92], 'depth': .86, 'front': .4, 'depthPerHeight': .35, 'minDepth': 2,
       'rows': [[sp, int(q), *v] for sp, seqs in species.items() for q, v in seqs.items()]}
open(out, 'w', encoding='utf-8', newline='\n').write(json.dumps(doc, ensure_ascii=False, separators=(',', ':')) + '\n')
print(len(species), 'species with rows', sum(len(v) for v in species.values()), 'rows', len(json.dumps(doc)), 'bytes')
