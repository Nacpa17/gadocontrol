#!/usr/bin/env python3
"""Remendo pequeno entre dois arquivos grandes (o .exe oficial do Electron e o do GadoControl, que só muda ícone, nome e travas).
criar:   remendo.py criar <oficial> <nosso> <remendo.bin>
aplicar: remendo.py aplicar <oficial> <remendo.bin> <saida>   (confere o SHA-256 dos dois lados)"""
import sys, json, zlib, hashlib
B = 512
def criar(a, b):
    idx = {}
    for i in range(0, len(a) - B + 1, B): idx.setdefault(a[i:i+B], i)
    ops, novo, i, n = [], bytearray(), 0, len(b)
    def junta(op):
        if ops and op[0] == 'c' and ops[-1][0] == 'c' and ops[-1][1] + ops[-1][2] == op[1]: ops[-1][2] += op[2]
        elif ops and op[0] == 'n' and ops[-1][0] == 'n': ops[-1][1] += op[1]
        else: ops.append(op)
    while i < n:
        if ops and ops[-1][0] == 'c':                       # tenta continuar a cópia que já vinha
            p = ops[-1][1] + ops[-1][2]
            if a[p:p+B] == b[i:i+B] and len(b[i:i+B]): junta(['c', p, len(b[i:i+B])]); i += B; continue
        j = i if a[i:i+B] == b[i:i+B] else idx.get(b[i:i+B])
        if j is not None and len(b[i:i+B]) == B: junta(['c', j, B])
        else: novo += b[i:i+B]; junta(['n', len(b[i:i+B])])
        i += B
    cab = json.dumps({'de': hashlib.sha256(a).hexdigest(), 'para': hashlib.sha256(b).hexdigest(), 'ops': ops}, separators=(',', ':')).encode()
    return len(cab).to_bytes(4, 'big') + cab + zlib.compress(bytes(novo), 9)
def aplicar(a, r):
    t = int.from_bytes(r[:4], 'big'); c = json.loads(r[4:4+t]); novo = zlib.decompress(r[4+t:])
    if hashlib.sha256(a).hexdigest() != c['de']: raise SystemExit('o arquivo oficial não é o esperado')
    s, k = bytearray(), 0
    for o in c['ops']:
        if o[0] == 'c': s += a[o[1]:o[1]+o[2]]
        else: s += novo[k:k+o[1]]; k += o[1]
    if hashlib.sha256(s).hexdigest() != c['para']: raise SystemExit('o resultado não bateu')
    return bytes(s)
if __name__ == '__main__':
    ler = lambda p: open(p, 'rb').read()
    if sys.argv[1] == 'criar':
        r = criar(ler(sys.argv[2]), ler(sys.argv[3])); open(sys.argv[4], 'wb').write(r); print('remendo com', len(r) // 1024, 'KB')
    else: open(sys.argv[4], 'wb').write(aplicar(ler(sys.argv[2]), ler(sys.argv[3]))); print('aplicado e conferido')
