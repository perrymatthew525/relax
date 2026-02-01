<template>
  <div>
    <ContainerBox>
      <img
        v-if="imageUrl"
        ref="imgElement"
        :src="imageUrl"
        alt="Preview"
        @load="handleImageLoad"
      />
      <p v-else>// Image will appear here</p>
    </ContainerBox>
    <ContainerBox ref="downscaledContainer">
      <canvas v-if="imageUrl" ref="downscaledCanvas"></canvas>
      <p v-else>// Downscaled image will appear here</p>
    </ContainerBox>
    <!-- <ContainerBox>
      <canvas v-if="imageUrl" ref="floydSteinbergCanvas"></canvas>
      <p v-else>// Processed Floyd Steinberg image will appear here</p>
    </ContainerBox>
    <ContainerBox>
      <canvas v-if="imageUrl" ref="bayerCanvas"></canvas>
      <p v-else>// Processed Bayer image will appear here</p>
    </ContainerBox> -->
    <ComponentButton @click="openFilePicker">Upload image</ComponentButton>
    <input
      ref="fileInput"
      type="file"
      class="hidden"
      @change="handleFileChange"
    />
  </div>
</template>

<script setup lang="ts">
import { ref } from "vue";
import ContainerBox from "../components/ContainerBox.vue";
import ComponentButton from "../components/ComponentButton.vue";

const fileInput = ref<HTMLInputElement | null>(null);
const imgElement = ref<HTMLImageElement | null>(null);
const imageUrl = ref<string | null>(null);
const imageData = ref<ImageData | null>(null);

const downscaledContainer = ref<InstanceType<typeof ContainerBox> | null>(null);
const floydSteinbergCanvas = ref<HTMLCanvasElement | null>(null);
const bayerCanvas = ref<HTMLCanvasElement | null>(null);
const downscaledCanvas = ref<HTMLCanvasElement | null>(null);

const MAX_PIXEL_VAL = 255;
const MIN_PIXEL_VAL = 0;
const SQUARE_SIZE = 8;

function openFilePicker() {
  fileInput.value?.click();
}

function handleFileChange(event: Event) {
  const target = event.target as HTMLInputElement;
  const files = target.files;

  if (files && files.length > 0) {
    const file = files[0];
    if (!file) return;
    imageUrl.value = URL.createObjectURL(file);
  }

  target.value = "";
}

function getPixels(img: HTMLImageElement): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = img.naturalWidth;
  canvas.height = img.naturalHeight;

  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, 0, 0);

  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function buildPixelArray(data: ImageData): number[][] {
  const pixelArray: number[][] = [];
  const { width, height } = data;

  for (let y = 0; y < height; y++) {
    const row = [];
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const r = data.data[i];
      const g = data.data[i + 1];
      const b = data.data[i + 2];
      const a = data.data[i + 3];

      if (
        r === undefined ||
        g === undefined ||
        b === undefined ||
        a === undefined
      )
        continue;

      const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
      row.push(gray);
    }
    pixelArray.push(row);
  }

  return pixelArray;
}

function buildDownscaledPixelArray(
  pixelData: number[][],
  newWidth: number,
  newHeight: number,
): number[][] {
  const pixelArray: number[][] = [];

  const oldHeight = pixelData.length;
  const oldWidth = pixelData[0]?.length ?? 0;

  const xRatio = oldWidth / newWidth;
  const yRatio = oldHeight / newHeight;

  for (let row = 0; row < newHeight; row++) {
    const newRow = [];

    for (let col = 0; col < newWidth; col++) {
      // Find the new pixel's corresponding location in the old data
      const oldx = col * xRatio;
      const oldy = row * yRatio;
      const x1 = Math.floor(oldx);
      const x2 = Math.min(Math.ceil(oldx), oldWidth - 1);
      const y1 = Math.floor(oldy);
      const y2 = Math.min(Math.ceil(oldy), oldHeight - 1);

      // Bilinear intrepolation to find the value of (newx, newy)
      const y1row = pixelData[y1];
      const y2row = pixelData[y2];
      if (!y1row || !y2row) return [];
      const val11 = y1row[x1];
      const val21 = y1row[x2];
      const val12 = y2row[x1];
      const val22 = y2row[x2];
      if (!val11 || !val21 || !val12 || !val22) return [];

      // When the pixels are the same, we are interpolating on an exact pixel
      const xDenom = x2 - x1;
      const yDenom = y2 - y1;

      // Calculate interpolation weights (0 to 1)
      const wx = xDenom === 0 ? 0 : (oldx - x1) / xDenom;
      const wy = yDenom === 0 ? 0 : (oldy - y1) / yDenom;

      // Bilinear interpolation using the weights
      const newValue =
        (1 - wx) * (1 - wy) * val11 +
        wx * (1 - wy) * val21 +
        (1 - wx) * wy * val12 +
        wx * wy * val22;

      newRow.push(newValue);
    }
    pixelArray.push(newRow);
  }

  return pixelArray;
}

function drawArray(pixels: number[][], canvas: HTMLCanvasElement) {
  const width = pixels[0]?.length;
  const height = pixels.length;
  if (!width || !height) return;

  const parent = canvas.parentElement;
  if (!parent) return;
  const style = getComputedStyle(parent);
  const horizontalPadding =
    parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);

  const availableWidth = parent.clientWidth - horizontalPadding;
  const squareSize = Math.floor(availableWidth / width);
  canvas.width = width * squareSize;
  canvas.height = height * squareSize;

  const ctx = canvas.getContext("2d")!;

  for (let row = 0; row < height; row++) {
    const pixelRow = pixels[row];
    if (!pixelRow) continue;
    for (let col = 0; col < width; col++) {
      const pixel = pixelRow[col];
      if (pixel == null) continue;
      ctx.fillStyle = `rgb(${pixel}, ${pixel}, ${pixel})`;
      ctx.fillRect(col * squareSize, row * squareSize, squareSize, squareSize);
    }
  }
}

function drawFloydSteinbergArray(
  pixels: number[][],
  canvas: HTMLCanvasElement,
) {
  const width = pixels[0]?.length;
  const height = pixels.length;
  if (!width || !height) return;
  canvas.width = width * SQUARE_SIZE;
  canvas.height = height * SQUARE_SIZE;

  const ctx = canvas.getContext("2d")!;

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const pixelRow = pixels[row];
      if (!pixelRow) continue;
      const pixel = pixelRow[col];
      if (!pixel) continue;

      // Determine if the pixel is closer to black or white (by error size)
      const blackError = pixel;
      const whiteError = MAX_PIXEL_VAL - pixel;

      const isBlack = blackError < whiteError;
      const error = isBlack ? blackError : whiteError;
      const fill = isBlack ? MIN_PIXEL_VAL : MAX_PIXEL_VAL;
      const sign = isBlack ? 1 : -1;

      // Propogate error, denominator is 16
      // |   | X | 7 |
      // | 3 | 5 | 1 |
      const val1 = pixelRow[col + 1];
      if (val1) {
        pixelRow[col + 1] = val1 + Math.floor(error * (7 / 16)) * sign;
      }

      const nextPixelRow = pixels[row + 1];
      if (!nextPixelRow) continue;

      const val2 = nextPixelRow[col - 1];
      if (val2) {
        nextPixelRow[col - 1] = val2 + Math.floor(error * (3 / 16)) * sign;
      }
      const val3 = nextPixelRow[col];
      if (val3) {
        nextPixelRow[col] = val3 + Math.floor(error * (5 / 16)) * sign;
      }
      const val4 = nextPixelRow[col + 1];
      if (val4) {
        nextPixelRow[col + 1] = val4 + Math.floor(error * (1 / 16)) * sign;
      }

      ctx.fillStyle = `rgb(${fill}, ${fill}, ${fill})`;
      ctx.fillRect(
        col * SQUARE_SIZE,
        row * SQUARE_SIZE,
        SQUARE_SIZE,
        SQUARE_SIZE,
      );
    }
  }
}

function drawBayerArray(
  pixels: number[][],
  weightArray: number[][],
  canvas: HTMLCanvasElement,
) {
  const width = pixels[0]?.length;
  const height = pixels.length;
  if (!width || !height) return;
  canvas.width = width * SQUARE_SIZE;
  canvas.height = height * SQUARE_SIZE;

  const ctx = canvas.getContext("2d")!;

  // Handle weights
  const weightsWidth = weightArray[0]?.length;
  const weightsHeight = weightArray.length;
  if (!weightsWidth || !weightsHeight) return;
  const weightDenominator = weightsWidth * weightsHeight;

  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const pixelRow = pixels[row];
      if (pixelRow === undefined) continue;
      const pixel = pixelRow[col];
      if (pixel === undefined) continue;

      const weightRow = row % weightsHeight;
      const weightCol = col % weightsWidth;

      const wRow = weightArray[weightRow];
      if (wRow === undefined) continue;
      const weightNumerator = wRow[weightCol];
      if (weightNumerator === undefined) continue;
      const threshold = Math.floor(
        (weightNumerator / weightDenominator) * MAX_PIXEL_VAL,
      );

      const fill = pixel > threshold ? MAX_PIXEL_VAL : MIN_PIXEL_VAL;

      ctx.fillStyle = `rgb(${fill}, ${fill}, ${fill})`;
      ctx.fillRect(
        col * SQUARE_SIZE,
        row * SQUARE_SIZE,
        SQUARE_SIZE,
        SQUARE_SIZE,
      );
    }
  }
}

function handleImageLoad() {
  if (!imgElement.value) return;
  imageData.value = getPixels(imgElement.value);

  // Downscaling
  const SCALEDOWN_FACTOR = 4;
  let pixelArray = buildPixelArray(imageData.value);
  const newWidth = Math.floor(imageData.value.width / SCALEDOWN_FACTOR);
  const newHeight = Math.floor(imageData.value.height / SCALEDOWN_FACTOR);
  const downscaledPixelArray = buildDownscaledPixelArray(
    pixelArray,
    newWidth,
    newHeight,
  );
  const dsCanvas = downscaledCanvas.value;
  const dsContainer = downscaledContainer.value?.$el;
  if (dsCanvas && dsContainer) drawArray(downscaledPixelArray, dsCanvas);

  // Floyd Steinberg
  pixelArray = buildPixelArray(imageData.value);
  const fsCanvas = floydSteinbergCanvas.value;
  if (fsCanvas) drawFloydSteinbergArray(pixelArray, fsCanvas);

  // Bayer Ordered
  const matrix2 = [
    [0, 2],
    [3, 1],
  ];
  const matrix4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];
  pixelArray = buildPixelArray(imageData.value);
  const bCanvas = bayerCanvas.value;
  if (bCanvas) drawBayerArray(pixelArray, matrix4, bCanvas);
}
</script>
