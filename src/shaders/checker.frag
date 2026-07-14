precision mediump float;
varying vec2 v_uv;
uniform float u_gridWidth;
uniform float u_gridHeight;
uniform sampler2D u_grid;
uniform sampler2D u_spriteSheet;
uniform sampler2D u_colors;
uniform float u_spriteCount;
uniform vec3 u_bgColor;

vec4 drawSprite(float spriteIdx, vec2 uv) {
  if (spriteIdx < 0.5) return vec4(0.0);

  float col = floor(uv.x * 16.0);
  float row = floor(uv.y * 24.0);
  col = clamp(col, 0.0, 15.0);
  row = clamp(row, 0.0, 23.0);

  float idx = spriteIdx - 1.0;
  float glyphRow = 23.0 - row;
  float atlasWidth = u_spriteCount * 16.0;
  vec2 spriteUV = vec2((idx * 16.0 + col + 0.5) / atlasWidth, (glyphRow + 0.5) / 24.0);

  return texture2D(u_spriteSheet, spriteUV);
}

void main() {
  vec2 gridSize = vec2(u_gridWidth, u_gridHeight);
  vec2 cell = fract(v_uv * gridSize);
  vec2 cellId = floor(v_uv * gridSize);

  // MP | Add thickness here to see the grid squares
  float thickness = 0.02;
  // Draw borders on left and bottom edges of each cell
  float edge = step(cell.x, thickness) + step(cell.y, thickness);
  // Draw borders on the far right and top edges of the grid
  edge += step(1.0 - thickness / u_gridWidth, v_uv.x)
        + step(1.0 - thickness / u_gridHeight, v_uv.y);
  float outline = clamp(edge, 0.0, 1.0);

  // Look up sprite index and colors for this cell from the grid textures
  vec2 gridUV = (cellId + 0.5) / gridSize;
  vec4 cellData = texture2D(u_grid, gridUV);
  float spriteIdx = floor(cellData.r * 255.0 + 0.5);
  vec3 primaryColor = cellData.gba;
  vec4 colorData = texture2D(u_colors, gridUV);
  vec3 secondaryColor = colorData.rgb;

  vec3 color = mix(u_bgColor, vec3(0.7), outline);

  vec4 sprite = drawSprite(spriteIdx, cell);
  if (sprite.a > 0.0) {
    float lum = dot(sprite.rgb, vec3(0.299, 0.587, 0.114));
    vec3 tinted = mix(primaryColor, secondaryColor, lum);
    color = mix(color, tinted, sprite.a);
  }

  gl_FragColor = vec4(color, 1.0);
}
