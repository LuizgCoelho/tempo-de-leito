export const numero = (v: number, casas = 0) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const pct = (v: number, casas = 1) => `${numero(v, casas)}%`;
/** Mediana e percentis: só mostra decimal quando existe. */
export const dias = (v: number) => {
  const texto = v.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
  return `${texto} ${v === 1 ? "dia" : "dias"}`;
};
export const data = (iso: string) => iso.split("-").reverse().join("/");
export const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const buscar = async <T,>(nome: string): Promise<T> => {
  const resposta = await fetch(`${base}/dados/${nome}.json`);
  if (!resposta.ok) throw new Error(`Não foi possível carregar ${nome}.json (${resposta.status}).`);
  return resposta.json();
};
