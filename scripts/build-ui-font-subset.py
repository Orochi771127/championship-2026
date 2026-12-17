"""Build the interface font subset (Owner 2026-11-11: 源泉圓體 GenSenRounded2 TW, SIL OFL 1.1).

  python -X utf8 -P scripts/build-ui-font-subset.py <folder with GenSenRounded2TW-B.otf and -H.otf> [--zh-hans-only]

The source fonts are not in the repository (60 MB): download GenSenRounded2TW-otf.zip from
the v2.100 release of github.com/ButTaiwan/gensen-font. The subset keeps every character the
game's own text uses (source, styles, page, data and locale tables) plus printable ASCII and
common punctuation; anything else (a player-typed name, Thai, Vietnamese accents) falls back
to the system fonts after it in --font-ui. Needs fonttools and brotli.

Simplified Chinese has its own pair (CyberPartnerRoundedSC-*.woff2, Owner 2026-12-17), so that
nobody else downloads it: the same text after text/zhHans.terms.js. The source font has every
Simplified character but sets punctuation in the middle of its square, as Taiwan does; the
Mainland sets it to the lower left, so seven marks are moved.

Writes src/championship/app/ui/fonts/*.woff2 and prints the character count.
tests/championship-ui-font-coverage-cases.mjs reads those files and fails when a Han or kana
character of the game's text is missing: rerun this script in the same change as the new text.
"""
import pathlib
import re
import sys

from fontTools import subset
from fontTools.misc.transform import Offset
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'src' / 'championship' / 'app' / 'ui' / 'fonts'
SOURCES = [('GenSenRounded2TW-B.otf', 'CyberPartnerRounded-Bold.woff2'), ('GenSenRounded2TW-H.otf', 'CyberPartnerRounded-Heavy.woff2')]
HANS_SOURCES = [('GenSenRounded2TW-B.otf', 'CyberPartnerRoundedSC-Bold.woff2'), ('GenSenRounded2TW-H.otf', 'CyberPartnerRoundedSC-Heavy.woff2')]
HANS_TERMS = ROOT / 'src' / 'championship' / 'text' / 'zhHans.terms.js'
# Mainland punctuation: where the mark's left edge and its bottom sit, in thousandths of the square.
HANS_MARKS = {'，': (90, -135), '。': (60, -80), '、': (70, -100), '；': (120, -150), '：': (130, 0), '！': (150, -9), '？': (70, -9)}
TEXT_SUFFIXES = {'.js', '.mjs', '.css', '.html', '.json'}
# Text on its way in from an open branch (2026-12-17: the privacy page of the accounts work), kept so
# that tests/championship-ui-font-coverage-cases.mjs does not stop its merge. Drop a character once it is in src.
RESERVED = '勿政'


def game_characters():
    chars = set(chr(c) for c in range(0x20, 0x7F))
    chars.update(RESERVED)
    chars.update('　、。，．・：；？！「」『』（）［］【】〈〉《》〔〕—–…‧·～﹏％＋－＝／＆＃＠＊×÷→←↑↓▲▼◀▶●○◎★☆♪♥✓✕∞≥≤≠±°′″№¥€£')
    files = [ROOT / 'championship.html', ROOT / 'index.html']
    files += [p for p in (ROOT / 'src').rglob('*') if p.is_file() and p.suffix in TEXT_SUFFIXES]
    for path in files:
        if not path.exists() or path == HANS_TERMS:
            continue
        for ch in path.read_text(encoding='utf8', errors='ignore'):
            if ord(ch) >= 0x80 and not (0xD800 <= ord(ch) <= 0xDFFF):
                chars.add(ch)
    return chars


def simplified_characters(chars):
    """What the game's text becomes in Simplified: each character converted, and the Mainland's own words."""
    terms = HANS_TERMS.read_text(encoding='utf8')
    pairs, phrases = terms.split('export const HANS_PHRASES')
    pairs = ''.join(re.findall(r'["\'`]([^"\'`\n]*)["\'`]', pairs.split('HANS_CHAR_PAIRS', 1)[1]))
    table = dict(zip(pairs[::2], pairs[1::2]))
    words = ''.join(re.findall(r'>([^\s"\'`,>]+)', phrases))
    return {table.get(c, c) for c in chars} | {c for c in words if ord(c) >= 0x80}


def move_marks(font):
    """Set the marks of HANS_MARKS to the lower left of their square."""
    cmap, glyphs, top = font.getBestCmap(), font.getGlyphSet(), font['CFF '].cff.topDictIndex[0]
    for mark, (left, bottom) in HANS_MARKS.items():
        name = cmap[ord(mark)]
        bounds = BoundsPen(glyphs)
        glyphs[name].draw(bounds)
        private = top.FDArray[top.FDSelect[font.getGlyphID(name)]].Private
        width = glyphs[name].width
        pen = T2CharStringPen(None if width == private.defaultWidthX else width - private.nominalWidthX, glyphs)
        glyphs[name].draw(TransformPen(pen, Offset(left - bounds.bounds[0], bottom - bounds.bounds[1])))
        top.CharStrings[name] = pen.getCharString(private, top.GlobalSubrs)


def main():
    hans_only = '--zh-hans-only' in sys.argv
    folders = [arg for arg in sys.argv[1:] if not arg.startswith('--')]
    if len(folders) != 1:
        raise SystemExit(__doc__)
    source_dir = pathlib.Path(folders[0])
    game = game_characters()
    OUT.mkdir(parents=True, exist_ok=True)
    if not hans_only:
        build(source_dir, SOURCES, game)
    build(source_dir, HANS_SOURCES, simplified_characters(game), move_marks)


def build(source_dir, sources, chars, prepare=None):
    for source, target in sources:
        font = TTFont(source_dir / source)
        if prepare:
            prepare(font)
        have = set(font.getBestCmap())
        wanted = sorted(ord(c) for c in chars if ord(c) in have)
        options = subset.Options()
        options.flavor = 'woff2'
        options.layout_features = ['kern', 'locl', 'ccmp', 'mark', 'mkmk']
        options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
        options.notdef_outline = True
        options.desubroutinize = True
        subsetter = subset.Subsetter(options)
        subsetter.populate(unicodes=wanted)
        subsetter.subset(font)
        font.flavor = 'woff2'
        font.save(OUT / target)
        print(f'{target}: {len(wanted)} characters, {(OUT / target).stat().st_size} bytes')
    missing = sorted(c for c in chars if ord(c) not in have and ord(c) < 0x10000)
    han_missing = [c for c in missing if 0x3400 <= ord(c) <= 0x9FFF]
    print(f'not in the font (system fallback): {len(missing)} characters, {len(han_missing)} of them Han: {"".join(han_missing)}')


if __name__ == '__main__':
    main()
