"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { buscar, dias, numero, pct } from "@/lib/formato";
import type { Celula, Cubo, Mapa } from "@/lib/tipos";

type Filtro = { d: number; i: number; m: string };
type Barra = { chave: string; nome: string; marcado: boolean; filtro: Partial<Filtro>; valor: number | null };
type Medida = "mediana" | "mais15" | "n";
const VAZIO: Filtro = { d: 0, i: 0, m: "0" };
const MEDIDAS: Record<Medida, { nome: string; indice: number; texto: (v: number) => string }> = {
  mediana: { nome: "Mediana de dias", indice: 5, texto: dias },
  mais15: { nome: "Mais de 15 dias", indice: 9, texto: (v) => pct(v) },
  n: { nome: "Internações", indice: 3, texto: (v) => numero(v) },
};

function lerEndereco(): { filtro: Filtro; medida: Medida } {
  const q = new URLSearchParams(location.search);
  const medida = q.get("medida") as Medida;
  return {
    filtro: { d: Number(q.get("diagnostico")) || 0, i: Number(q.get("idade")) || 0, m: q.get("municipio") ?? "0" },
    medida: medida in MEDIDAS ? medida : "mediana",
  };
}

export function Explorar() {
  const caixa = useRef<HTMLDivElement>(null);
  const [cubo, setCubo] = useState<Cubo | null>(null);
  const [nomes, setNomes] = useState<{ codigo: string; nome: string }[]>([]);
  const [filtro, setFiltro] = useState<Filtro>(VAZIO);
  const [medida, setMedida] = useState<Medida>("mediana");
  const [erro, setErro] = useState("");

  useEffect(() => {
    const inicial = lerEndereco();
    setFiltro(inicial.filtro);
    setMedida(inicial.medida);
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      o.disconnect();
      Promise.all([buscar<Cubo>("cubo"), buscar<Mapa>("mapa")])
        .then(([c, m]) => { setCubo(c); setNomes([...m.municipios, { codigo: "fora", nome: "Fora do estado do Rio" }]); })
        .catch((e: Error) => setErro(e.message));
    }, { rootMargin: "600px" });
    o.observe(caixa.current!);
    return () => o.disconnect();
  }, []);

  const mudar = (novo: Partial<Filtro>, novaMedida = medida) => {
    const f = { ...filtro, ...novo };
    setFiltro(f);
    setMedida(novaMedida);
    const q = new URLSearchParams();
    if (f.d) q.set("diagnostico", String(f.d));
    if (f.i) q.set("idade", String(f.i));
    if (f.m !== "0") q.set("municipio", f.m);
    if (novaMedida !== "mediana") q.set("medida", novaMedida);
    history.replaceState(null, "", `${location.pathname}${q.size ? `?${q}` : ""}#explorar`);
  };

  const indice = useMemo(() => new Map(cubo?.celulas.map((c) => [`${c[0]}|${c[1]}|${c[2]}`, c])), [cubo]);
  const celula = (f: Filtro): Celula | undefined => indice.get(`${f.d}|${f.i}|${f.m}`);
  const atual = celula(filtro), geral = celula(VAZIO);
  const { indice: coluna, texto } = MEDIDAS[medida];

  // Cada barra troca só a própria dimensão: as outras escolhas continuam valendo.
  const barra = (chave: string, nome: string, marcado: boolean, aqui: Partial<Filtro>, limpo: Partial<Filtro>): Barra => ({
    chave, nome, marcado, filtro: marcado ? limpo : aqui,
    valor: (celula({ ...filtro, ...aqui })?.[coluna] ?? null) as number | null,
  });
  const ordenar = (lista: Barra[]) => lista.sort((a, b) => (b.valor ?? -1) - (a.valor ?? -1));
  const listaD = ordenar(cubo?.capitulos.map((c) => barra(`${c.id}`, c.nome, filtro.d === c.id, { d: c.id }, { d: 0 })) ?? []);
  const listaI = cubo?.faixas.map((f) => barra(`${f.id}`, f.nome, filtro.i === f.id, { i: f.id }, { i: 0 })) ?? [];
  const listaM = ordenar(nomes.map((n) => barra(n.codigo, n.nome, filtro.m === n.codigo, { m: n.codigo }, { m: "0" })));

  const grafico = (titulo: string, lista: Barra[], classe = "") => {
    const maior = Math.max(...lista.map((x) => x.valor ?? 0), 1);
    return (
      <section className={`barras ${classe}`} aria-label={`${MEDIDAS[medida].nome} por ${titulo.toLowerCase()}`}>
        <h3>{titulo}</h3>
        <ul>
          {lista.map((x) => (
            <li key={x.chave}>
              <button type="button" aria-pressed={x.marcado} disabled={x.valor === null && !x.marcado} onClick={() => mudar(x.filtro)}>
                <span>{x.nome}</span><b>{x.valor === null ? "menos de 10" : texto(x.valor)}</b>
                <i style={{ width: `${(100 * (x.valor ?? 0)) / maior}%` }} />
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  };

  const teto = Math.max(atual?.[7] ?? 0, geral?.[7] ?? 0, 1) * 1.08;
  const faixa = (c: Celula, nome: string, classe: string) => (
    <div className={`faixa ${classe}`}>
      <span>{nome}</span>
      <div>
        <i style={{ left: `${(100 * c[4]) / teto}%`, width: `${(100 * (c[7] - c[4])) / teto}%` }} />
        <em style={{ left: `${(100 * c[4]) / teto}%`, width: `${(100 * (c[6] - c[4])) / teto}%` }} />
        <strong style={{ left: `${(100 * c[5]) / teto}%` }} />
      </div>
      <small>Metade até {dias(c[5])}. Três quartos até {dias(c[6])}. Nove em dez até {dias(c[7])}.</small>
    </div>
  );

  return (
    <div ref={caixa} className="explorar">
      <div className="filtros">
        <label>Diagnóstico
          <select value={filtro.d} disabled={!cubo} onChange={(e) => mudar({ d: Number(e.target.value) })}>
            <option value={0}>Todos</option>
            {cubo?.capitulos.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </label>
        <label>Idade
          <select value={filtro.i} disabled={!cubo} onChange={(e) => mudar({ i: Number(e.target.value) })}>
            <option value={0}>Todas</option>
            {cubo?.faixas.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </label>
        <label>Município de residência
          <select value={filtro.m} disabled={!cubo} onChange={(e) => mudar({ m: e.target.value })}>
            <option value="0">Todos</option>
            {nomes.map((n) => <option key={n.codigo} value={n.codigo}>{n.nome}</option>)}
          </select>
        </label>
        <button type="button" className="limpar" onClick={() => mudar(VAZIO)} disabled={!filtro.d && !filtro.i && filtro.m === "0"}>Limpar filtros</button>
      </div>
      {erro && <p role="alert">{erro} Recarregue a página para tentar de novo.</p>}
      <div className="recorte" aria-live="polite">
        {atual ? (
          <>
            <p className="recorte-numeros">
              <span><b>{numero(atual[3])}</b> internações</span>
              <span><b>{dias(atual[5])}</b> de mediana</span>
              <span><b>{atual[9] === null ? "menos de 10" : pct(atual[9])}</b> {atual[9] === null ? "internações acima de 15 dias" : "passam de 15 dias"}</span>
              <span><b>{numero(atual[8])}</b> dias de leito</span>
            </p>
            {faixa(atual, "Seu recorte", "recorte-atual")}
            {geral && atual !== geral && faixa(geral, "Todas as internações", "")}
          </>
        ) : (
          cubo && <p>Este recorte tem menos de 10 internações, ou permitiria deduzir um grupo assim. Por proteção, o número não é publicado. Amplie um dos filtros.</p>
        )}
      </div>
      <div className="alternador" role="group" aria-label="Medida mostrada nas barras">
        {(Object.keys(MEDIDAS) as Medida[]).map((k) => (
          <button key={k} type="button" aria-pressed={medida === k} onClick={() => mudar({}, k)}>{MEDIDAS[k].nome}</button>
        ))}
      </div>
      <div className="graficos" data-pronto={!!cubo}>
        {grafico("Diagnóstico", listaD)}
        {grafico("Idade", listaI)}
        {grafico("Município de residência", listaM, "barras-longas")}
      </div>
    </div>
  );
}
