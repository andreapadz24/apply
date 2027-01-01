import { tr } from "./i18n";
const previewLimit = 1_500_000;
const utf8 = new TextDecoder();

async function unzipEntry(data: ArrayBuffer, target: string) {
  const view = new DataView(data);
  const bytes = new Uint8Array(data);
  let directory = -1;
  for (let cursor = bytes.length - 22; cursor >= Math.max(0, bytes.length - 65_557); cursor--) {
    if (view.getUint32(cursor, true) === 0x06054b50 && cursor + 22 + view.getUint16(cursor + 20, true) === bytes.length) {
      directory = view.getUint32(cursor + 16, true);
      break;
    }
  }
  while (directory >= 0 && directory + 46 < bytes.length && view.getUint32(directory, true) === 0x02014b50) {
    const compressed = view.getUint32(directory + 20, true);
    const expanded = view.getUint32(directory + 24, true);
    const nameSize = view.getUint16(directory + 28, true);
    const offset = view.getUint32(directory + 42, true);
    const name = utf8.decode(bytes.subarray(directory + 46, directory + 46 + nameSize));
    if (name === target) {
      if (expanded > previewLimit || offset + 30 >= bytes.length || view.getUint32(offset, true) !== 0x04034b50) break;
      const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
      if (start + compressed > bytes.length) break;
      const entry = data.slice(start, start + compressed);
      const method = view.getUint16(directory + 10, true);
      if (method === 0 && entry.byteLength <= previewLimit) return utf8.decode(entry);
      if (method !== 8) break;
      const stream = new Blob([entry]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
      const reader = stream.getReader();
      let size = 0;
      let text = "";
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        size += value.byteLength;
        if (size > previewLimit) { await reader.cancel(); break; }
        text += decoder.decode(value, { stream: true });
      }
      break;
    }
    directory += 46 + nameSize + view.getUint16(directory + 30, true) + view.getUint16(directory + 32, true);
  }
  throw new Error(tr("Impossibile leggere l’anteprima di questo file."));
}

export async function officePreview(data: ArrayBuffer, mime: string) {
  const word = mime.includes("wordprocessingml");
  const source = await unzipEntry(data, word ? "word/document.xml" : "content.xml");
  if (/<!DOCTYPE/i.test(source)) throw new Error(tr("Impossibile leggere l’anteprima di questo file."));
  const xml = new DOMParser().parseFromString(source, "application/xml");
  if (xml.querySelector("parsererror")) throw new Error(tr("Impossibile leggere l’anteprima di questo file."));
  if (!word) {
    return Array.from(xml.getElementsByTagName("*")).filter((node) => node.localName === "p" || node.localName === "h")
      .map((node) => node.textContent ?? "").join("\n\n").slice(0, previewLimit);
  }
  return Array.from(xml.getElementsByTagNameNS("*", "p")).map((paragraph) => (
    Array.from(paragraph.getElementsByTagName("*")).map((node) => {
      if (node.localName === "t") return node.textContent;
      if (node.localName === "br") return "\n";
      if (node.localName === "tab") return "\t";
      return "";
    }).join("")
  )).join("\n\n").slice(0, previewLimit);
}
