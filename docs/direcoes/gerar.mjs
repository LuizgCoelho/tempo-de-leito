// Gera as três telas de exemplo com números reais: node docs/direcoes/gerar.mjs (a partir da pasta site/)
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const raiz = new URL("../../", import.meta.url);
const ler = (n) => JSON.parse(readFileSync(new URL(`site/public/dados/${n}.json`, raiz), "utf8"));
const { geral, longas } = ler("resumo");
const { distribuicao } = ler("historia");
const nf = (v, d = 0) => v.toLocaleString("pt-BR", { minimumFractionDigits: d, maximumFractionDigits: d });
let s = 3;
const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
const L = longas[0];
const total = nf(geral.internacoes), pI = nf(L.pct_internacoes, 1) + "%", pD = nf(L.pct_dias_leito, 1) + "%", med = nf(geral.mediana);

const graos = Array.from({ length: 5200 }, () => {
  const z = r() ** 0.7, x = r() * 1500 - 30;
  const y = 520 + 260 * (1 - z) + 34 * Math.sin(x / 190 + z * 5) + 16 * Math.sin(x / 71 - z * 9);
  const cor = r() < 0.085 ? "#a9d98a" : ["#96683c", "#b98a57", "#6f4c2c", "#d0a878"][Math.floor(r() * 4)];
  return `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${(0.7 + 1.7 * (1 - z)).toFixed(1)}" fill="${cor}"/>`;
}).join("");
const curvas = Array.from({ length: 26 }, (_, i) => {
  const a = 30 + i * 21;
  const p = Array.from({ length: 73 }, (_, k) => {
    const t = (k / 72) * 2 * Math.PI, q = a * (1 + 0.18 * Math.sin(3 * t + i / 7) + 0.1 * Math.cos(5 * t - i / 5));
    return `${(1010 + 1.35 * q * Math.cos(t)).toFixed(0)},${(430 + 0.85 * q * Math.sin(t)).toFixed(0)}`;
  });
  return `<polyline points="${p.join(" ")}" fill="none" stroke="${i < 3 ? "#e0a23b" : "#4f8580"}" stroke-width="${i % 5 ? 1 : 2}"/>`;
}).join("");
const maior = Math.max(...distribuicao.map((d) => d.n));
const barras = distribuicao.map((d, i) => `<rect x="${i * 21}" y="${230 - (d.n / maior) * 225}" width="15" height="${(d.n / maior) * 225}" fill="${d.dias > 15 ? "#d4573a" : "#77706a"}"/>`).join("");

const base = (css, corpo) => `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}body{width:1440px;height:810px;overflow:hidden;position:relative}svg{position:absolute;left:0;top:0}${css}</style><body>${corpo}`;
const telas = {
  "a-sedimento": base(`@font-face{font-family:YS;src:url(../../site/node_modules/@fontsource/young-serif/files/young-serif-latin-400-normal.woff2)}
@font-face{font-family:SG;font-weight:400 900;src:url(../../site/node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2)}
body{background:#17110c;color:#efe5d3;font:20px/1.5 SG}h1{position:absolute;left:96px;top:92px;width:900px;font:400 76px/1.04 YS}p{position:absolute;left:96px;top:356px;width:560px;color:#b8a88f}`,
    `<svg width="1440" height="810">${graos}</svg><h1>O que mais prolonga as internações no SUS do Rio?</h1><p>${total} internações. ${pI} passam de 15 dias e ocupam ${pD} dos dias de leito.</p>`),
  "b-relevo": base(`body{background:#0c2322;color:#dfe9e1;font:20px/1.45 "Bahnschrift","Arial Narrow",sans-serif;font-stretch:75%}h1{position:absolute;left:72px;top:84px;width:560px;font-size:96px;line-height:.92;font-weight:600}p{position:absolute;left:72px;bottom:84px;width:430px;color:#9fbdb4}b{position:absolute;left:955px;top:402px;font-size:58px;color:#e0a23b}`,
    `<svg width="1440" height="810">${curvas}</svg><h1>O relevo das internações longas</h1><b>${pD}</b><p>Cada curva é uma cota de permanência. No pico, ${pI} das ${total} internações: as que passam de 15 dias.</p>`),
  "c-arquivo": base(`body{background:#1d1c1b;color:#ebe8e3;font:17px/1.5 Consolas,monospace}strong{position:absolute;left:52px;top:4px;font:700 400px/1 Consolas;letter-spacing:-30px}h1{position:absolute;left:940px;top:112px;width:430px;font:400 30px/1.3 Consolas}p{position:absolute;left:940px;top:330px;width:420px;color:#aaa49c}svg{left:68px;top:520px}`,
    `<strong>${nf(L.pct_dias_leito)}%</strong><h1>dos dias de leito ficam com ${pI} das internações</h1><p>SUS do Rio de Janeiro, 2025. ${total} internações. Metade termina em até ${med} dias.</p><svg width="1310" height="235">${barras}</svg>`),
};
const require = createRequire(new URL("site/package.json", raiz));
const { chromium } = require("playwright");
const navegador = await chromium.launch();
const pagina = await navegador.newPage({ viewport: { width: 1440, height: 810 } });
for (const [nome, html] of Object.entries(telas)) {
  const arquivo = new URL(`docs/direcoes/${nome}.html`, raiz);
  writeFileSync(arquivo, html);
  await pagina.goto(arquivo.href);
  await pagina.screenshot({ path: new URL(`docs/direcoes/${nome}.png`, raiz).pathname.slice(1) });
}
await navegador.close();
