import json, sys, re, collections
from wordfreq import zipf_frequency
src, bad, proper_path, out = sys.argv[1:5]
proper = set(open(proper_path).read().split())
badset = set(w.lower() for w in json.load(open(bad)) if ' ' not in w)
words = [w.strip() for w in open(src) if re.fullmatch(r'[a-z]{3,15}', w.strip())]
def isbad(w):
    if w in proper or (w.endswith('s') and w[:-1] in proper): return True
    if w in OK: return False
    return w in badset or (w.endswith('s') and w[:-1] in badset)
OK = set('escort escorts snatch domination intercourse eunuch hardcore playboy swinger swingers rectum sadism suck sucks hooker hookers grope tosser tossers bondage nude nudes nudity topless undressing poof sexual sexually sexuality erotic genitals nipple nipples panties panty lovemaking orgy kinky horny busty bastard bastards scat scats'.split())
groups = collections.defaultdict(list)
n = 0
for w in words:
    if isbad(w): continue
    z = round(zipf_frequency(w, 'en'), 1)
    groups[int(round(z*10))].append(w); n += 1
with open(out, 'w') as f:
    for k in sorted(groups, reverse=True):
        f.write(str(k) + ' ' + ' '.join(groups[k]) + '\n')
print(n, 'words', len(groups), 'groups', 'zero:', len(groups.get(0, [])))
