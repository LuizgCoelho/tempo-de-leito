// Onde cada grão fica em cada cena. Tudo em pixels, sem depender de WebGL.
import type { Historia, Resumo } from "./tipos";

export type Grao = { capitulo: number; faixa: number; uti: number; classe: number; dia: number; a: number; b: number; c: number };
export type Area = { x: number; y: number; l: number; a: number };
export type Quadro = { posicao: Float32Array; tamanho: Float32Array; cor: Float32Array };
export type Tela = { l: number; a: number; estreita: boolean };

export const CENAS = ["abertura", "distribuicao", "longas", "camadas", "peso", "diagnostico", "idade", "uti"] as const;
export type Cena = (typeof CENAS)[number];

const ULTIMO_DIA = 61;
const LONGA = 3; // classes 3 e 4: mais de 15 dias

/** Sorteio com semente: o desenho é sempre o mesmo. */
function sorteador(semente: number) {
  let s = semente;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const classeDoDia = (d: number) => (d <= 3 ? 0 : d <= 7 ? 1 : d <= 15 ? 2 : d <= 30 ? 3 : 4);

export function criarGraos(historia: Historia, passo: number): Grao[] {
  const sorteio = sorteador(20251);
  const graos: Grao[] = [];
  for (const [capitulo, faixa, uti, classe, quantidade] of historia.graos)
    for (let i = 0; i < quantidade; i++)
      graos.push({ capitulo, faixa, uti, classe, dia: 0, a: sorteio(), b: sorteio(), c: sorteio() });
  graos.sort((p, q) => p.a - q.a);

  // O JSON diz a classe do grão; o dia exato vem da distribuição geral da classe.
  for (let classe = 0; classe < 5; classe++) {
    const dias = historia.distribuicao.filter((d) => classeDoDia(d.dias) === classe);
    const total = dias.reduce((s, d) => s + d.n, 0);
    const doGrupo = graos.filter((g) => g.classe === classe);
    let i = 0, soma = dias[0]?.n ?? 0;
    doGrupo.forEach((g, ordem) => {
      const alvo = ((ordem + 0.5) / doGrupo.length) * total;
      while (soma < alvo && i < dias.length - 1) soma += dias[++i].n;
      g.dia = dias[i]?.dias ?? 0;
    });
  }
  const escolhidos = passo === 1 ? graos : graos.filter((_, i) => i % passo === 0);
  escolhidos.forEach((g) => (g.a = sorteio()));
  return escolhidos;
}

/** Retângulo do gráfico: à direita do texto no computador, acima dele no celular. */
export const areaDoGrafico = ({ l, a, estreita }: Tela): Area =>
  estreita
    ? { x: l * 0.06, y: a * 0.13, l: l * 0.88, a: a * (a < 720 ? 0.34 : 0.4) }
    : { x: l * 0.42, y: a * 0.17, l: l * 0.5, a: a * 0.64 };

/** Escala de raiz quadrada: abre espaço para os primeiros dias, onde estão quase todos. */
export const posicaoDoDia = (dia: number) => Math.sqrt(Math.min(dia, ULTIMO_DIA) / ULTIMO_DIA);
export const DIAS_NO_EIXO = [0, 1, 3, 7, 15, 30, 60];

export function capitulosDaCena(historia: Historia, estreita: boolean) {
  return historia.diagnosticos
    .filter((d) => d.nivel === "capitulo")
    .slice(0, estreita ? 6 : 10)
    .sort((p, q) => q.mediana - p.mediana || (q.mais15 ?? 0) - (p.mais15 ?? 0));
}

export function camadas(resumo: Resumo, medida: "pct_internacoes" | "pct_dias_leito") {
  const [mais15, mais30] = resumo.longas.map((c) => c[medida]);
  return [
    { nome: "Até 15 dias", pct: 100 - mais15 },
    { nome: "De 16 a 30 dias", pct: mais15 - mais30 },
    { nome: "Mais de 30 dias", pct: mais30 },
  ];
}

type Cores = { terra: number[][]; longa: number[]; };

export function montarQuadro(cena: Cena, graos: Grao[], tela: Tela, historia: Historia, resumo: Resumo, cores: Cores): Quadro {
  const n = graos.length;
  const posicao = new Float32Array(n * 3), tamanho = new Float32Array(n), cor = new Float32Array(n * 4);
  const area = areaDoGrafico(tela);
  const por = (i: number, x: number, y: number, z: number, t: number, c: number[], alfa: number) => {
    posicao.set([x, y, z], i * 3);
    tamanho[i] = t;
    cor.set([c[0], c[1], c[2], alfa], i * 4);
  };
  const terra = (g: Grao) => cores.terra[Math.floor(g.c * cores.terra.length)];
  const longa = (g: Grao) => g.classe >= LONGA;
  const corDe = (g: Grao) => (longa(g) ? cores.longa : terra(g));

  if (cena === "abertura") {
    graos.forEach((g, i) => {
      const z = g.b ** 0.7; // 0 = perto, 1 = longe
      const x = (g.a * 1.1 - 0.05) * tela.l;
      const u = x / Math.max(tela.l, 700);
      const chao = tela.a * (tela.estreita ? 0.7 : 0.64) + (1 - z) * tela.a * 0.33;
      const y = chao + tela.a * (0.042 * Math.sin(u * 7.6 + z * 5) + 0.02 * Math.sin(u * 20 - z * 9));
      por(i, x, y, z, 1.4 + 3.6 * (1 - z), corDe(g), 0.45 + 0.55 * (1 - z));
    });
  } else if (cena === "distribuicao" || cena === "longas") {
    const coluna = area.l / (ULTIMO_DIA + 1);
    const contagem = new Array(ULTIMO_DIA + 1).fill(0);
    graos.forEach((g) => contagem[g.dia]++);
    const maior = Math.max(...contagem);
    const lado = Math.sqrt((coluna * area.a) / maior);
    const porLinha = Math.max(1, Math.floor(coluna / lado));
    const altura = Math.min(lado, area.a / Math.ceil(maior / porLinha));
    const usados = new Array(ULTIMO_DIA + 1).fill(0);
    graos.forEach((g, i) => {
      const k = usados[g.dia]++;
      const x = area.x + g.dia * coluna + ((k % porLinha) + 0.5) * (coluna / porLinha) * 0.86;
      const y = area.y + area.a - (Math.floor(k / porLinha) + 0.5) * altura;
      const destaque = cena === "longas" && longa(g);
      const apagado = cena === "longas" && !longa(g);
      por(i, x, y, 0, destaque ? Math.max(3.2, altura * 1.5) : Math.max(1.5, altura * 0.9), destaque ? cores.longa : terra(g), apagado ? 0.4 : 0.95);
    });
  } else if (cena === "camadas" || cena === "peso") {
    const partes = camadas(resumo, cena === "peso" ? "pct_dias_leito" : "pct_internacoes");
    const topos = partes.map((_, k) => partes.slice(0, k).reduce((s, p) => s + p.pct, 0));
    const daCamada = (g: Grao) => (g.classe < LONGA ? 0 : g.classe - 2);
    const contagem = [0, 0, 0];
    graos.forEach((g) => contagem[daCamada(g)]++);
    graos.forEach((g, i) => {
      const k = daCamada(g);
      const alturaCamada = (partes[k].pct / 100) * area.a;
      const espaco = Math.sqrt((area.l * alturaCamada) / contagem[k]);
      const y = area.y + (topos[k] / 100) * area.a + 1.5 + g.b * Math.max(0, alturaCamada - 3);
      por(i, area.x + g.a * area.l, y, 0, Math.min(16, Math.max(1.8, espaco * 0.8)), corDe(g), k ? 0.92 : 0.8);
    });
  } else if (cena === "idade") {
    const faixas = historia.idades.filter((f) => f.id !== null);
    const maior = Math.max(...faixas.map((f) => f.n));
    const total = faixas.reduce((s, f) => s + f.n, 0);
    const passoX = area.l / faixas.length, largura = passoX * 0.72;
    const lado = Math.sqrt((largura * area.a * 0.92) / ((maior / total) * n));
    const porLinha = Math.max(1, Math.floor(largura / lado));
    // As longas ficam na base da coluna, para as alturas serem comparáveis.
    const ordem = graos.map((_, i) => i).sort((p, q) => Number(longa(graos[q])) - Number(longa(graos[p])));
    const usados = new Array(faixas.length + 1).fill(0);
    for (const i of ordem) {
      const g = graos[i], k = usados[g.faixa]++;
      const x = area.x + (g.faixa - 1) * passoX + ((k % porLinha) + 0.5) * (largura / porLinha);
      const y = area.y + area.a - (Math.floor(k / porLinha) + 0.5) * lado;
      por(i, x, y, 0, Math.max(1.6, lado * 0.86), corDe(g), 0.95);
    }
  } else {
    const linhas = cena === "uti" ? [1, 0] : capitulosDaCena(historia, tela.estreita).map((c) => c.codigo);
    const alturaLinha = area.a / linhas.length;
    const rotulo = Math.min(tela.estreita ? 17 : 24, alturaLinha * 0.45);
    graos.forEach((g, i) => {
      const linha = linhas.indexOf(cena === "uti" ? g.uti : g.capitulo);
      const x = area.x + posicaoDoDia(g.dia + g.a * 0.95) * area.l;
      if (linha < 0) return por(i, x, tela.a * 1.08, 0, 1, terra(g), 0);
      const y = area.y + linha * alturaLinha + rotulo + g.b * (alturaLinha - rotulo - 8);
      por(i, x, y, 0, tela.estreita ? 1.9 : 2.5, corDe(g), longa(g) ? 0.95 : 0.75);
    });
  }
  return { posicao, tamanho, cor };
}
