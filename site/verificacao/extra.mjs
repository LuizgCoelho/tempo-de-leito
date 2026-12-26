// Capa do compartilhamento, imagem do README e os modos especiais: sem WebGL e com movimento reduzido.
import { chromium } from "playwright";
import { servir } from "./servidor.mjs";
const { url, fechar } = await servir(4181);
const erros = [];
const tirar = async ({ args = [], opcoes, espera = 4500, cena = 0, saida }) => {
  const n = await chromium.launch({ args });
  const p = await (await n.newContext(opcoes)).newPage();
  p.on("pageerror", (e) => erros.push(`${saida}: ${e.message}`));
  await p.goto(url);
  await p.waitForTimeout(espera);
  if (cena) {
    await p.evaluate((i) => { const s = document.querySelectorAll(".passo"); scrollTo({ top: (s[1].offsetTop - s[0].offsetTop) * i + 10, behavior: "instant" }); }, cena);
    await p.waitForTimeout(900);
  }
  await p.screenshot({ path: saida });
  await n.close();
};
const pc = { viewport: { width: 1440, height: 810 } };
await Promise.all([
  tirar({ opcoes: { viewport: { width: 1200, height: 630 } }, saida: "public/capa.png" }),
  tirar({ opcoes: pc, saida: "../docs/imagens/abertura.png" }),
  tirar({ opcoes: pc, cena: 4, saida: "../docs/imagens/dias-de-leito.png" }),
  tirar({ opcoes: { ...pc, reducedMotion: "reduce" }, espera: 1500, cena: 6, saida: "verificacao/capturas/calmo-6.png" }),
  tirar({ args: ["--disable-3d-apis"], opcoes: pc, cena: 4, saida: "verificacao/capturas/semwebgl-4.png" }),
]);
fechar();
console.log(erros.join("\n") || "Extras sem erros.");
