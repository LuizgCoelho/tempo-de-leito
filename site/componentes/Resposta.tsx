import { dias, numero, pct } from "@/lib/formato";
import { rotulo } from "@/lib/rotulos";
import type { Historia, Resumo } from "@/lib/tipos";
import { Tabela } from "./Tabela";

const FRASES: Record<string, [string, string]> = {
  "Passou pela UTI": ["Passou pela UTI", "Não passou"],
  "Infecção como diagnóstico": ["Infecção como diagnóstico", "Outros diagnósticos"],
  "Transtorno mental como diagnóstico": ["Transtorno mental como diagnóstico", "Outros diagnósticos"],
  "60 anos ou mais": ["60 anos ou mais", "Menos de 60 anos"],
  "Entrada por urgência": ["Entrada por urgência", "Outras entradas"],
  "Internação fora do município onde mora": ["Internação fora do município onde mora", "No próprio município"],
};
const MINIMO_GRUPO = 1000;

export function Resposta({ resumo, historia }: { resumo: Resumo; historia: Historia }) {
  const pares = [...new Set(resumo.fatores.map((f) => f.fator))]
    .map((fator) => ({
      fator,
      com: resumo.fatores.find((f) => f.fator === fator && f.presente)!,
      sem: resumo.fatores.find((f) => f.fator === fator && !f.presente)!,
    }))
    .sort((a, b) => b.com.mais15! - b.sem.mais15! - (a.com.mais15! - a.sem.mais15!));
  const teto = Math.max(...resumo.fatores.map((f) => f.mais15!)) * 1.12;
  const x = (v: number) => `${(100 * v) / teto}%`;

  const grupos = historia.diagnosticos.filter((d) => d.nivel === "grupo" && d.n >= MINIMO_GRUPO);
  const porMediana = [...grupos].sort((a, b) => b.mediana - a.mediana || b.mais15! - a.mais15!).slice(0, 8);
  const porLeito = [...grupos].sort((a, b) => b.diasLeito - a.diasLeito).slice(0, 8);
  const lista = (itens: typeof grupos, valor: (d: (typeof grupos)[number]) => number, texto: (d: (typeof grupos)[number]) => string) => (
    <ol className="ranque">
      {itens.map((d) => (
        <li key={d.nome}>
          <span>{rotulo(d.nome)}</span><b>{texto(d)}</b>
          <i style={{ width: `${(100 * valor(d)) / valor(itens[0])}%` }} />
        </li>
      ))}
    </ol>
  );
  const a = resumo.deslocamentoAjustado;

  return (
    <>
      <div className="fatores" role="img" aria-label="Parcela das internações com mais de 15 dias, com e sem cada característica. Os valores estão na tabela abaixo.">
        {pares.map(({ fator, com, sem }) => (
          <div key={fator} className="fator">
            <p>{FRASES[fator]?.[0] ?? fator}<small>{FRASES[fator]?.[1]}</small></p>
            <div className="regua">
              <i style={{ left: x(Math.min(com.mais15!, sem.mais15!)), width: x(Math.abs(com.mais15! - sem.mais15!)) }} />
              <span className="ponto sem" style={{ left: x(sem.mais15!) }} data-lado={sem.mais15! <= com.mais15! ? "e" : "d"}><b>{pct(sem.mais15!)}</b></span>
              <span className="ponto com" style={{ left: x(com.mais15!) }} data-lado={sem.mais15! <= com.mais15! ? "d" : "e"}><b>{pct(com.mais15!)}</b></span>
            </div>
          </div>
        ))}
      </div>
      <p className="nota">
        Parcela que passa de 15 dias. Em verde, com a característica; em ocre, sem ela. As características se sobrepõem: uma internação por infecção também pode ter passado pela UTI.
      </p>
      <Tabela titulo="Ver os fatores em tabela" colunas={["Característica", "Internações", "Mediana (dias)", "Mais de 15 dias", "Mais de 30 dias"]}
        linhas={pares.flatMap(({ fator, com, sem }) => [com, sem].map((f, i) => [
          i ? `${FRASES[fator]?.[1]} (${fator.toLowerCase()}: não)` : fator, numero(f.n), numero(f.mediana), pct(f.mais15!), pct(f.mais30!)]))} />

      <div className="dupla">
        <div>
          <h3>Duram mais</h3>
          <p>Grupos de diagnóstico com a maior mediana de permanência.</p>
          {lista(porMediana, (d) => d.mediana, (d) => dias(d.mediana))}
        </div>
        <div>
          <h3>Ocupam mais leitos</h3>
          <p>Grupos que somam mais dias de leito, por durarem mais ou por serem comuns.</p>
          {lista(porLeito, (d) => d.diasLeito, (d) => numero(d.diasLeito))}
        </div>
      </div>
      <p className="nota">Só grupos da CID-10 com {numero(MINIMO_GRUPO)} internações ou mais.</p>

      <div className="achado">
        <h3>Viajar para se internar quase não muda a duração</h3>
        <p>
          Entre moradores do estado, {pct(a.pct_mais_15_fora)} das internações fora do município passam de 15 dias, contra {pct(a.pct_mais_15_dentro)} das feitas no próprio município.
          Com a mesma mistura de diagnóstico e idade, a segunda taxa seria {pct(a.pct_mais_15_dentro_com_perfil_de_fora)}: parte da diferença é perfil, não distância.
        </p>
        <Tabela titulo="Ver a permanência por distância" colunas={["Deslocamento", "Internações", "Mediana (dias)", "90% saem até (dias)", "Mais de 15 dias"]}
          linhas={historia.deslocamento.map((d) => [d.nome, numero(d.n), numero(d.mediana), numero(d.p90), pct(d.mais15!)])} />
      </div>
    </>
  );
}
