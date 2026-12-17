"""Joins Intel and Apple Silicon Mach-O files into one universal file (like Apple's lipo)."""
import struct, sys
out, parts = sys.argv[1], sys.argv[2:]
slices = []
for p in parts:
    d = open(p, 'rb').read()
    cpu, sub = struct.unpack('<ii', d[4:12])
    slices.append((cpu, sub & 0x00ffffff, d))
align = 14
off = 1 << align
hdr = struct.pack('>II', 0xcafebabe, len(slices))
body = b''
for cpu, sub, d in slices:
    hdr += struct.pack('>iiIII', cpu, sub, off + len(body), len(d), align)
    body += d + b'\0' * ((-len(d)) % (1 << align))
open(out, 'wb').write(hdr + b'\0' * (off - len(hdr)) + body)
