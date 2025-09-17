export function chunkText(text: string) {
  const sentences = text.split(/(?<=[.!?])\s+/);
  const chunks: string[] = [];
  let buf: string[] = [];
  for (const s of sentences) {
    if ((buf.join(' ').length + s.length) > 3000) { chunks.push(buf.join(' ')); buf = []; }
    buf.push(s);
  }
  if (buf.length) chunks.push(buf.join(' '));
  return chunks;
}
