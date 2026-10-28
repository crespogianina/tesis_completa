import { fotoUrl } from "@/lib/api-propiedades";

/**
 * Achica una foto antes de subirla: lado mayor de hasta 1600 px, JPEG al 82 %. Una foto de celular
 * (4-8 MB) queda en unos 250-400 KB, que alcanza para verla en pantalla completa y mandarla.
 */
export async function achicarImagen(archivo: File, ladoMax = 1600, calidad = 0.82): Promise<string> {
  const bmp = await createImageBitmap(archivo, { imageOrientation: "from-image" });
  const escala = Math.min(1, ladoMax / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * escala);
  canvas.height = Math.round(bmp.height * escala);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("El navegador no pudo procesar la foto.");
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", calidad);
}

async function bajar(id: string): Promise<Blob> {
  const res = await fetch(fotoUrl(id));
  if (!res.ok) throw new Error("No se pudo descargar la foto.");
  return res.blob();
}

const nombreArchivo = (base: string, i: number, blob: Blob) => {
  const limpio = base
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase()
    .slice(0, 50);
  return `${limpio || "propiedad"}-${i + 1}.${blob.type === "image/png" ? "png" : "jpg"}`;
};

/** Baja las fotos a la carpeta de descargas, para adjuntarlas en un email o en WhatsApp. */
export async function descargarFotos(ids: string[], nombreBase: string) {
  for (const [i, id] of ids.entries()) {
    const blob = await bajar(id);
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = nombreArchivo(nombreBase, i, blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
}

/**
 * Copia una foto al portapapeles para pegarla con Ctrl+V en WhatsApp Web o en Gmail.
 * Chrome solo acepta PNG en el portapapeles: el JPEG se convierte.
 */
export async function copiarFoto(id: string) {
  if (typeof ClipboardItem === "undefined" || !navigator.clipboard?.write)
    throw new Error("Este navegador no permite copiar imágenes. Usá «Descargar».");
  const blob = await bajar(id);
  let png = blob;
  if (blob.type !== "image/png") {
    const bmp = await createImageBitmap(blob);
    const canvas = document.createElement("canvas");
    canvas.width = bmp.width;
    canvas.height = bmp.height;
    canvas.getContext("2d")?.drawImage(bmp, 0, 0);
    bmp.close();
    png = await new Promise<Blob>((ok, mal) =>
      canvas.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo copiar la foto."))), "image/png"),
    );
  }
  await navigator.clipboard.write([new ClipboardItem({ "image/png": png })]);
}

/** ¿El navegador puede abrir el menú "Compartir" con archivos? (celular y Chrome/Edge en Windows). */
export function puedeCompartirArchivos(): boolean {
  if (typeof navigator === "undefined" || !navigator.canShare) return false;
  try {
    return navigator.canShare({ files: [new File([""], "x.jpg", { type: "image/jpeg" })] });
  } catch {
    return false;
  }
}

/**
 * Abre el menú "Compartir" del sistema con las fotos y el texto: desde ahí se elige WhatsApp, Gmail,
 * etc., y las fotos llegan como imágenes (no como links). Devuelve false si el usuario canceló.
 */
export async function compartirFotos(ids: string[], texto: string, nombreBase: string) {
  const files = await Promise.all(
    ids.map(async (id, i) => {
      const blob = await bajar(id);
      return new File([blob], nombreArchivo(nombreBase, i, blob), { type: blob.type });
    }),
  );
  try {
    await navigator.share({ files, text: texto, title: nombreBase });
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") return false;
    throw err;
  }
}
