#version 300 es
// Fullscreen pass. Reuses the same unit-quad buffer (a_corner in [0,1]) as the
// sprite pass, expanded to clip space.
in vec2 a_corner;
out vec2 v_ndc;

void main() {
  vec2 ndc = a_corner * 2.0 - 1.0;
  gl_Position = vec4(ndc, 0.0, 1.0);
  v_ndc = ndc;
}
