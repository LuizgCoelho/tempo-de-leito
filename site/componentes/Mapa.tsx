"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buscar, dias, numero, pct } from "@/lib/formato";
import type { Mapa as Dados } from "@/lib/tipos";
import { Tabela } from "./Tabela";

type Malha = { features: { properties: { codarea: string }; geometry: { type: string; coordinates: number[][][][] | number[][][] } }[] };
const L = 1000, A = 640, MARGEM = 14;
const TONS = 5;

/** Projeção simples: em uma área pequena como o RJ, basta corrigir a longitude pela latitude. */
function projetar(malha: Malha) {
  const k = Math.cos((22.3 * Math.PI) / 180);
  const poligonos = malha.features.map((f) => ({
    codigo: f.properties.codarea.slice(0, 6),
    aneis: (f.geometry.type === "MultiPolygon" ? (f.geometry.coordinates as number[][][][]).flat() : (f.geometry.coordinates as number[][][])),
  }));
  const pontos = poligonos.flatMap((p) => p.aneis.flat());
  const xs = pontos.map((p) => p[0] * k), ys = pontos.map((p) => -p[1]);
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const escala = Math.min((L - 2 * MARGEM) / (x1 - x0), (A - 2 * MARGEM) / (y1 - y0));
  const sobraX = (L - (x1 - x0) * escala) / 2, sobraY = (A - (y1 - y0) * escala) / 2;
  const ponto = (lon: number, lat: number) => [sobraX + (lon * k - x0) * escala, sobraY + (-lat - y0) * escala];
  const caminhos = poligonos.map((p) => ({
    codigo: p.codigo,
    d: p.aneis.map((anel) => "M" + anel.map(([lon, lat]) => ponto(lon, lat).map((v) => v.toFixed(1)).join(",")).join("L") + "Z").join(""),
  }));
  return { caminhos, ponto };
}

export function Mapa() {
  const caixa = useRef<HTMLDivElement>(null);
  const [dados, setDados] = useState<Dados | null>(null);
  const [malha, setMalha] = useState<Malha | null>(null);
  const [erro, setErro] = useState("");
  const [escolhido, setEscolhido] = useState("");
  const [sentido, setSentido] = useState<"saem" | "chegam">("saem");
  const [sob, setSob] = useState("");

  useEffect(() => {
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      Promise.all([buscar<Dados>("mapa"), buscar<Malha>("malha")]).then(([d, m]) => { setDados(d); setMalha(m); }).catch((e: Error) => setErro(e.message));
    }, { rootMargin: "600px" });
    o.observe(caixa.current!);
    return () => o.disconnect();
  }, []);

  const mapa = useMemo(() => (malha ? projetar(malha) : null), [malha]);
  const info = useMemo(() => {
    const m = new Map<string, { nome: string; residentes: number | null; recebidas: number | null; fora: number | null; xy: number[] }>();
    if (!dados || !mapa) return m;
    const internos = new Map(dados.fluxos.filter((f) => f.origem === f.destino).map((f) => [f.origem, f.n]));
    for (const x of dados.municipios) {
      const dentro = internos.get(x.codigo);
      m.set(x.codigo, {
        nome: x.nome, residentes: x.residentes, recebidas: x.recebidas, xy: mapa.ponto(x.longitude, x.latitude),
        fora: x.residentes && dentro !== undefined ? (100 * (x.residentes - dentro)) / x.residentes : null,
      });
    }
    return m;
  }, [dados, mapa]);

  const fluxos = useMemo(() => {
    if (!dados) return [];
    const externos = dados.fluxos.filter((f) => f.origem !== f.destino);
    if (!escolhido) return externos.slice(0, 40);
    return externos.filter((f) => (sentido === "saem" ? f.origem : f.destino) === escolhido);
  }, [dados, escolhido, sentido]);

  const maior = fluxos[0]?.n ?? 1;
  const atual = info.get(escolhido);
  const foco = info.get(sob);
  const outro = (f: Dados["fluxos"][number]) => info.get(escolhido && sentido === "chegam" ? f.origem : f.destino)?.nome ?? "";
  const tom = (v: number | null) => (v === null ? "sem" : Math.min(TONS - 1, Math.floor(v / 20)));

  return (
    <div ref={caixa} className="mapa">
      <div className="mapa-controles">
        <label>
          Município
          <select value={escolhido} onChange={(e) => setEscolhido(e.target.value)} disabled={!dados}>
            <option value="">Todo o estado: 40 maiores fluxos</option>
            {dados?.municipios.map((m) => <option key={m.codigo} value={m.codigo}>{m.nome}</option>)}
          </select>
        </label>
        <div className="alternador" role="group" aria-label="Sentido do fluxo">
          <button type="button" aria-pressed={sentido === "saem"} disabled={!escolhido} onClick={() => setSentido("saem")}>Para onde vão</button>
          <button type="button" aria-pressed={sentido === "chegam"} disabled={!escolhido} onClick={() => setSentido("chegam")}>De onde chegam</button>
        </div>
      </div>
      <div className="mapa-corpo">
        <figure>
          {erro && <p role="alert">{erro} Recarregue a página para tentar de novo.</p>}
          <svg viewBox={`0 0 ${L} ${A}`} role="img" aria-label="Mapa do estado do Rio de Janeiro com os fluxos entre município de residência e de internação. Os mesmos dados estão na lista ao lado.">
            {mapa?.caminhos.map((c) => (
              <path key={c.codigo} d={c.d} className={`municipio tom-${tom(info.get(c.codigo)?.fora ?? null)}`} data-escolhido={c.codigo === escolhido}
                onClick={() => setEscolhido(c.codigo === escolhido ? "" : c.codigo)} onPointerEnter={() => setSob(c.codigo)} onPointerLeave={() => setSob("")} />
            ))}
            <g className="fluxos">
              {[...fluxos].reverse().map((f) => {
                const [x1, y1] = info.get(f.origem)!.xy, [x2, y2] = info.get(f.destino)!.xy;
                const curva = 0.2, cx = (x1 + x2) / 2 + (y2 - y1) * curva, cy = (y1 + y2) / 2 - (x2 - x1) * curva;
                return <path key={f.origem + f.destino} d={`M${x1},${y1}Q${cx},${cy} ${x2},${y2}`} pathLength={1} strokeWidth={1 + 9 * Math.sqrt(f.n / maior)} />;
              })}
            </g>
          </svg>
          <figcaption>
            <span className="escala" aria-hidden="true">{Array.from({ length: TONS }, (_, i) => <i key={i} className={`tom-${i}`} />)}</span>
            Cor: parcela dos moradores internada fora do próprio município, de 0% a 100%. Linha mais grossa, mais internações.{" "}
            <span className="escala" aria-hidden="true"><i className="tom-sem" /></span>Parcela oculta por envolver um grupo pequeno.
            <output className="dica">{foco ? `${foco.nome}: ${foco.fora === null ? "parcela não publicada" : pct(foco.fora) + " fora"}` : ""}</output>
          </figcaption>
        </figure>
        <div className="mapa-lista" aria-live="polite">
          <h3>{atual ? atual.nome : "Maiores fluxos do estado"}</h3>
          {atual && (
            <p>
              {atual.residentes !== null && <>{numero(atual.residentes)} internações de moradores. </>}
              {atual.fora !== null && <>{pct(atual.fora)} delas em outro município. </>}
              {atual.recebidas !== null && <>Os hospitais daqui registraram {numero(atual.recebidas)} internações de moradores do estado.</>}
            </p>
          )}
          <ol>
            {fluxos.slice(0, 8).map((f) => (
              <li key={f.origem + f.destino}>
                <span>{escolhido ? outro(f) : `${info.get(f.origem)?.nome} para ${info.get(f.destino)?.nome}`}</span>
                <b>{numero(f.n)}</b>
                <i style={{ width: `${(100 * f.n) / maior}%` }} />
                <small>{numero(f.km)} km em linha reta, mediana de {dias(f.mediana)}</small>
              </li>
            ))}
          </ol>
          {dados && !fluxos.length && <p>Nenhum fluxo com 10 internações ou mais neste sentido.</p>}
        </div>
      </div>
      {dados && (
        <Tabela titulo="Ver os fluxos em tabela" colunas={["Origem", "Destino", "Internações", "Mediana (dias)", "Distância (km)"]}
          linhas={fluxos.map((f) => [info.get(f.origem)?.nome ?? "", info.get(f.destino)?.nome ?? "", numero(f.n), numero(f.mediana), numero(f.km)])} />
      )}
    </div>
  );
}
