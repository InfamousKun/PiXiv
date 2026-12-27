const TABLE = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});

function crc32(data) {
  let c = ~0;
  for (const byte of data) c = TABLE[(c ^ byte) & 255] ^ (c >>> 8);
  return ~c >>> 0;
}

// The parts of an uncompressed ZIP holding [{ name, data }].
// shortcut: no ZIP64, so under 4 GB and 65535 files, far above any Pixiv animation
export function zip(files) {
  const parts = [];
  const directory = [];
  let offset = 0;
  const DATE = 0x21; // 1 January 1980, the earliest date ZIP can hold
  for (const { name, data } of files) {
    const bytes = new TextEncoder().encode(name);
    const common = new DataView(new ArrayBuffer(26));
    [20, 0x800, 0, 0, DATE].forEach((v, i) => common.setUint16(i * 2, v, true));
    [crc32(data), data.length, data.length].forEach((v, i) => common.setUint32(10 + i * 4, v, true));
    common.setUint16(22, bytes.length, true);
    const local = [Uint8Array.of(0x50, 0x4b, 3, 4), common, bytes, data];
    const tail = new DataView(new ArrayBuffer(14));
    tail.setUint32(10, offset, true);
    directory.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), common, tail, bytes);
    parts.push(...local);
    offset += 4 + 26 + bytes.length + data.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, files.length, true);
  end.setUint16(10, files.length, true);
  end.setUint32(12, directory.reduce((n, p) => n + p.byteLength, 0), true);
  end.setUint32(16, offset, true);
  return [...parts, ...directory, end];
}
