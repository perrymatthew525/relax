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
    <ContainerBox>
      <canvas v-if="imageUrl" ref="floydSteinbergCanvas"></canvas>
      <p v-else>// Processed Floyd Steinberg image will appear here</p>
    </ContainerBox>
    <ContainerBox>
      <canvas v-if="imageUrl" ref="bayerCanvas"></canvas>
      <p v-else>// Processed Bayer image will appear here</p>
    </ContainerBox>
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

const floydSteinbergCanvas = ref<HTMLCanvasElement | null>(null);
const bayerCanvas = ref<HTMLCanvasElement | null>(null);

const MAX_PIXEL_VAL = 255;
const MIN_PIXEL_VAL = 0;
const SQUARE_SIZE = 2;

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

  // Floyd Steinberg
  let pixelArray = buildPixelArray(imageData.value);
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
