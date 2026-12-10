# Pretendard GOV Variable 에서 research-library-sans-kr.chars.txt 의 글자만 남기고 굵기 축을 400–800 으로 줄인다.
# OFL 의 예약 이름('Pretendard GOV', 'Source') 때문에 바뀐 판의 이름을 'Research Library Sans' 로 바꾼다.
#   python3 research-library-sans-kr.py <PretendardGOVVariable.woff2 의 경로>
# 글자 목록은 이 파일 옆에서 읽고, 결과도 이 파일 옆에 쓴다.
import os, sys
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.varLib import instancer
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'research-library-sans-kr.woff2')
text = open(os.path.join(HERE, 'research-library-sans-kr.chars.txt'), encoding='utf-8').read()
f = TTFont(sys.argv[1] if len(sys.argv) > 1 else 'PretendardGOVVariable.woff2')
opt = subset.Options(); opt.flavor = None; opt.layout_features = ['*']; opt.name_IDs = ['*']; opt.notdef_outline = True; opt.hinting = False
s = subset.Subsetter(options=opt); s.populate(text=text); s.subset(f)
f = instancer.instantiateVariableFont(f, {'wght': (400, 800)})
NEW = 'Research Library Sans'
name = f['name']
for rec in name.names:
    if rec.nameID not in (0, 7, 8, 9, 10, 11, 12, 13, 14):
        old = rec.toUnicode()
        v = old.replace('Pretendard GOV Variable', NEW).replace('Pretendard GOV', NEW).replace('PretendardGOVVariable', NEW.replace(' ', '')).replace('PretendardGOV', NEW.replace(' ', ''))
        rec.string = v
f.flavor = 'woff2'
f.save(OUT)
g = TTFont(OUT)
print('glyphs', g['maxp'].numGlyphs, 'cmap', len(g.getBestCmap()), 'axes', [(a.axisTag, a.minValue, a.maxValue) for a in g['fvar'].axes])
print('names', sorted({r.toUnicode() for r in g['name'].names if r.nameID in (1,4,6,16)}))
left = [r.toUnicode() for r in g['name'].names if 'Pretendard' in r.toUnicode() and r.nameID not in (0, 13, 14)]
print('Pretendard left in name ids other than copyright/license:', left)
