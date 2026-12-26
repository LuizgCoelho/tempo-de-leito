// A tabela oficial abrevia os nomes dos grupos da CID-10. Aqui ficam só os que o site mostra, por extenso.
const LEGIVEL: Record<string, string> = {
  "Doença pelo vírus da imunodeficiência humana [HIV]": "Doença pelo HIV",
  "Transt relac com a duração gestação e cresc fetal": "Duração da gestação e crescimento fetal",
  "Infecções de transmissão predominantemente sexual": "Infecções de transmissão sexual",
  "Transt respirat e cardiovasc específ per perinatal": "Respiratórios e cardíacos do recém-nascido",
  "Neopl malig tecido linfát hematopoét e correlato": "Cânceres do sangue e do sistema linfático",
  "Neoplasias malignas dos órgãos digestivos": "Cânceres do aparelho digestivo",
  "Outros transtornos do sistema nervoso": "Outros transtornos do sistema nervoso",
  "Influenza [gripe] e pneumonia": "Gripe e pneumonia",
  "Transt vesícula biliar, vias biliares e pâncreas": "Vesícula, vias biliares e pâncreas",
};
export const rotulo = (nome: string) => LEGIVEL[nome] ?? nome;
