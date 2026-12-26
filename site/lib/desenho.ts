// Desenha os grãos. Usa WebGL (biblioteca OGL) e, se não houver, um canvas 2D.
import { Geometry, Mesh, Program, Renderer } from "ogl";
import type { Quadro, Tela } from "./cenas";

export type Desenho = {
  trocar(de: Quadro, para: Quadro): void;
  pintar(estado: { t: number; tempo: number; onda: number; ponteiro: number; tela: Tela }): void;
  destruir(): void;
};

const vertex = /* glsl */ `
  attribute vec3 position; attribute vec3 destino;
  attribute vec2 tamanho; attribute vec4 corDe; attribute vec4 corPara; attribute float atraso;
  uniform float uT, uTempo, uOnda, uPonteiro, uDpr; uniform vec2 uTela;
  varying vec4 vCor;
  void main() {
    // Cada grão parte em um momento diferente e assenta com suavidade, como sedimento.
    float t = clamp(uT * 1.5 - atraso * 0.5, 0.0, 1.0);
    t = t * t * (3.0 - 2.0 * t);
    vec3 p = mix(position, destino, t);
    p.y -= sin(t * 3.14159) * (10.0 + 26.0 * atraso);
    float perto = 1.0 - p.z;
    p.y += uOnda * sin(p.x * 0.006 + uTempo * 0.45 + p.z * 5.0) * (3.0 + 7.0 * perto);
    p.x += uOnda * uPonteiro * (6.0 + 34.0 * perto);
    vCor = mix(corDe, corPara, t);
    gl_PointSize = mix(tamanho.x, tamanho.y, t) * uDpr;
    gl_Position = vec4(p.x / uTela.x * 2.0 - 1.0, 1.0 - p.y / uTela.y * 2.0, 0.0, 1.0);
  }`;
const fragment = /* glsl */ `
  precision mediump float; varying vec4 vCor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = vCor.a * smoothstep(0.5, 0.36, d);
    if (a < 0.01) discard;
    gl_FragColor = vec4(vCor.rgb * a, a);
  }`;

export function criarDesenho(canvas: HTMLCanvasElement, n: number, leve: boolean): Desenho {
  try {
    return comWebGL(canvas, n, leve);
  } catch {
    return comCanvas2D(canvas, n);
  }
}

function comWebGL(canvas: HTMLCanvasElement, n: number, leve: boolean): Desenho {
  const teste = document.createElement("canvas").getContext("webgl2");
  if (!teste) throw new Error("Sem WebGL 2");
  teste.getExtension("WEBGL_lose_context")?.loseContext();

  const dpr = Math.min(window.devicePixelRatio || 1, leve ? 1 : 2);
  const renderizador = new Renderer({ canvas, dpr, alpha: true, depth: false, antialias: false, premultipliedAlpha: true });
  const gl = renderizador.gl;
  gl.clearColor(0, 0, 0, 0);
  const atraso = Float32Array.from({ length: n }, (_, i) => (i * 0.61803398875) % 1);
  const geometria = new Geometry(gl, {
    position: { size: 3, data: new Float32Array(n * 3) },
    destino: { size: 3, data: new Float32Array(n * 3) },
    tamanho: { size: 2, data: new Float32Array(n * 2) },
    corDe: { size: 4, data: new Float32Array(n * 4) },
    corPara: { size: 4, data: new Float32Array(n * 4) },
    atraso: { size: 1, data: atraso },
  });
  const programa = new Program(gl, {
    vertex, fragment, transparent: true, depthTest: false,
    uniforms: {
      uT: { value: 0 }, uTempo: { value: 0 }, uOnda: { value: 0 }, uPonteiro: { value: 0 },
      uDpr: { value: dpr }, uTela: { value: [1, 1] },
    },
  });
  const malha = new Mesh(gl, { mode: gl.POINTS, geometry: geometria, program: programa, frustumCulled: false });
  let largura = 0, altura = 0;

  return {
    trocar(de, para) {
      const at = geometria.attributes;
      at.position.data!.set(de.posicao);
      at.destino.data!.set(para.posicao);
      at.corDe.data!.set(de.cor);
      at.corPara.data!.set(para.cor);
      const t = at.tamanho.data!;
      for (let i = 0; i < n; i++) {
        t[i * 2] = de.tamanho[i];
        t[i * 2 + 1] = para.tamanho[i];
      }
      for (const nome of ["position", "destino", "corDe", "corPara", "tamanho"]) at[nome].needsUpdate = true;
    },
    pintar({ t, tempo, onda, ponteiro, tela }) {
      if (tela.l !== largura || tela.a !== altura) renderizador.setSize((largura = tela.l), (altura = tela.a));
      const u = programa.uniforms;
      u.uT.value = t; u.uTempo.value = tempo; u.uOnda.value = onda; u.uPonteiro.value = ponteiro;
      u.uTela.value = [tela.l, tela.a];
      renderizador.render({ scene: malha });
    },
    destruir: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

function comCanvas2D(canvas: HTMLCanvasElement, n: number): Desenho {
  const contexto = canvas.getContext("2d");
  let de: Quadro | null = null, para: Quadro | null = null;
  return {
    trocar: (a, b) => { de = a; para = b; },
    pintar({ t, tela }) {
      if (!contexto || !de || !para) return;
      canvas.width = tela.l; canvas.height = tela.a;
      const q = t < 0.5 ? de : para; // sem WebGL a troca é direta, sem animação
      for (let i = 0; i < n; i++) {
        const [r, g, b, a] = q.cor.subarray(i * 4, i * 4 + 4);
        contexto.fillStyle = `rgba(${r * 255},${g * 255},${b * 255},${a})`;
        contexto.fillRect(q.posicao[i * 3], q.posicao[i * 3 + 1], q.tamanho[i], q.tamanho[i]);
      }
    },
    destruir: () => {},
  };
}
