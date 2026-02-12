precision mediump float;
varying vec2 v_uv;
uniform float u_gridSize;
uniform sampler2D u_grid;
uniform sampler2D u_sprites;
uniform float u_spriteCount;

float drawGlyph(float letter, vec2 uv) {
  if (letter < 0.5) return 0.0;

  float col = floor(uv.x * 16.0);
  float row = floor(uv.y * 24.0);
  col = clamp(col, 0.0, 15.0);
  row = clamp(row, 0.0, 23.0);

  float letterIdx = letter - 1.0;
  float glyphRow = 23.0 - row;
  float spritesWidth = u_spriteCount * 16.0;
  vec2 spriteUV = vec2((letterIdx * 16.0 + col + 0.5) / spritesWidth, (glyphRow + 0.5) / 24.0);

  return step(0.5, texture2D(u_sprites, spriteUV).r);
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
