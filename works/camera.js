// Distances in this relief are measured from the camera, with the CRT glass at 1.
function createRoomCamera(canvas, room) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;

  function ramp(from, to, value) {
    const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
    return t * t * (3 - 2 * t);
  }

  function depth(x, y) {
    const dx = Math.abs(x - 833);
    const dy = Math.abs(y - 366);
    if (dx <= 397 && dy <= 325) {
      // The glass bows at its edges, then a short bevel runs to the front lip.
      const glass = Math.max(dx / (301 - 14 * (dy / 244) ** 2),
                             dy / (244 - 14 * (dx / 301) ** 2));
      if (glass <= 1) return 1;
      const lip = Math.max(dx / 323, dy / 259);
      if (lip <= 1) return 1 - 0.066 * (glass - 1) / (glass - lip);
      return 0.934 + 0.052 * (lip - 1) / 0.26;
    }
    if (dx < 378 && y >= 691 && y < 733) return 0.993;
    if (dx < 240 && y >= 733 && y < 818) return 1.02 - (y - 733) * 0.0017;
    // Small foreground objects, keyboard, receding table, and shelves.
    if (y >= 817 && dx < 443 + (y - 817) / 2) return 0.79 - (y - 817) * 0.0014;
    const desk = 1.12 - (y - 703) * 0.002;
    const base = 1.8 + (desk - 1.8) * ramp(470, 703, y);
    const figure = ramp(420, 312, x) * ramp(345, 486, y) * ramp(892, 836, y);
    const mug = ramp(1290, 1410, x) * ramp(453, 590, y) * ramp(858, 799, y);
    return base + (0.85 - base) * figure + (0.91 - base) * mug;
  }

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader));
    }
    return shader;
  }

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl.VERTEX_SHADER, `
    attribute vec3 point;
    uniform vec2 pivot;
    uniform vec2 travel;
    uniform float forward;
    varying highp vec3 source;
    void main() {
      source = vec3(point.xy * point.z, point.z);
      float distanceToCamera = point.z - forward;
      vec2 world = (point.xy - pivot) * point.z;
      vec2 projected = world + pivot * distanceToCamera + travel * (1.0 - forward);
      vec2 clip = (projected * 2.0 - distanceToCamera) * vec2(1.0, -1.0);
      gl_Position = vec4(clip, distanceToCamera - 0.1, distanceToCamera);
    }
  `));
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform sampler2D photo;
    varying highp vec3 source;
    void main() { gl_FragColor = texture2D(photo, source.xy / source.z); }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(program));
  }
  gl.useProgram(program);

  const columns = 209;
  const rows = 118;
  const points = new Float32Array((columns + 1) * (rows + 1) * 3);
  const triangles = new Uint16Array(columns * rows * 6);
  let index = 0;
  for (let y = 0; y <= rows; y++) {
    for (let x = 0; x <= columns; x++) {
      const current = y * (columns + 1) + x;
      const u = x / columns;
      const v = y / rows;
      points[current * 3] = u;
      points[current * 3 + 1] = v;
      points[current * 3 + 2] = depth(u * 1672, v * 941);
      if (x === columns || y === rows) continue;
      const next = current + columns + 1;
      triangles.set([current, next, current + 1, next, next + 1, current + 1], index);
      index += 6;
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, points, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, triangles, gl.STATIC_DRAW);
  const point = gl.getAttribLocation(program, 'point');
  gl.vertexAttribPointer(point, 3, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(point);
  gl.enable(gl.DEPTH_TEST);

  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, room);
  if (gl.getError() !== gl.NO_ERROR) return null;
  const pivot = gl.getUniformLocation(program, 'pivot');
  const travel = gl.getUniformLocation(program, 'travel');
  const forward = gl.getUniformLocation(program, 'forward');

  return {
    prepare(bounds, centerX, centerY) {
      const density = Math.min(window.devicePixelRatio || 1, 2520 / bounds.width);
      canvas.width = Math.round(bounds.width * density);
      canvas.height = Math.round(bounds.height * density);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(pivot, centerX / bounds.width, centerY / bounds.height);
    },
    draw(scale, shiftX, shiftY) {
      if (gl.isContextLost()) return false;
      gl.uniform1f(forward, 1 - 1 / scale);
      gl.uniform2f(travel, shiftX, shiftY);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
      return true;
    }
  };
}
