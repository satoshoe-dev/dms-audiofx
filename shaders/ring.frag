// AudioFX: glow ring around the player disc.
//
// Additive like glow.frag: alpha 0, color = light. A soft ring just outside
// the cover whose thickness and brightness breathe with the level; the
// spectrum runs around the circumference (mirrored left and right), plus a
// wide halo and a slowly circling highlight.

#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;

    float radius;       // ring radius, fraction of half the edge length
    float thickness;    // base thickness, same unit
    float level;
    float idle;
    float time;
    float strength;
    vec4 color;

    vec4 b0;
    vec4 b1;
    vec4 b2;
    vec4 b3;
} ubuf;

// GLSL ES 1.00 (picked by Qt on some drivers, NVIDIA among them) has no array
// constructors and no implicit int/float casts, so this stays float-only
float pick(float k) {
    vec4 v = k < 4.0 ? ubuf.b0 : (k < 8.0 ? ubuf.b1 : (k < 12.0 ? ubuf.b2 : ubuf.b3));
    float m = k - 4.0 * floor(k / 4.0);
    return m < 0.5 ? v.x : (m < 1.5 ? v.y : (m < 2.5 ? v.z : v.w));
}

float band(float p) {
    float x = clamp(p, 0.0, 1.0) * 15.0;
    float lo = floor(x);
    return mix(pick(lo), pick(min(lo + 1.0, 15.0)), x - lo);
}

void main() {
    vec2 p = qt_TexCoord0 * 2.0 - 1.0;
    float r = length(p);
    // 0 at the top, clockwise, mirrored: 0 top -> 1 bottom
    float w = atan(p.x, -p.y) / 3.14159265;
    float pos = abs(w);

    float spectrum = band(pos);
    float drive = ubuf.level * 0.7 + spectrum * 0.6 + ubuf.idle;

    // circling highlight
    float turn = ubuf.time * 0.35;
    float spot = pow(0.5 + 0.5 * cos(atan(p.x, -p.y) - turn * 6.2831853), 6.0);
    drive *= 0.8 + 0.4 * spot;

    float thickness = ubuf.thickness * (0.6 + 1.2 * drive);
    float d = (r - ubuf.radius) / max(0.002, thickness);
    float core = exp(-d * d);
    // halo only outward, the cover covers the inside
    float outside = max(0.0, r - ubuf.radius);
    float halo = exp(-outside / max(0.004, ubuf.thickness * (2.5 + 4.0 * drive))) * step(ubuf.radius - thickness, r);

    float light = (core * 1.2 + halo * 0.45) * drive * ubuf.strength;
    light = light / (1.0 + 0.4 * light);
    // fade softly to 0 from the ring all the way to the edge of the surface;
    // fading only over the last 10 % leaves a faint circular edge
    float fade = 1.0 - smoothstep(ubuf.radius, 1.0, r);
    light *= fade * fade;

    vec3 rgb = ubuf.color.rgb * light + vec3(1.0, 0.93, 0.82) * max(0.0, core * drive * ubuf.strength - 1.0) * 0.4;
    fragColor = vec4(rgb, 0.0) * ubuf.qt_Opacity;
}
