/** Alternativa em texto para qualquer gráfico. */
export function Tabela({ titulo, colunas, linhas }: { titulo: string; colunas: string[]; linhas: (string | number)[][] }) {
  return (
    <details className="tabela">
      <summary>{titulo}</summary>
      <div className="rolavel" tabIndex={0} role="region" aria-label={titulo}>
        <table>
          <thead><tr>{colunas.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
          <tbody>
            {linhas.map((l, i) => (
              <tr key={i}>{l.map((v, j) => (j === 0 ? <th key={j} scope="row">{v}</th> : <td key={j}>{v}</td>))}</tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}
