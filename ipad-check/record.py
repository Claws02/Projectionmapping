"""clawcast.py's rehearsal, but the pretend Chromecast keeps what it is sent, unlocks it and writes picture.h264 (or .ivf-less raw frames) and sound counts."""
import json, os, struct, sys, asyncio
import clawcast as C
from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
OUT = os.environ.get('OUT', '.'); n = [0]

class Keep(C.Pretend):
    async def client(self, reader, writer):
        real = C.read_message
        def look(b):
            m = real(b); j = json.loads(m['text'])
            if j.get('type') == 'OFFER':
                n[0] += 1; self.offers = {x['ssrc']: x for x in j['offer']['supportedStreams']}; self.parts = {}
            return m
        C.read_message = look
        await super().client(reader, writer)

    def datagram_received(self, b, who):
        if b[1] != 200:
            ssrc = struct.unpack_from('>I', b, 8)[0]; x = self.s.get(ssrc)
            if x:
                fid = x['cp'] + 1 + ((b[13] - x['cp'] - 1) & 255); pid, last = struct.unpack_from('>HH', b, 14); at = 18 + (1 if b[12] & 64 else 0)
                if fid - x['cp'] <= 128:
                    p = self.parts.setdefault((ssrc, fid), {}); p[pid] = b[at:]
                    if len(p) == last + 1 and not p.get('done'):
                        o = self.offers[ssrc]; iv = bytearray(bytes.fromhex(o['aesIvMask'])); iv[8:12] = struct.pack('>I', struct.unpack_from('>I', iv, 8)[0] ^ fid)
                        d = Cipher(algorithms.AES(bytes.fromhex(o['aesKey'])), modes.CTR(bytes(iv))).decryptor().update(b''.join(p[i] for i in range(last + 1))); self.parts[(ssrc, fid)] = {'done': 1}
                        with open('%s/cast%d.%s' % (OUT, n[0], o['codecName']), 'ab') as f:
                            f.write(d if o['codecName'] == 'h264' else struct.pack('>I', len(d)) + d)
        super().datagram_received(b, who)

C.Pretend = Keep
try:
    asyncio.run(C.main(sys.argv[1:]))
except KeyboardInterrupt:
    pass
