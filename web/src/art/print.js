// Prints the two painted canvases (see ink.js) the way a small press would: the colour plate sits
// slightly off the ink plate, edges are rough, shade is dots and solid ink has gaps in it.
// The pigeon's neck is two sets of dots, green and magenta, whose sizes swap as `sheen` moves.

const VERTEX = `
attribute vec2 at;
varying vec2 uv;
void main() {
  uv = vec2(at.x, 1. - at.y);
  gl_Position = vec4(at * 2. - 1., 0., 1.);
}`;

const FRAGMENT = `
precision highp float;
varying vec2 uv;
uniform sampler2D fillPlate, keyPlate, noise;
uniform vec2 size;      // device pixels
uniform float unit;     // device pixels per CSS pixel
uniform float pitch;    // distance between dots, in CSS pixels
uniform float boil;     // moves the rough edges, a few times a second
uniform float sheen;    // where the shimmer is, any number
uniform float rough;    // how uneven the edges are, in CSS pixels
uniform vec3 ink, green, violet, magenta;

// How much of this pixel a dot of a rotated screen covers, and the middle of that dot.
float dots(vec2 p, float angle, float gap, out vec2 middle) {
  float s = sin(angle), c = cos(angle);
  vec2 q = vec2(c * p.x + s * p.y, c * p.y - s * p.x) / gap;
  vec2 cell = floor(q) + .5;
  middle = vec2(c * cell.x - s * cell.y, s * cell.x + c * cell.y) * gap;
  return length(q - cell);
}

float dot_(float far, float amount, float gap) {
  float r = sqrt(amount / 3.1416) * (1. + .22 * amount);
  float soft = .7 / gap;
  return amount < .015 ? 0. : 1. - smoothstep(r - soft, r + soft, far);
}

void main() {
  vec2 p = uv * size;
  vec2 q = p / (unit * 256.);
  vec4 grain = texture2D(noise, q * .83); // never pixel for pixel, or it would be coarser on some screens
  vec4 fine = texture2D(noise, q * 2.7 + .31);
  vec2 slow = texture2D(noise, q * .13 + .7).rg - .5;

  // Colour plate, a touch out of register.
  vec2 off = vec2(1.3, -.9) + (texture2D(noise, q * .09).ba - .5) * 1.4 + (fine.ba - .5) * .7;
  vec3 paper = texture2D(fillPlate, (p + off * unit) / size).rgb;
  paper *= 1. + (grain.r - .5) * .055 + (slow.x) * .05;

  // Ink plate, with edges that move like redrawn lines.
  vec2 edge = (texture2D(noise, q * 1.3 + boil).rg - .5) * 1.1 + (texture2D(noise, q * .4 + boil).ba - .5) * 1.7;
  vec3 key = texture2D(keyPlate, (p + edge * rough * unit) / size).rgb;

  float gap = pitch * unit;
  vec2 middle;

  // Neck: magenta dots over green, violet where they meet, all sizes set by the light.
  if (key.b > .06) {
    float far = dots(p, 1.309, gap * .92, middle);
    float at = texture2D(keyPlate, middle / size).b;
    if (at < key.b - .06) at = key.b; // the middle is under a line
    float wave = .5 + .5 * sin(at * 9.5 + sheen);
    float deep = .5 + .5 * sin(at * 9.5 + sheen + 1.9);
    vec3 neck = mix(green, violet, smoothstep(.35, 1., deep) * .85);
    neck = mix(neck, magenta, dot_(far, .04 + .86 * wave * wave, gap * .92));
    paper = mix(paper, neck * (1. + (grain.r - .5) * .12), smoothstep(.06, .2, key.b));
  }

  // Shade: ink dots at 45 degrees.
  float far = dots(p, .7854, gap, middle);
  float shade = texture2D(keyPlate, middle / size).g;
  float covered = dot_(far, shade * .82, gap);

  // Solid ink, with the specks a press leaves in big areas.
  float solid = smoothstep(.34, .62, key.r + (fine.r - .5) * .22);
  float worn = smoothstep(.80, .93, grain.b * .62 + fine.g * .38 + slow.y * .16);
  solid *= 1. - worn * .82;

  vec3 colour = mix(paper, ink * (1. + (grain.g - .5) * .35), max(covered * .92, solid));
  gl_FragColor = vec4(colour, 1.);
}`;

function compile(gl, type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

/** Returns a function that prints both plates to the canvas, or null when WebGL is not available. */
export function createPress(canvas, fill, key, colours) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'at');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const at = (name) => gl.getUniformLocation(program, name);
  const uniform = { size: at('size'), unit: at('unit'), pitch: at('pitch'), boil: at('boil'), sheen: at('sheen'), rough: at('rough') };
  for (const name of ['ink', 'green', 'violet', 'magenta']) gl.uniform3fv(at(name), rgb(colours[name]));

  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  const texture = (slot, name, wrap) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const side of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, side, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.uniform1i(at(name), slot);
  };
  texture(0, 'fillPlate', gl.CLAMP_TO_EDGE);
  texture(1, 'keyPlate', gl.CLAMP_TO_EDGE);
  texture(2, 'noise', gl.REPEAT);
  const specks = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < specks.length; i += 65536) crypto.getRandomValues(specks.subarray(i, i + 65536));
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, specks);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

  const upload = (slot, plate) => {
    gl.activeTexture(gl.TEXTURE0 + slot);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate); // RGB would make some browsers repack every pixel
  };

  return function print({ unit, pitch, boil, sheen, rough }) {
    gl.viewport(0, 0, canvas.width, canvas.height);
    upload(0, fill);
    upload(1, key);
    gl.uniform2f(uniform.size, canvas.width, canvas.height);
    gl.uniform1f(uniform.unit, unit);
    gl.uniform1f(uniform.pitch, pitch);
    gl.uniform1f(uniform.boil, boil);
    gl.uniform1f(uniform.sheen, sheen);
    gl.uniform1f(uniform.rough, rough);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
}
