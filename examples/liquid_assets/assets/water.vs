#version 330

// The canal's surface (water.glb): lifts it in slow waves, less so near the shore.

in vec3 vertexPosition;
in vec2 vertexTexCoord;
in vec4 vertexColor;  // red: how far the shore is, at most 1

uniform mat4 mvp;
uniform float seconds;

out vec3 surface;
out vec2 texel;
out float shore;

void main() {
  surface = vertexPosition;
  shore = vertexColor.r;
  texel = vertexTexCoord;
  float wave = sin(surface.x * 1.9 + surface.z * 1.1 - seconds * 1.3) +
               sin(surface.z * 2.3 - surface.x * 0.7 + seconds * 1.7);
  surface.y += 0.045 * wave * smoothstep(0.0, 0.8, shore);
  gl_Position = mvp * vec4(surface, 1.0);
}
