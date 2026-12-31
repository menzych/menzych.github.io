window.DitherBg = (function () {
  const canvas = document.getElementById('dither-canvas');
  let gl = null;
  let program = null;
  let uResolution = null;
  let uTime = null;
  let uMouse = null;
  const mouse = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5 };

  const vertexShaderSrc = `
    attribute vec2 a_position;
    void main() {
      gl_Position = vec4(a_position, 0.0, 1.0);
    }
  `;

  const fragmentShaderSrc = `
    precision highp float;

    uniform vec2 u_resolution;
    uniform float u_time;
    uniform vec2 u_mouse;

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);

      float a = hash(i);
      float b = hash(i + vec2(1.0, 0.0));
      float c = hash(i + vec2(0.0, 1.0));
      float d = hash(i + vec2(1.0, 1.0));

      return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
    }

    const mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
    float fbm(vec2 p) {
      float value = 0.0;
      float amp = 0.5;
      for (int i = 0; i < 5; i++) {
        value += amp * noise(p);
        p = rot * p * 2.02 + vec2(1.7, 9.2);
        amp *= 0.5;
      }
      return value;
    }

    float bayer2(vec2 a) {
      a = floor(a);
      return fract(a.x / 2.0 + a.y * a.y * 0.75);
    }

    float bayer4(vec2 a) {
      return bayer2(0.5 * a) * 0.25 + bayer2(a);
    }

    float bayer8(vec2 a) {
      return bayer4(0.5 * a) * 0.25 + bayer2(a);
    }

    void main() {

      float pixelSize = 2.0;
      vec2 cell = floor(gl_FragCoord.xy / pixelSize);
      vec2 uv = (cell * pixelSize) / u_resolution.xy;

      vec2 p = (uv - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
      p *= 2.35;

      p += (u_mouse - 0.5) * 0.14;

      float t = u_time * 0.07;

      vec2 q = vec2(
        fbm(p + vec2(0.0, 0.0) + t * 0.6),
        fbm(p + vec2(5.2, 1.3) - t * 0.5)
      );

      vec2 r = vec2(
        fbm(p + 3.2 * q + vec2(1.7, 9.2) + t * 0.4),
        fbm(p + 3.2 * q + vec2(8.3, 2.8) - t * 0.35)
      );

      float f = fbm(p + 2.6 * r);

      float density = smoothstep(0.24, 0.88, f);
      density = pow(density, 1.35);

      float threshold = bayer8(cell);

      float levels = 3.0;
      float dithered = floor(density * levels + threshold) / levels;

      vec3 colBlack = vec3(0.012, 0.008, 0.024);
      vec3 colDark  = vec3(0.14,  0.08,  0.27);
      vec3 colMid   = vec3(0.34,  0.22,  0.58);
      vec3 colLight = vec3(0.56,  0.42,  0.82);

      vec3 color = colBlack;
      if (dithered > 0.8) {
        color = colLight;
      } else if (dithered > 0.5) {
        color = colMid;
      } else if (dithered > 0.2) {
        color = colDark;
      }

      gl_FragColor = vec4(color, 1.0);
    }
  `;

  function compileShader(context, type, source) {
    const shader = context.createShader(type);
    context.shaderSource(shader, source);
    context.compileShader(shader);
    if (!context.getShaderParameter(shader, context.COMPILE_STATUS)) {
      console.error('Ошибка шейдера:', context.getShaderInfoLog(shader));
      context.deleteShader(shader);
      return null;
    }
    return shader;
  }

  function init() {
    if (!canvas) return false;
    try {
      gl = canvas.getContext('webgl', { antialias: false, powerPreference: 'low-power' });
      if (!gl) return false;

      const vs = compileShader(gl, gl.VERTEX_SHADER, vertexShaderSrc);
      const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShaderSrc);
      if (!vs || !fs) return false;

      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        return false;
      }

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
        gl.STATIC_DRAW
      );

      const posLoc = gl.getAttribLocation(program, 'a_position');
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      uResolution = gl.getUniformLocation(program, 'u_resolution');
      uTime = gl.getUniformLocation(program, 'u_time');
      uMouse = gl.getUniformLocation(program, 'u_mouse');
      return true;
    } catch (e) {
      return false;
    }
  }

  function resize() {
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    if (gl) {
      gl.viewport(0, 0, canvas.width, canvas.height);
    }
  }

  function render(timeMs) {
    if (!gl || !program) return;
    mouse.x += (mouse.targetX - mouse.x) * 0.05;
    mouse.y += (mouse.targetY - mouse.y) * 0.05;

    gl.useProgram(program);
    gl.uniform2f(uResolution, canvas.width, canvas.height);
    gl.uniform1f(uTime, timeMs * 0.001);
    gl.uniform2f(uMouse, mouse.x, 1.0 - mouse.y);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function setMouseTarget(x, y) {
    mouse.targetX = x;
    mouse.targetY = y;
  }

  return { init, resize, render, setMouseTarget };
})();
