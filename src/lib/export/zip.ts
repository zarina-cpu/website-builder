import JSZip from "jszip";

import type { ExportFile } from "./types";

/**
 * Файлы проекта → ZIP. Всё лежит в папке <slug>/, чтобы архив распаковывался
 * в одну папку, а не россыпью файлов. Дата файлов фиксирована — одинаковый сайт
 * даёт одинаковый архив.
 */
export async function zipProject(slug: string, files: ExportFile[]): Promise<Uint8Array> {
  const zip = new JSZip();
  const date = new Date(Date.UTC(2026, 0, 1));
  for (const file of files) {
    zip.file(`${slug}/${file.path}`, file.content, { date, createFolders: false });
  }
  return zip.generateAsync({
    type: "uint8array",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
    platform: "UNIX",
  });
}
