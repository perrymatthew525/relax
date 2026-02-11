precision mediump float;
varying vec2 v_uv;
uniform float u_gridSize;
uniform sampler2D u_grid;
uniform sampler2D u_font;
uniform float u_glyphCount;

float getBit(float value, float bit) {
  return floor(mod(value / pow(2.0, bit), 2.0));
}

float drawGlyph(float letter, vec2 uv) {
  if (letter < 0.5) return 0.0;

  float col = floor(uv.x * 5.0);
  float row = floor(uv.y * 7.0);
  col = clamp(col, 0.0, 4.0);
  row = clamp(row, 0.0, 6.0);

  float letterIdx = letter - 1.0;
  float glyphRow = 6.0 - row;
  vec2 fontUV = vec2((letterIdx + 0.5) / u_glyphCount, (glyphRow + 0.5) / 7.0);
  float rowValue = floor(texture2D(u_font, fontUV).r * 255.0 + 0.5);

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

  // Look up letter and color for this cell from the grid texture
  vec2 gridUV = (cellId + 0.5) / u_gridSize;
  vec4 cellData = texture2D(u_grid, gridUV);
  float letter = floor(cellData.r * 255.0 + 0.5);
  vec3 glyphColor = cellData.gba;

  float glyph = drawGlyph(letter, cell);

  vec3 color = mix(vec3(0.0), vec3(0.3), outline);
  color = mix(color, glyphColor, glyph);
  gl_FragColor = vec4(color, 1.0);
}
