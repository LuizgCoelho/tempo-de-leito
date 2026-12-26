"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  areaDoGrafico, camadas, capitulosDaCena, CENAS, criarGraos, DIAS_NO_EIXO, montarQuadro, posicaoDoDia,
  type Area, type Cena, type Quadro, type Tela,
} from "@/lib/cenas";
import { criarDesenho, type Desenho } from "@/lib/desenho";
import { dias, numero, pct } from "@/lib/formato";
import type { Historia as Dados, Resumo } from "@/lib/tipos";

const cor = (nome: string) => {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(nome).trim();
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
};

/** Aparelho modesto: menos grãos (e a legenda muda junto) e menos pixels. */
function aparelhoLeve() {
  const n = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  return (n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4 || !!n.connection?.saveData;
}

export function Historia({ historia, resumo, textos }: { historia: Dados; resumo: Resumo; textos: ReactNode[] }) {
  const caixa = useRef<HTMLDivElement>(null);
  const tela2 = useRef<HTMLCanvasElement>(null);
  const [ativa, setAtiva] = useState(0);
  const [tela, setTela] = useState<Tela | null>(null);
  const [passo, setPasso] = useState(1);

  useEffect(() => {
    const canvas = tela2.current!, raiz = caixa.current!;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)");
    const leve = aparelhoLeve();
    const porGrao = leve ? 3 : 1;
    setPasso(porGrao);
    const graos = criarGraos(historia, porGrao);

    let desenho: Desenho | null = null;
    let quadros: Quadro[] = [], medida: Tela = { l: 0, a: 0, estreita: false };
    let par = -1, pedido = 0, visivel = true, inicioDaQueda = 0, ondula = !leve;
    let ponteiro = 0, alvoPonteiro = 0, quadrosLentos = 0, anterior = 0;

    const preparar = () => {
      const palco = canvas.parentElement!; // o OGL fixa o tamanho do canvas; quem manda é o palco
      const l = palco.clientWidth, a = palco.clientHeight;
      medida = { l, a, estreita: l < 860 };
      const cores = { terra: ["--grao-1", "--grao-2", "--grao-3", "--grao-4"].map(cor), longa: cor("--longa") };
      quadros = CENAS.map((c) => montarQuadro(c, graos, medida, historia, resumo, cores));
      par = -1;
      setTela(medida);
      pedir();
    };

    const posicaoDaRolagem = () => {
      const passos = raiz.querySelectorAll<HTMLElement>(".passo");
      const altura = passos[1].offsetTop - passos[0].offsetTop || 1;
      return Math.min(CENAS.length - 1, Math.max(0, -raiz.getBoundingClientRect().top / altura));
    };

    const quadroInicial = (): Quadro => {
      const q = quadros[0];
      const posicao = q.posicao.slice(), corInicial = q.cor.slice();
      for (let i = 0; i < graos.length; i++) {
        posicao[i * 3 + 1] -= medida.a * (0.35 + 0.5 * graos[i].c);
        corInicial[i * 4 + 3] = 0;
      }
      return { posicao, tamanho: q.tamanho, cor: corInicial };
    };

    const pintar = (agora: number) => {
      pedido = 0;
      if (!desenho || !visivel) return;
      const p = posicaoDaRolagem();
      const cena = Math.min(CENAS.length - 2, Math.floor(p));
      const bruto = Math.min(1, Math.max(0, (p - cena - 0.48) / 0.44));
      const t = calmo.matches ? Math.round(bruto) : bruto;
      setAtiva(bruto > 0.5 ? cena + 1 : cena);

      const queda = calmo.matches || p > 0.3 ? 1 : Math.min(1, (agora - inicioDaQueda) / 2600);
      if (queda < 1) {
        if (par !== -2) desenho.trocar(quadroInicial(), quadros[0]);
        par = -2;
      } else if (par !== cena) {
        desenho.trocar(quadros[cena], quadros[cena + 1]);
        par = cena;
      }
      const naAbertura = p < 0.95 && !calmo.matches && ondula;
      ponteiro += (alvoPonteiro - ponteiro) * 0.06;
      desenho.pintar({
        t: queda < 1 ? queda : t, tempo: agora / 1000, tela: medida, ponteiro,
        onda: naAbertura ? 1 - Math.min(1, p / 0.95) : 0,
      });
      if (naAbertura || queda < 1) {
        // Se o aparelho não acompanha, a ondulação para e só a rolagem anima.
        if (anterior && agora - anterior > 45 && ++quadrosLentos > 12) ondula = false;
        anterior = agora;
        pedir();
      } else anterior = 0;
    };
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(pintar); };

    const mover = (e: PointerEvent) => { if (e.pointerType === "mouse") alvoPonteiro = e.clientX / innerWidth - 0.5; };
    const observador = new IntersectionObserver(([e]) => { visivel = e.isIntersecting; if (visivel) pedir(); });
    let espera = 0;
    const redimensionar = new ResizeObserver(() => { clearTimeout(espera); espera = window.setTimeout(preparar, 120); });

    // O texto aparece primeiro; o WebGL começa quando o navegador fica livre.
    const comecar = () => {
      desenho = criarDesenho(canvas, graos.length, leve);
      inicioDaQueda = performance.now();
      preparar();
      observador.observe(raiz);
      redimensionar.observe(canvas.parentElement!);
    };
    const temOcioso = typeof window.requestIdleCallback === "function"; // Safari antigo não tem
    const ocioso = temOcioso ? window.requestIdleCallback(comecar, { timeout: 1200 }) : window.setTimeout(comecar, 200);
    addEventListener("scroll", pedir, { passive: true });
    addEventListener("pointermove", mover, { passive: true });
    addEventListener("tema", preparar);
    return () => {
      if (temOcioso) window.cancelIdleCallback(ocioso); else clearTimeout(ocioso);
      cancelAnimationFrame(pedido); clearTimeout(espera);
      observador.disconnect(); redimensionar.disconnect();
      removeEventListener("scroll", pedir); removeEventListener("pointermove", mover); removeEventListener("tema", preparar);
      desenho?.destruir();
    };
  }, [historia, resumo]);

  // A tabela cobre o gráfico da própria cena: ao mudar de cena, ela fecha.
  useEffect(() => {
    caixa.current!.querySelectorAll<HTMLElement>(".passo").forEach((passo, i) => {
      if (i !== ativa) passo.querySelector("details[open]")?.removeAttribute("open");
    });
  }, [ativa]);

  return (
    <div className="historia" ref={caixa}>
      <div className="palco" aria-hidden="true">
        <canvas ref={tela2} />
        {tela && CENAS.map((cena, i) => (
          <div key={cena} className="legendas" data-ativa={i === ativa}>
            <Legendas cena={cena} tela={tela} historia={historia} resumo={resumo} passo={passo} />
          </div>
        ))}
      </div>
      {textos.map((texto, i) => (
        <section key={CENAS[i]} className={`passo ${i === 0 ? "passo-abertura" : ""}`} id={i === 0 ? "abertura" : `cena-${CENAS[i]}`}>
          {texto}
        </section>
      ))}
    </div>
  );
}

function Eixo({ area, rotulo }: { area: Area; rotulo: string }) {
  return (
    <>
      {DIAS_NO_EIXO.map((d) => (
        <span key={d} className="marca-eixo" style={{ left: area.x + posicaoDoDia(d) * area.l, top: area.y + area.a + 8 }}>{d}</span>
      ))}
      <span className="nome-eixo" style={{ left: area.x, top: area.y + area.a + 30, width: area.l }}>{rotulo}</span>
    </>
  );
}

function Legendas({ cena, tela, historia, resumo, passo }: { cena: Cena; tela: Tela; historia: Dados; resumo: Resumo; passo: number }) {
  const area = areaDoGrafico(tela);
  if (cena === "abertura")
    return (
      <p className="legenda-grao">
        <i className="grao" /> Cada grão são {numero(resumo.internacoesPorGrao * passo)} internações. <i className="grao grao-longo" /> Em verde, as que passam de 15 dias.
      </p>
    );

  if (cena === "distribuicao" || cena === "longas") {
    const coluna = area.l / 62;
    const x = (d: number) => area.x + (d + 0.43) * coluna;
    return (
      <>
        {[0, 7, 15, 30, 45, 60].map((d) => (
          <span key={d} className="marca-eixo" style={{ left: x(d), top: area.y + area.a + 8 }}>{d === 60 ? "60+" : d}</span>
        ))}
        <span className="nome-eixo" style={{ left: area.x, top: area.y + area.a + 30, width: area.l }}>Dias de permanência</span>
        {cena === "distribuicao" ? (
          <span className="anotacao" style={{ left: x(resumo.geral.mediana) + coluna * 2.2, top: area.y + area.a * 0.3 }}>
            Mediana: {dias(resumo.geral.mediana)}
          </span>
        ) : (
          <>
            <span className="corte" style={{ left: area.x + 16 * coluna, top: area.y + area.a * 0.45, height: area.a * 0.55 }} />
            <span className="anotacao forte" style={{ left: area.x + 16 * coluna + 12, top: area.y + area.a * 0.45 }}>
              Mais de 15 dias: {pct(resumo.longas[0].pct_internacoes)}
            </span>
          </>
        )}
      </>
    );
  }

  if (cena === "camadas" || cena === "peso") {
    const partes = camadas(resumo, cena === "peso" ? "pct_dias_leito" : "pct_internacoes");
    let topo = 0;
    return (
      <>
        <span className="titulo-grafico" style={{ left: area.x, top: area.y - 34 }}>
          {cena === "peso" ? "Parcela dos dias de leito" : "Parcela das internações"}
        </span>
        {partes.map((p, k) => {
          const inicio = topo;
          topo += p.pct;
          const altura = (p.pct / 100) * area.a;
          // Nas camadas finas o rótulo sobe ou desce para não encostar no vizinho.
          const y = altura > 40 ? area.y + (inicio / 100) * area.a + 10 : area.y + (inicio / 100) * area.a + (k === 1 ? -14 : 14);
          return (
            <span key={p.nome} className="etiqueta" style={{ left: area.x + 10, top: y }}>
              {p.nome}: <b>{pct(p.pct)}</b>
            </span>
          );
        })}
      </>
    );
  }

  if (cena === "idade") {
    const faixas = historia.idades.filter((f) => f.id !== null);
    const coluna = area.l / faixas.length;
    const curto = (nome: string) => {
      const faixa = nome.replace("Menos de 1 ano", "< 1").replace(" anos ou mais", "+").replace(" anos", "").replace(" a ", "–");
      return tela.estreita ? faixa.split("–")[0] : faixa; // no celular só cabe o início da faixa
    };
    return (
      <>
        {faixas.map((f, i) => (
          <span key={f.id} className="base-coluna" style={{ left: area.x + i * coluna, top: area.y + area.a + 8, width: coluna * 0.78 }}>
            {curto(f.nome!)}<b>{f.mais15 === null ? "" : pct(f.mais15, tela.estreita ? 0 : 1)}</b>
          </span>
        ))}
        <span className="nome-eixo" style={{ left: area.x, top: area.y + area.a + 54, width: area.l }}>{tela.estreita ? "Início da faixa de idade" : "Idade em anos"} e parcela que passa de 15 dias</span>
      </>
    );
  }

  const linhas = cena === "uti"
    ? [true, false].map((presente) => {
        const f = resumo.fatores.find((x) => x.fator === "Passou pela UTI" && x.presente === presente)!;
        return { nome: presente ? "Passou pela UTI" : "Não passou pela UTI", mediana: f.mediana };
      })
    : capitulosDaCena(historia, tela.estreita);
  const altura = area.a / linhas.length;
  return (
    <>
      {linhas.map((l, i) => (
        <div key={l.nome}>
          <span className="linha-nome" style={{ left: area.x, top: area.y + i * altura, width: area.l }}>
            {l.nome} <b>{dias(l.mediana)}</b>
          </span>
          <span className="mediana" style={{
            left: area.x + posicaoDoDia(l.mediana + 0.5) * area.l,
            top: area.y + i * altura + Math.min(tela.estreita ? 17 : 24, altura * 0.45),
            height: altura - Math.min(tela.estreita ? 17 : 24, altura * 0.45) - 8,
          }} />
        </div>
      ))}
      <Eixo area={area} rotulo="Dias de permanência. O traço marca a mediana." />
    </>
  );
}
