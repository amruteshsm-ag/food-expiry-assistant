import { createWorker } from "tesseract.js";

const SETUP_TIMEOUT_MS = 90000; // the first use downloads the reader and the English data
const READ_TIMEOUT_MS = 60000;
const MAX_SIDE = 1800; // big phone photos are shrunk to this many pixels on the long side

let workerPromise = null;
let progressListener = null;

/** Gives up with a clear message if something takes too long. */
function withTimeout(promise, ms, message) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(message)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

/** The reader is created once and reused, so only the first photo is slow. */
function getWorker() {
  if (!workerPromise) {
    workerPromise = withTimeout(
      createWorker("eng", 1, {
        logger: (message) => {
          if (progressListener) progressListener(message);
        },
      }),
      SETUP_TIMEOUT_MS,
      "The text reader took too long to load. Check your internet connection and try again."
    )
      .then(async (worker) => {
        // Mode 11 looks for scattered text, which suits a date printed on a pack
        await worker.setParameters({ tessedit_pageseg_mode: "11" });
        return worker;
      })
      .catch((error) => {
        workerPromise = null; // allow another try
        throw error;
      });
  }
  return workerPromise;
}

/** Shrinks the photo, turns it grey and stretches the contrast. Returns a canvas. */
async function prepareImage(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);

  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  if (bitmap.close) bitmap.close();

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  const grey = new Uint8ClampedArray(data.length / 4);
  const histogram = new Uint32Array(256);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const value = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
    grey[p] = value;
    histogram[value] += 1;
  }

  // Find the darkest and lightest 2% of the picture, then stretch between them
  const total = grey.length;
  let low = 0;
  let high = 255;
  let sum = 0;
  for (let level = 0; level < 256; level += 1) {
    sum += histogram[level];
    if (sum >= total * 0.02) {
      low = level;
      break;
    }
  }
  sum = 0;
  for (let level = 255; level >= 0; level -= 1) {
    sum += histogram[level];
    if (sum >= total * 0.02) {
      high = level;
      break;
    }
  }
  const range = Math.max(1, high - low);

  for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
    const stretched = Math.max(0, Math.min(255, ((grey[p] - low) * 255) / range));
    data[i] = stretched;
    data[i + 1] = stretched;
    data[i + 2] = stretched;
  }
  context.putImageData(image, 0, 0);
  return canvas;
}

/**
 * Reads the text in a photo. The photo stays in the browser.
 * onProgress gets messages like { status: "recognizing text", progress: 0.4 }.
 */
export async function readTextFromImage(file, onProgress) {
  progressListener = onProgress || null;
  try {
    let canvas;
    try {
      canvas = await prepareImage(file);
    } catch {
      throw new Error("This image could not be opened. Use a JPG or PNG photo.");
    }

    const worker = await getWorker();
    const result = await withTimeout(
      worker.recognize(canvas),
      READ_TIMEOUT_MS,
      "Reading the photo took too long. Try a closer photo of just the date."
    );
    return (result.data && result.data.text) || "";
  } finally {
    progressListener = null;
  }
}