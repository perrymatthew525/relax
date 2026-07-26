#version 300 es
precision mediump float;
// Samples the horizontal sprite atlas by (0-based) index and tints by
// luminance between the entity's primary and secondary colors. Sampling matches
// the previous tilemap shader exactly (per-texel, half-texel centered) for
// crisp pixels; each sprite is 16x24 in the atlas.
in vec2 v_uv;
flat in float v_sprite;
in vec3 v_primary;
in vec3 v_secondary;

uniform sampler2D u_spriteSheet;
uniform float u_spriteCount;

out vec4 fragColor;

void main() {
  float col = clamp(floor(v_uv.x * 16.0), 0.0, 15.0);
  float row = clamp(floor(v_uv.y * 24.0), 0.0, 23.0);
  float glyphRow = 23.0 - row; // atlas is top-down, v_uv is bottom-up
  float atlasWidth = u_spriteCount * 16.0;
  vec2 spriteUV = vec2(
    (v_sprite * 16.0 + col + 0.5) / atlasWidth,
    (glyphRow + 0.5) / 24.0
  );

  vec4 texel = texture(u_spriteSheet, spriteUV);
  if (texel.a < 0.01) discard;
  float lum = dot(texel.rgb, vec3(0.299, 0.587, 0.114));
  vec3 tint = mix(v_primary / 255.0, v_secondary / 255.0, lum);
  fragColor = vec4(tint, texel.a);
}
