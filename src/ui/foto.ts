/**
 * Foto do brinde: reduz a imagem escolhida para no máximo 640 px no lado maior (recorte
 * centralizado num quadrado não; mantém a proporção) e devolve um data URL WebP (ou JPEG se o
 * navegador não gerar WebP), pequeno o bastante para viver junto do evento no IndexedDB.
 */
import { LIMITE_FOTO } from "@/core/regras";

const LADO_MAX = 640;

function carregarImagem(arquivo: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(arquivo);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Não foi possível abrir essa imagem."));
    };
    img.src = url;
  });
}

export async function reduzirFoto(arquivo: File): Promise<string> {
  if (!arquivo.type.startsWith("image/")) throw new Error("Escolha um arquivo de imagem (JPG, PNG ou WebP).");
  const img = await carregarImagem(arquivo);
  const escala = Math.min(1, LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
  const w = Math.max(1, Math.round(img.naturalWidth * escala));
  const h = Math.max(1, Math.round(img.naturalHeight * escala));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Este navegador não consegue processar a imagem.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  for (const q of [0.85, 0.75, 0.6, 0.45]) {
    let url = canvas.toDataURL("image/webp", q);
    if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", q);
    if (url.length <= LIMITE_FOTO) return url;
  }
  throw new Error("A imagem ficou grande demais mesmo reduzida. Tente outra foto.");
}
