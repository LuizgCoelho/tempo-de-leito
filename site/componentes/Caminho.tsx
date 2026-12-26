"use client";
import { useRef, useState, type KeyboardEvent } from "react";
import { data, numero } from "@/lib/formato";
import type { DadosPipeline } from "@/lib/tipos";

export function Caminho({ dados }: { dados: DadosPipeline }) {
  const [ativo, setAtivo] = useState(2);
  const abas = useRef<(HTMLButtonElement | null)[]>([]);
  const linhas = (nome: string) => dados.etapas.find((e) => e.nome === nome)!;
  const arquivos = linhas("Arquivos do DATASUS"), raw = linhas("raw"), fato = linhas("marts.fato_internacao"), analise = linhas("marts.internacao_analisada");
  const publicado = dados.cargas.map((c) => c.publicadoEm).sort().at(-1)!;

  const etapas = [
    { nome: "DATASUS", total: `${dados.cargas.length} arquivos`, trecho: "carga",
      texto: `Um arquivo por mês, baixado do FTP público com nova tentativa em caso de falha. São ${numero(arquivos.linhas)} linhas; a publicação mais recente é de ${data(publicado)}.` },
    { nome: "raw", total: `${numero(raw.linhas)} linhas`, trecho: "carga",
      texto: `Os dados entram como texto, com o arquivo de origem e a data da carga. ${raw.explicacao} Recarregar um mês substitui o anterior, sem duplicar.` },
    { nome: "staging", total: `${numero(raw.linhas)} linhas`, trecho: "staging",
      texto: "Aqui as datas viram datas, os códigos viram nomes e a idade passa a depender da sua unidade de medida." },
    { nome: "marts", total: `${numero(fato.linhas)} internações`, trecho: "fato",
      texto: `Modelo dimensional: um fato e seis dimensões. ${fato.explicacao}` },
    { nome: "Respostas", total: `${numero(analise.linhas)} internações`, trecho: "resposta",
      texto: `Cada pergunta tem sua consulta. ${analise.explicacao}` },
    { nome: "JSON", total: "Só agregados", trecho: "protecao",
      texto: "Grupos com menos de 10 internações são escondidos, e também os que permitiriam descobri-los por subtração. O site só lê esses arquivos; o banco não fica exposto." },
  ];
  const e = etapas[ativo], trecho = dados.trechos[e.trecho];

  const teclado = (ev: KeyboardEvent) => {
    const passo = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!passo) return;
    ev.preventDefault();
    const novo = (ativo + passo + etapas.length) % etapas.length;
    setAtivo(novo);
    abas.current[novo]?.focus();
  };

  return (
    <div className="caminho">
      <div className="testemunho" role="tablist" aria-label="Etapas do pipeline" aria-orientation="vertical" onKeyDown={teclado}>
        {etapas.map((x, i) => (
          <button key={x.nome} ref={(el) => { abas.current[i] = el; }} type="button" role="tab" id={`aba-${i}`} aria-controls="painel-etapa"
            aria-selected={i === ativo} tabIndex={i === ativo ? 0 : -1} onClick={() => setAtivo(i)}>
            <strong>{x.nome}</strong><span>{x.total}</span>
          </button>
        ))}
      </div>
      <div className="painel-etapa" role="tabpanel" id="painel-etapa" aria-labelledby={`aba-${ativo}`}>
        <p>{e.texto}</p>
        <p className="arquivo">{trecho.arquivo}</p>
        <pre tabIndex={0} aria-label={`Código de ${trecho.arquivo}`}><code>{trecho.codigo}</code></pre>
      </div>
      <p className="testes"><b>{dados.testes.aprovados} de {dados.testes.total}</b> testes do dbt aprovados na última execução: chaves únicas, nulos, relacionamentos, valores válidos e totais.</p>
      <details className="tabela exemplo">
        <summary>Ver um teste: nenhum registro se perde entre a carga e o fato</summary>
        <pre className="curto" tabIndex={0} aria-label={`Código de ${dados.trechos.teste.arquivo}`}><code>{dados.trechos.teste.codigo}</code></pre>
      </details>
    </div>
  );
}
