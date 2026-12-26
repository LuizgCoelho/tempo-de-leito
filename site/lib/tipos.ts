// Formato dos JSONs gerados por pipeline/exportar.py.
export type Medidas = {
  n: number; p25: number; mediana: number; p75: number; p90: number;
  diasLeito: number; mais15: number | null; mais30: number | null;
};
export type Resumo = {
  geradoEm: string; fonte: string;
  periodo: { arquivos: number; publicado_em: string; inicio: string; fim: string };
  internacoesPorGrao: number; minimoPublicado: number;
  geral: { internacoes: number; dias_leito: number; mediana: number; p90: number; media: number };
  longas: { corte_dias: number; internacoes: number; pct_internacoes: number; dias_leito: number; pct_dias_leito: number }[];
  fatores: ({ fator: string; presente: boolean } & Medidas)[];
  deslocamentoAjustado: { pct_mais_15_dentro: number; pct_mais_15_fora: number; pct_mais_15_dentro_com_perfil_de_fora: number };
};
export type Historia = {
  distribuicao: { dias: number; n: number; diasLeito: number; acumulado: number }[];
  diagnosticos: ({ nivel: "capitulo" | "grupo"; codigo: number; nome: string; capitulo: string } & Medidas)[];
  idades: ({ id: number | null; nome: string | null; aPartirDe60: boolean } & Medidas)[];
  deslocamento: ({ nome: string; km: number } & Medidas)[];
  /** [capítulo, faixa etária, usou UTI, classe de permanência, quantidade de grãos] */
  graos: [number, number, number, number, number][];
};
export type Mapa = {
  municipios: { codigo: string; nome: string; latitude: number; longitude: number; residentes: number | null; recebidas: number | null }[];
  fluxos: { origem: string; destino: string; km: number; n: number; mediana: number }[];
};
export type Celula = [number, number, string, number, number, number, number, number, number, number | null, number | null];
export type Cubo = {
  capitulos: { id: number; nome: string }[]; faixas: { id: number; nome: string }[]; celulas: Celula[];
};
export type DadosPipeline = {
  etapas: { nome: string; linhas: number; explicacao: string }[];
  cargas: { arquivo: string; lidas: number; carregadas: number; rejeitadas: number; publicadoEm: string }[];
  testes: { total: number; aprovados: number };
  trechos: Record<string, { arquivo: string; codigo: string }>;
};
