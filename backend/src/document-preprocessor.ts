import { createCanvas, DOMMatrix, Path2D, type Canvas } from '@napi-rs/canvas';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { PDFPageProxy } from 'pdfjs-dist/legacy/build/pdf.mjs';

const nativeTextThreshold = 80;
const renderScale = 300 / 72;
const maximumDeskewAngle = 5;
const deskewStep = 0.5;
const maximumBdaImageBytes = 5 * 1024 * 1024;
const minimumRightAngleConfidence = 1.5;

export type PreparedPdfInput = {
  contentType: 'application/pdf' | 'image/png' | 'image/jpeg';
  body?: Buffer;
};

let pdfJsModule: Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> | undefined;

function loadPdfJs() {
  globalThis.DOMMatrix ??= DOMMatrix as never;
  globalThis.Path2D ??= Path2D as never;
  pdfJsModule ??= import('pdfjs-dist/legacy/build/pdf.mjs').then((pdfJs) => {
    const workerPath = process.env.LAMBDA_TASK_ROOT
      ? join(process.env.LAMBDA_TASK_ROOT, 'pdf.worker.mjs')
      : join(process.cwd(), 'node_modules', 'pdfjs-dist', 'legacy', 'build', 'pdf.worker.mjs');
    pdfJs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
    return pdfJs;
  });
  return pdfJsModule;
}

async function fitBdaImage(canvas: Canvas, png: Buffer): Promise<PreparedPdfInput> {
  if (png.length <= maximumBdaImageBytes) return { contentType: 'image/png', body: png };
  for (const scale of [1, 0.8, 0.65, 0.5]) {
    const target = scale === 1
      ? canvas
      : (() => {
        const resized = createCanvas(Math.max(1, Math.round(canvas.width * scale)), Math.max(1, Math.round(canvas.height * scale)));
        resized.getContext('2d').drawImage(canvas, 0, 0, resized.width, resized.height);
        return resized;
      })();
    for (const quality of [82, 72, 62]) {
      const body = target.toBuffer('image/jpeg', quality) as Buffer;
      if (body.length <= maximumBdaImageBytes) return { contentType: 'image/jpeg', body };
    }
  }
  throw new Error('Página normalizada excede o limite de tamanho aceito pelo BDA.');
}

function alphanumericCount(value: string) {
  return value.replace(/[^\p{L}\p{N}]/gu, '').length;
}

export function hasSufficientNativeText(pageTexts: string[]) {
  return pageTexts.length > 0 && pageTexts.every((text) => alphanumericCount(text) >= nativeTextThreshold);
}

function luminance(red: number, green: number, blue: number) {
  return (red * 0.2126) + (green * 0.7152) + (blue * 0.0722);
}

function isDarkNeutralPixel(red: number, green: number, blue: number, threshold: number) {
  return luminance(red, green, blue) < threshold
    && Math.max(red, green, blue) - Math.min(red, green, blue) <= 45;
}

function contentBounds(canvas: Canvas) {
  const context = canvas.getContext('2d');
  const { data, width, height } = context.getImageData(0, 0, canvas.width, canvas.height);
  const rowThreshold = Math.max(8, Math.floor(width * 0.01));
  const columnThreshold = Math.max(8, Math.floor(height * 0.01));
  const rowCounts = new Uint32Array(height);
  const columnCounts = new Uint32Array(width);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = ((y * width) + x) * 4;
      if (luminance(data[index], data[index + 1], data[index + 2]) < 235) {
        rowCounts[y] += 1;
        columnCounts[x] += 1;
      }
    }
  }

  const top = rowCounts.findIndex((count) => count >= rowThreshold);
  const left = columnCounts.findIndex((count) => count >= columnThreshold);
  const bottom = height - 1 - [...rowCounts].reverse().findIndex((count) => count >= rowThreshold);
  const right = width - 1 - [...columnCounts].reverse().findIndex((count) => count >= columnThreshold);

  if (top < 0 || left < 0 || bottom <= top || right <= left) return { left: 0, top: 0, width, height };

  const padding = 24;
  const croppedWidth = right - left + 1;
  const croppedHeight = bottom - top + 1;
  if (croppedWidth < width * 0.2 || croppedHeight < height * 0.1) return { left: 0, top: 0, width, height };

  const cropLeft = Math.max(0, left - padding);
  const cropTop = Math.max(0, top - padding);
  const cropRight = Math.min(width, right + padding + 1);
  const cropBottom = Math.min(height, bottom + padding + 1);
  return { left: cropLeft, top: cropTop, width: cropRight - cropLeft, height: cropBottom - cropTop };
}

function cropCanvas(source: Canvas) {
  const bounds = contentBounds(source);
  const target = createCanvas(bounds.width, bounds.height);
  target.getContext('2d').drawImage(source, bounds.left, bounds.top, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
  return target;
}

export type PixelImage = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
};

function textLineScore(image: PixelImage, sideways: boolean) {
  const { data, width, height } = image;
  const marginX = Math.floor(width * 0.1);
  const marginY = Math.floor(height * 0.1);
  const bins = new Uint32Array(sideways ? width : height);
  let samples = 0;

  for (let y = marginY; y < height - marginY; y += 4) {
    for (let x = marginX; x < width - marginX; x += 4) {
      const index = ((y * width) + x) * 4;
      if (!isDarkNeutralPixel(data[index], data[index + 1], data[index + 2], 140)) continue;
      bins[sideways ? x : y] += 1;
      samples += 1;
    }
  }

  if (samples < 20) return 0;
  const mean = samples / bins.length;
  return bins.reduce((score, count) => score + ((count - mean) ** 2), 0) / bins.length;
}

export function rightAngleCorrectionConfidence(image: PixelImage) {
  const horizontalTextScore = textLineScore(image, false);
  const verticalTextScore = textLineScore(image, true);
  return horizontalTextScore > 0 ? verticalTextScore / horizontalTextScore : 0;
}

export function requiresRightAngleCorrection(image: PixelImage) {
  return rightAngleCorrectionConfidence(image) > minimumRightAngleConfidence;
}

function deskewScore(image: PixelImage, angle: number) {
  const { data, width, height } = image;
  const radians = angle * (Math.PI / 180);
  const sine = Math.sin(radians);
  const cosine = Math.cos(radians);
  const projectedHeight = Math.ceil((Math.abs(sine) * width) + (Math.abs(cosine) * height));
  const rows = new Uint32Array(projectedHeight);
  let samples = 0;

  for (let y = 0; y < height; y += 4) {
    for (let x = 0; x < width; x += 4) {
      const index = ((y * width) + x) * 4;
      if (!isDarkNeutralPixel(data[index], data[index + 1], data[index + 2], 110)) continue;
      const projectedY = Math.round((sine * x) + (cosine * y) + (Math.abs(sine) * width));
      if (projectedY >= 0 && projectedY < rows.length) rows[projectedY] += 1;
      samples += 1;
    }
  }

  if (samples < 20) return 0;
  const mean = samples / rows.length;
  return rows.reduce((score, count) => score + ((count - mean) ** 2), 0) / rows.length;
}

function estimateDeskewAngle(canvas: Canvas) {
  const context = canvas.getContext('2d');
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const baseline = deskewScore(image, 0);
  let bestAngle = 0;
  let bestScore = baseline;

  for (let angle = -maximumDeskewAngle; angle <= maximumDeskewAngle; angle += deskewStep) {
    const score = deskewScore(image, angle);
    if (score > bestScore) {
      bestScore = score;
      bestAngle = angle;
    }
  }

  return bestScore >= baseline * 1.05 ? bestAngle : 0;
}

function rotateRightAngle(source: Canvas, angle: 0 | -90) {
  if (angle === 0) return source;
  const target = createCanvas(source.height, source.width);
  const context = target.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, target.width, target.height);
  context.translate(target.width / 2, target.height / 2);
  context.rotate(angle * (Math.PI / 180));
  context.drawImage(source, -source.width / 2, -source.height / 2);
  return target;
}

function normalizeOrientation(source: Canvas) {
  const image = source.getContext('2d').getImageData(0, 0, source.width, source.height);
  return rotateRightAngle(source, requiresRightAngleCorrection(image) ? -90 : 0);
}

function rotateAndEnhance(source: Canvas, angle: number) {
  const radians = angle * (Math.PI / 180);
  const targetWidth = Math.ceil((Math.abs(Math.cos(radians)) * source.width) + (Math.abs(Math.sin(radians)) * source.height));
  const targetHeight = Math.ceil((Math.abs(Math.sin(radians)) * source.width) + (Math.abs(Math.cos(radians)) * source.height));
  const target = createCanvas(targetWidth, targetHeight);
  const context = target.getContext('2d');
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, targetWidth, targetHeight);
  context.translate(targetWidth / 2, targetHeight / 2);
  context.rotate(radians);
  context.drawImage(source, -source.width / 2, -source.height / 2);

  const image = context.getImageData(0, 0, targetWidth, targetHeight);
  for (let index = 0; index < image.data.length; index += 4) {
    for (let channel = 0; channel < 3; channel += 1) {
      image.data[index + channel] = Math.max(0, Math.min(255, Math.round(((image.data[index + channel] - 128) * 1.08) + 128)));
    }
  }
  context.putImageData(image, 0, 0);
  return cropCanvas(target);
}

async function renderPage(page: PDFPageProxy) {
  const viewport = page.getViewport({ scale: renderScale });
  const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  await page.render({ canvas: canvas as never, viewport }).promise;
  return canvas;
}

function pageText(items: unknown[]) {
  return items.map((item) => {
    if (!item || typeof item !== 'object' || !('str' in item)) return '';
    return typeof item.str === 'string' ? item.str : '';
  }).join(' ');
}

export async function extractNativePdfText(pdfBytes: Uint8Array) {
  const { getDocument } = await loadPdfJs();
  const pdf = await getDocument({ data: Uint8Array.from(pdfBytes), useWorkerFetch: false }).promise;
  try {
    const pages: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        const items = (await page.getTextContent()).items as Array<{ str?: string; transform?: number[] }>;
        const lines = new Map<number, Array<{ x: number; text: string }>>();
        for (const item of items) {
          if (!item.str?.trim()) continue;
          const y = Math.round((item.transform?.[5] ?? 0) / 3) * 3;
          const line = lines.get(y) ?? [];
          line.push({ x: item.transform?.[4] ?? 0, text: item.str });
          lines.set(y, line);
        }
        pages.push([...lines.entries()].sort(([left], [right]) => right - left)
          .map(([, line]) => line.sort((left, right) => left.x - right.x).map((item) => item.text).join(' ')).join('\n'));
      } finally { page.cleanup(); }
    }
    return pages.join('\n');
  } finally { await pdf.cleanup(); }
}

export async function preparePdfInputs(pdfBytes: Uint8Array): Promise<PreparedPdfInput[]> {
  const { getDocument } = await loadPdfJs();
  const loadingTask = getDocument({ data: Uint8Array.from(pdfBytes), useWorkerFetch: false });
  const pdf = await loadingTask.promise;
  try {
    const pageTexts: string[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        pageTexts.push(pageText((await page.getTextContent()).items));
      } finally {
        page.cleanup();
      }
    }
    if (hasSufficientNativeText(pageTexts)) return [{ contentType: 'application/pdf' }];

    const prepared: PreparedPdfInput[] = [];
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      try {
        const cropped = cropCanvas(await renderPage(page));
        const oriented = normalizeOrientation(cropped);
        const normalized = rotateAndEnhance(oriented, estimateDeskewAngle(oriented));
        prepared.push(await fitBdaImage(normalized, normalized.toBuffer('image/png')));
      } finally {
        page.cleanup();
      }
    }
    return prepared;
  } finally {
    await loadingTask.destroy();
  }
}
