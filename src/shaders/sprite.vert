#version 300 es
// Instanced sprite quad. One unit quad (a_corner in [0,1]) is drawn once per
// visible entity; the per-instance attributes carry its tile position, sprite,
// and colors. Position lerps oldPos->pos by u_alpha for smooth movement.
in vec2 a_corner;
in vec2 a_oldPos;
in vec2 a_pos;
in float a_sprite;
in vec3 a_primary;
in vec3 a_secondary;

uniform vec2 u_viewCenterPx; // camera center, in world sprite-pixels
uniform float u_pxPerWorld;  // device pixels per sprite-pixel (zoom * dpr)
uniform vec2 u_canvasSize;   // backing-store size, device pixels
uniform vec2 u_tileSize;     // sprite-pixels per tile (TILE_W, TILE_H)
uniform float u_alpha;       // 0..1 interpolation between oldPos and pos

out vec2 v_uv;
flat out float v_sprite;
out vec3 v_primary;
out vec3 v_secondary;

void main() {
  vec2 tp = mix(a_oldPos, a_pos, u_alpha);
  vec2 cornerWorldPx = (tp + a_corner) * u_tileSize;
  vec2 dpx = (cornerWorldPx - u_viewCenterPx) * u_pxPerWorld;
  // World +y is up; device +y is down, so flip on the y axis.
  vec2 screen = vec2(u_canvasSize.x * 0.5 + dpx.x, u_canvasSize.y * 0.5 - dpx.y);
  vec2 clip = vec2(
    screen.x / u_canvasSize.x * 2.0 - 1.0,
    1.0 - screen.y / u_canvasSize.y * 2.0
  );
  gl_Position = vec4(clip, 0.0, 1.0);
  v_uv = a_corner;
  v_sprite = a_sprite;
  v_primary = a_primary;
  v_secondary = a_secondary;
}
