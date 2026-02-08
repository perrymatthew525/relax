precision mediump float;
varying vec2 v_uv;
uniform float u_gridSize;
uniform vec2 u_glyphCell;

float getBit(float value, float bit) {
  return floor(mod(value / pow(2.0, bit), 2.0));
}

float drawB(vec2 uv) {
  float col = floor(uv.x * 5.0);
  float row = floor(uv.y * 7.0);
  col = clamp(col, 0.0, 4.0);
  row = clamp(row, 0.0, 6.0);

  // "B" bitmap 5x7, rows bottom-to-top:
  // 11110  10001  10001  11110  10001  10001  11110
  float rowValue;
  if (row < 0.5) rowValue = 30.0;
  else if (row < 1.5) rowValue = 17.0;
  else if (row < 2.5) rowValue = 17.0;
  else if (row < 3.5) rowValue = 30.0;
  else if (row < 4.5) rowValue = 17.0;
  else if (row < 5.5) rowValue = 17.0;
  else rowValue = 30.0;

  return getBit(rowValue, 4.0 - col);
}

void main() {
  vec2 cell = fract(v_uv * u_gridSize);
  vec2 cellId = floor(v_uv * u_gridSize);

  float thickness = 0.04;
  // Draw borders on left and bottom edges of each cell
  float edge = step(cell.x, thickness) + step(cell.y, thickness);
  // Draw borders on the far right and top edges of the grid
  edge += step(1.0 - thickness / u_gridSize, v_uv.x)
        + step(1.0 - thickness / u_gridSize, v_uv.y);
  float outline = clamp(edge, 0.0, 1.0);

  float glyph = 0.0;
  if (abs(cellId.x - u_glyphCell.x) < 0.5 && abs(cellId.y - u_glyphCell.y) < 0.5) {
    glyph = drawB(cell);
  }

  vec3 color = mix(vec3(0.0), vec3(0.3), outline);
  color = mix(color, vec3(1.0), glyph);
  gl_FragColor = vec4(color, 1.0);
}
