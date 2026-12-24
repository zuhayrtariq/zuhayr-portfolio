/** Pieces of shader that everything in the room shares. */

/** Highest number of balls that stand in for people when they shade what is near them. */
export const BALLS = 24;
export const SPOTS = 4;

export const common = /* glsl */ `
  #define PI 3.14159265
  // The floor shows the room upside down: then everything is drawn a second time with uFlip at -1.
  uniform float uFlip;
  #define EYE (cameraPosition * vec3(1.0, uFlip, 1.0))
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  // Even noise for one pixel, which hides steps better than a random one.
  float dapple(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
`;

/** The light that arrives at somebody who moves around: from six sides, at three heights. It needs `vPlace`. */
export const around = /* glsl */ `
  uniform vec3 uCube[18];
  uniform vec3 uHeights;
  vec3 sides(vec3 n, int at) {
    vec3 s = n * n;
    return s.x * (n.x > 0.0 ? uCube[at] : uCube[at + 1]) + s.y * (n.y > 0.0 ? uCube[at + 2] : uCube[at + 3]) + s.z * (n.z > 0.0 ? uCube[at + 4] : uCube[at + 5]);
  }
  /** The light from one side, at the height of this point: from the feet, the middle and the head. */
  vec3 aroundHere(vec3 n) {
    float low = clamp((vPlace.y - uHeights.x) / max(uHeights.y - uHeights.x, 0.01), 0.0, 1.0);
    float high = clamp((vPlace.y - uHeights.y) / max(uHeights.z - uHeights.y, 0.01), 0.0, 1.0);
    return mix(mix(sides(n, 0), sides(n, 6), low), sides(n, 12), high);
  }
`;

/** The sun, and how much of it the lattice of the window lets through. */
export const sunIn = /* glsl */ `
  uniform vec3 uWay;
  uniform vec3 uSun;
  uniform sampler2D uLattice;
  uniform vec4 uOpening;
  uniform vec2 uPlanes;
  uniform highp sampler2DShadow uShadeStill;
  uniform highp sampler2DShadow uShadePeople;
  uniform mat4 uShadeMatrix;
  uniform float uShadeTexel;

  /** How much of the sun reaches a place through the window. Far from the lattice its pattern gets softer. */
  float throughWindow(vec3 p, float soft) {
    float far = (p.x - uPlanes.y) / uWay.x;
    if (far < 0.0) return 1.0;
    vec3 q = p - uWay * far;
    vec2 uv = vec2((q.z - uOpening.x) / uOpening.z + 0.5, (q.y - uOpening.y) / uOpening.w);
    if (any(lessThan(uv, vec2(-0.05))) || any(greaterThan(uv, vec2(1.05)))) return 0.0;
    float blur = far * 0.0052 * soft / uOpening.z;
    float level = max(0.0, log2(blur * 1024.0) + 0.2);
    vec2 off = vec2(blur * 0.42, blur * 0.42 * uOpening.z / uOpening.w);
    float light = 0.25 * (textureLod(uLattice, uv + off * vec2(0.7, 0.35), level).r + textureLod(uLattice, uv + off * vec2(-0.35, 0.7), level).r
      + textureLod(uLattice, uv + off * vec2(-0.7, -0.35), level).r + textureLod(uLattice, uv + off * vec2(0.35, -0.7), level).r);
    float inner = (p.x - uPlanes.x) / uWay.x;
    if (inner > 0.0) {
      q = p - uWay * inner;
      uv = vec2((q.z - uOpening.x) / uOpening.z + 0.5, (q.y - uOpening.y) / uOpening.w);
      light *= textureLod(uLattice, uv, max(0.0, log2(inner * 0.006 * soft / uOpening.z * 1024.0))).g;
    }
    return light;
  }
`;

/** Sunlight on a surface: it comes through the window, and things in the room stand in its way. */
export const sunlight = /* glsl */ `
  ${sunIn}
  float unshaded(vec3 p, vec3 n) {
    vec4 s = uShadeMatrix * vec4(p + n * 0.006, 1.0);
    vec3 at = s.xyz * 0.5 + 0.5;
    if (any(lessThan(at.xy, vec2(0.0))) || any(greaterThan(at.xy, vec2(1.0)))) return 1.0;
    at.z -= 0.0012;
    float light = 0.0;
    float turn = dapple(gl_FragCoord.xy) * 6.2831853;
    mat2 r = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
    for (int i = 0; i < TAPS; i++) {
      float k = (float(i) + 0.5) / float(TAPS);
      vec2 o = r * vec2(cos(float(i) * 2.399963), sin(float(i) * 2.399963)) * sqrt(k) * uShadeTexel * 3.4;
      light += min(texture(uShadeStill, vec3(at.xy + o, at.z)), texture(uShadePeople, vec3(at.xy + o, at.z)));
    }
    return light / float(TAPS);
  }

  vec3 sunOn(vec3 p, vec3 n, float wrap) {
    float facing = max(0.0, (dot(n, -uWay) + wrap) / (1.0 + wrap));
    if (facing <= 0.0 || uSun.r <= 0.001) return vec3(0.0);
    float open_ = throughWindow(p, 1.0);
    if (open_ <= 0.002) return vec3(0.0);
    return uSun * facing * open_ * unshaded(p, n);
  }
`;

/** The same words for a place where the sun shines on everything, without a window around it and without the lamp over the paper. */
export const openSun = /* glsl */ `
  uniform vec3 uWay;
  uniform vec3 uSun;
  const vec3 uKey = vec3(0.0);
  const vec3 uKeyWay = vec3(0.0, -1.0, 0.0);
  float throughWindow(vec3 p, float soft) { return 1.0; }
  float unshaded(vec3 p, vec3 n) { return 1.0; }
  float keyReaches(vec3 p, vec3 n) { return 1.0; }
`;

/** What shines: the window as a bright surface, the lamps as small ones, and the room itself. */
export const shine = /* glsl */ `
  uniform vec3 uWindowLight;
  uniform vec4 uSpot[${SPOTS}];
  uniform vec3 uSpotLight[${SPOTS}];
  uniform vec3 uRoom[6];

  vec3 roomTowards(vec3 d) {
    vec3 s = d * d;
    return s.x * (d.x > 0.0 ? uRoom[0] : uRoom[1]) + s.y * (d.y > 0.0 ? uRoom[2] : uRoom[3]) + s.z * (d.z > 0.0 ? uRoom[4] : uRoom[5]);
  }

  float glint(vec3 n, vec3 v, vec3 l, float rough) {
    vec3 h = normalize(l + v);
    float a = rough * rough;
    float nh = max(dot(n, h), 0.0);
    float d = nh * nh * (a * a - 1.0) + 1.0;
    float nl = max(dot(n, l), 0.0);
    float nv = max(dot(n, v), 0.05);
    float k = (rough + 1.0) * (rough + 1.0) / 8.0;
    return a * a / (PI * d * d) * nl / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));
  }

  /** The window seen in a glossy surface. */
  vec3 windowIn(vec3 p, vec3 r, float rough) {
  #ifdef OPEN
    return vec3(0.0);
  #else
    if (r.x > -0.05) return vec3(0.0);
    float far = (uPlanes.x - p.x) / r.x;
    vec3 q = p + r * far;
    vec2 uv = vec2((q.z - uOpening.x) / uOpening.z + 0.5, (q.y - uOpening.y) / uOpening.w);
    float blur = max(far, 0.2) * rough * rough * 0.9 / uOpening.z;
    float level = clamp(log2(blur * 1024.0), 0.0, 8.0);
    float edge = blur * 0.6 + 0.01;
    vec2 near = smoothstep(vec2(-edge), vec2(edge), uv) * (1.0 - smoothstep(vec2(1.0 - edge), vec2(1.0 + edge), uv));
    return uWindowLight * textureLod(uLattice, clamp(uv, 0.0, 1.0), level).r * near.x * near.y;
  #endif
  }

  vec3 shineOn(vec3 p, vec3 n, vec3 v, vec3 base, float rough, float metal, vec3 light) {
    vec3 f0 = mix(vec3(0.04), base, metal);
    float nv = max(dot(n, v), 0.0);
    vec3 f = f0 + (max(vec3(1.0 - rough), f0) - f0) * pow(1.0 - nv, 5.0);
    vec3 r = reflect(-v, n);
    // The room around it, as bright as it is at this place.
    vec3 room = roomTowards(r);
    vec3 around = room * clamp(luma(light) / max(luma(roomTowards(n)), 0.01), 0.25, 1.7);
    vec3 out_ = f * around * mix(1.0, 0.55, rough);
    out_ += f * windowIn(p, r, rough) * mix(1.0, 0.35, rough);
    for (int i = 0; i < ${SPOTS}; i++) {
      vec3 to = uSpot[i].xyz - p;
      float far = length(to);
      if (uSpotLight[i].r < 0.001) continue;
      // The lamp is a small ball, not a point.
      vec3 near = dot(to, r) * r - to;
      vec3 l = normalize(to + near * clamp(uSpot[i].w / max(length(near), 1e-4), 0.0, 1.0));
      out_ += f * glint(n, v, l, max(rough, 0.09)) * uSpotLight[i] / (far * far + 0.05);
    }
    return out_;
  }
`;

/** The shade that people cast on what is close to them, from all sides. */
export const nearby = /* glsl */ `
  uniform vec4 uBall[${BALLS}];
  uniform int uBalls;
  float nearPeople(vec3 p, vec3 n) {
    float open_ = 1.0;
    for (int i = 0; i < ${BALLS}; i++) {
      if (i >= uBalls) break;
      vec3 to = uBall[i].xyz - p;
      float d2 = dot(to, to);
      float r2 = uBall[i].w * uBall[i].w;
      if (d2 > r2 * 60.0) continue;
      float d = sqrt(d2);
      float h = d / uBall[i].w;
      float facing = dot(n, to / d);
      float hide = max(0.0, (facing * h + 1.0) / (h + 1.0)) * clamp(r2 / d2, 0.0, 1.0);
      open_ *= 1.0 - 0.82 * hide * smoothstep(60.0, 18.0, d2 / r2);
    }
    return open_;
  }
`;

/** How the lamp over the table lights paper, and what stands on it. People use the same lines. */
export const keyLight = /* glsl */ `
  uniform vec3 uKeyWay;
  uniform vec3 uKey;
  uniform highp sampler2DShadow uKeyShade;
  uniform mat4 uKeyMatrix;
  uniform float uKeyTexel;
  float keyReaches(vec3 p, vec3 n) {
    vec4 s = uKeyMatrix * vec4(p + n * 0.0006, 1.0);
    vec3 at = s.xyz * 0.5 + 0.5;
    if (any(lessThan(at.xy, vec2(0.0))) || any(greaterThan(at.xy, vec2(1.0)))) return 1.0;
    at.z -= 0.0009;
    float turn = dapple(gl_FragCoord.xy) * 6.2831853;
    float light = 0.0;
    for (int i = 0; i < 10; i++) {
      float a = float(i) * 2.399963 + turn;
      vec2 o = vec2(cos(a), sin(a)) * sqrt((float(i) + 0.5) / 10.0) * uKeyTexel * 4.2;
      light += texture(uKeyShade, vec3(at.xy + o, at.z));
    }
    return light / 10.0;
  }
`;
