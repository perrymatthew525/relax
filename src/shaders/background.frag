#version 300 es
precision highp float;
// Fills the viewport with the background color and draws faint ~1px grid lines
// at world-tile boundaries, so the grid pans and zooms with the world.
in vec2 v_ndc;

uniform vec2 u_viewCenterPx; // camera center, world sprite-pixels
uniform float u_pxPerWorld;  // device pixels per sprite-pixel
uniform vec2 u_canvasSize;   // device pixels
uniform vec2 u_tileSize;     // sprite-pixels per tile
uniform vec3 u_bgColor;

out vec4 fragColor;

void main() {
  // ndc (y up) -> device-pixel offset from viewport center -> world position.
  vec2 dpx = v_ndc * u_canvasSize * 0.5;
  vec2 worldPx = u_viewCenterPx + dpx / u_pxPerWorld;
  vec2 tile = worldPx / u_tileSize;

  // Distance (in pixels) to the nearest tile boundary on each axis, via screen-
  // space derivatives. Using fwidth keeps the line a stable ~1px and
  // anti-aliased regardless of zoom or sub-pixel pan, so lines don't flicker.
  vec2 g = abs(fract(tile - 0.5) - 0.5) / fwidth(tile);
  float line = 1.0 - min(min(g.x, g.y), 1.0);

  vec3 col = mix(u_bgColor, vec3(0.30), line * 0.5);
  fragColor = vec4(col, 1.0);
}
