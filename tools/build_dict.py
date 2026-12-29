#!/usr/bin/env python3
"""Bygger dict.js (en DAWG) av SALDO:s morfologi.

Användning: python3 -I tools/build_dict.py saldom.xml dict.js
Källa: https://spraakbanken.gu.se/resurser/saldom (CC BY 4.0)

Varje kant är ett uint32: bit 0-4 bokstav, bit 5 ordslut, bit 6 sista syskon,
bit 7-31 index för första barnkanten (0 = inga barn). Rotens kanter ligger först
från index 1.
"""
import base64, collections, math, re, struct, sys

ALPHA = "abcdefghijklmnopqrstuvwxyzåäö"
POS = {"nn", "av", "vb", "ab", "in", "pp", "pn", "sn", "kn", "nl", "al"}
SKIP = {"ci", "cm", "sms", "c"}          # bara förled i sammansättningar
ok = re.compile(r"[a-zåäö]{2,15}\Z").match
rx = re.compile(r'att="(\w+)" val="([^"]*)"')

words, pos, form = set(), "", ""
with open(sys.argv[1], encoding="utf8") as f:
    for line in f:
        m = rx.search(line)
        if not m:
            continue
        a, v = m.groups()
        if a == "partOfSpeech":
            pos = v
        elif a == "writtenForm":
            form = v
        elif a == "msd" and pos in POS and v not in SKIP:
            if pos == "av" and v.endswith("gen"):
                continue
            w = form.replace("é", "e")
            # Ord utan vokal är böjda bokstavsnamn ("ss"), utom utrop som "hm".
            if ok(w) and (pos == "in" or set(w) & set("aeiouyåäö")):
                words.add(w)

idx = {c: i for i, c in enumerate(ALPHA)}
words = sorted(words, key=lambda w: [idx[c] for c in w])
print(len(words), "ord", collections.Counter(map(len, words)))
print("tvåbokstavsord:", " ".join(w for w in words if len(w) == 2))

# Minimal DAWG ur sorterad lista. Nod = [slut, {bokstav: nod}]
root, reg, stack, prev = [False, {}], {}, [], ""
def shrink(n):
    while len(stack) > n:
        parent, c, node = stack.pop()
        key = (node[0], tuple((k, id(x)) for k, x in node[1].items()))
        if key in reg:
            parent[1][c] = reg[key]
        else:
            reg[key] = node
for w in words:
    n = 0
    while n < min(len(w), len(prev)) and w[n] == prev[n]:
        n += 1
    shrink(n)
    node = stack[-1][2] if stack else root
    for c in w[n:]:
        new = [False, {}]
        node[1][c] = new
        stack.append((node, c, new))
        node = new
    node[0] = True
    prev = w
shrink(0)

start, order, nxt = {id(root): 1}, [root], 1 + len(root[1])
i = 0
while i < len(order):
    for ch in order[i][1].values():
        if ch[1] and id(ch) not in start:
            start[id(ch)] = nxt
            nxt += len(ch[1])
            order.append(ch)
    i += 1
edges = [0]
for node in order:
    items = list(node[1].items())
    for k, (c, ch) in enumerate(items):
        edges.append(idx[c] | (ch[0] << 5) | ((k == len(items) - 1) << 6)
                     | ((start[id(ch)] if ch[1] else 0) << 7))
raw = struct.pack("<%dI" % len(edges), *edges)
with open(sys.argv[2], "w") as f:
    f.write("// Ordgraf byggd av SALDO:s morfologi, Språkbanken, CC BY 4.0. Se tools/build_dict.py\n")
    f.write('globalThis.ORDGRAF="' + base64.b64encode(raw).decode() + '";\n')
print(len(edges), "kanter,", len(raw), "byte")

fr = collections.Counter("".join(w for w in words if len(w) <= 7))
tot = sum(fr.values())
print({c: (max(1, round(fr[c] / tot * 104)), min(10, max(1, round(1 + 2.1 * math.log(.085 / (fr[c] / tot)))))) for c in ALPHA})
