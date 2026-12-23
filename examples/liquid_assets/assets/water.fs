#version 330

// The canal's colour: its baked light, with facets, glints and a line of foam that move.

in vec3 surface;
in vec2 texel;
in float shore;

uniform sampler2D texture0;  // the town's, which has the water's light too
uniform float seconds;

out vec4 colour;

void main() {
  vec3 light = texture(texture0, texel).rgb;

  // Each triangle of the water is flat, and brighter the more it leans towards the sun. A few
  // are so thin that a wave stands them nearly on edge, and go without.
  vec3 up = normalize(cross(dFdx(surface), dFdy(surface)));
  float lean = dot(up.xz, vec2(-0.45, 0.85));
  vec3 water = light * (1.0 + (abs(lean) < 0.15 ? 1.3 * lean : 0.0));
  water *= mix(1.1, 0.95, smoothstep(0.1, 0.9, shore));

  // A few thin glints, level with the bottom of the window.
  vec2 view = vec2(surface.x - surface.z, surface.x + surface.z);
  float glint = sin(view.x * 1.3 + 1.7 * sin(view.y * 0.9) + seconds * 0.7) *
                sin(view.y * 3.7 + 0.8 * sin(view.x * 0.6) - seconds * 0.5);
  water = mix(water, vec3(1.0), 0.6 * light.b * step(0.965, glint));

  // Foam laps at the stones.
  float lap = shore + 0.03 * sin(surface.x * 5.0 + surface.z * 4.0 + seconds * 1.6) +
              0.02 * sin(surface.x * 3.0 - surface.z * 6.0 - seconds * 1.1);
  float edge = fwidth(lap);
  float foam = 1.0 - smoothstep(0.13 - edge, 0.13 + edge, lap);
  colour = vec4(mix(water, vec3(0.86, 0.97, 1.0) * (0.5 + 0.5 * light.b), 0.8 * foam), 1.0);
}
