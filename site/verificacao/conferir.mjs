// Abre o site pronto em celular e computador, nos dois temas, e confere o que costuma quebrar.
// Uso: npm run build && npm run conferir   (capturas em verificacao/capturas)
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { servir } from "./servidor.mjs";

const pasta = new URL("./capturas/", import.meta.url).pathname.slice(process.platform === "win32" ? 1 : 0);
mkdirSync(pasta, { recursive: true });
const axe = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
// Com SITE=https://... confere a página publicada em vez do build local.
const { url, fechar } = process.env.SITE ? { url: process.env.SITE, fechar() {} } : await servir(4180);
const navegador = await chromium.launch(process.env.SEM_WEBGL ? { args: ["--disable-gpu", "--disable-software-rasterizer", "--disable-3d-apis"] } : {});
const problemas = [];
const anotar = (onde, texto) => problemas.push(`${onde}: ${texto}`);

async function visitar({ nome, largura, altura, tema, celular }) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, isMobile: celular, hasTouch: celular, deviceScaleFactor: 1 });
  await contexto.addInitScript((t) => localStorage.setItem("tema", t), tema);
  const p = await contexto.newPage();
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && !/GPU stall|swiftshader/i.test(m.text()) && anotar(nome, `console: ${m.text()}`));
  p.on("pageerror", (e) => anotar(nome, `erro: ${e.message}`));
  p.on("response", (r) => r.status() >= 400 && anotar(nome, `${r.status()} ${r.url()}`));
  await p.goto(url);
  await p.waitForTimeout(4200);
  if (!process.env.SEM_WEBGL && !(await p.evaluate(() => document.querySelector(".palco canvas").getContext("webgl2")))) anotar(nome, "a cena não está usando WebGL");
  await p.screenshot({ path: `${pasta}${nome}-0.png` });
  const passo = await p.evaluate(() => { const s = document.querySelectorAll(".passo"); return s[1].offsetTop - s[0].offsetTop; });
  const rolarPara = (i) => p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), passo * i + 10);
  await rolarPara(5);
  await p.waitForTimeout(500);
  const cena = p.locator(".passo").nth(5);
  await cena.locator("summary").click();
  const tabela = await cena.locator(".rolavel").boundingBox(), titulo = await cena.locator("h2").boundingBox();
  const cobre = tabela.x < titulo.x + titulo.width && tabela.y < titulo.y + titulo.height && titulo.y < tabela.y + tabela.height;
  if (tabela.y < 0 || tabela.y + tabela.height > altura || tabela.x + tabela.width > largura || cobre) anotar(nome, "a tabela da história sai da tela ou cobre o título");
  await p.screenshot({ path: `${pasta}${nome}-tabela.png` });
  await rolarPara(6);
  await p.waitForTimeout(500);
  if (await cena.locator("details").getAttribute("open") !== null) anotar(nome, "a tabela não fechou ao trocar de cena");
  for (let i = 1; i < 8; i++) {
    await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), passo * i + 10);
    await p.waitForTimeout(650);
    await p.screenshot({ path: `${pasta}${nome}-${i}.png` });
  }
  // Sem a cena 3D na tela, as capturas dos blocos ficam rápidas mesmo sem placa de vídeo.
  await p.addStyleTag({ content: "html{scroll-behavior:auto!important}.historia{display:none}.topo,.pular{visibility:hidden}" });
  for (const id of ["resposta", "mapa", "explorar", "pipeline", "metodo", "sobre"]) {
    await p.evaluate((x) => document.getElementById(x).scrollIntoView({ behavior: "instant" }), id);
    await p.waitForTimeout(id === "mapa" || id === "explorar" ? 1500 : 250);
    const clip = await p.evaluate((x) => { const r = document.getElementById(x).getBoundingClientRect(); return { x: 0, y: r.top + scrollY, width: innerWidth, height: r.height }; }, id);
    await p.screenshot({ path: `${pasta}${nome}-${id}.png`, clip, fullPage: true });
  }
  await p.addStyleTag({ content: ".historia{display:block!important}.topo,.pular{visibility:visible!important}" });
  const sobra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (sobra > 0) anotar(nome, `rolagem horizontal de ${sobra}px`);
  if (/paciente/i.test(await p.evaluate(() => document.body.innerText))) anotar(nome, "a palavra 'paciente' aparece na página");
  await p.evaluate(axe);
  const { violations } = await p.evaluate(() => window.axe.run(document, { resultTypes: ["violations"] }));
  for (const v of violations) anotar(nome, `axe ${v.id} (${v.impact}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
  await contexto.close();
}

async function interagir() {
  const contexto = await navegador.newContext({ viewport: { width: 1366, height: 768 }, reducedMotion: "reduce" });
  const p = await contexto.newPage();
  p.on("pageerror", (e) => anotar("interação", e.message));
  const espero = (certo, texto) => certo || anotar("interação", texto);
  await p.goto(url);
  await p.waitForTimeout(1200);

  await p.keyboard.press("Tab");
  espero(await p.evaluate(() => document.activeElement.classList.contains("pular")), "o primeiro Tab não chega ao atalho de pular");
  await p.click(".tema");
  await p.reload();
  espero((await p.evaluate(() => document.documentElement.dataset.tema)) === "claro", "o tema não ficou salvo");

  await p.goto(`${url}?idade=8&medida=mais15#explorar`);
  await p.waitForFunction(() => document.querySelector(".graficos")?.dataset.pronto === "true", null, { timeout: 8000 }).catch(() => anotar("interação", "a exploração não carregou"));
  espero((await p.locator(".filtros select").nth(1).inputValue()) === "8", "o filtro de idade não veio da URL");
  await p.locator(".barras").first().locator("button").first().click();
  espero(/diagnostico=\d+/.test(p.url()) && /idade=8/.test(p.url()), `a URL não guardou o filtro: ${p.url()}`);
  const cubo = JSON.parse(readFileSync(new URL("../out/dados/cubo.json", import.meta.url), "utf8"));
  const q = new URL(p.url()).searchParams;
  const celula = cubo.celulas.find((c) => c[0] === +q.get("diagnostico") && c[1] === 8 && c[2] === "0");
  espero((await p.locator(".recorte-numeros b").first().innerText()) === celula[3].toLocaleString("pt-BR"), "o total do recorte não bate com o JSON");

  await p.locator("#mapa").scrollIntoViewIfNeeded();
  await p.waitForSelector(".municipio");
  espero((await p.locator(".municipio").count()) === 92, "o mapa não tem 92 municípios");
  await p.locator(".mapa select").selectOption({ label: "Niterói" });
  espero((await p.locator(".mapa-lista h3").innerText()) === "Niterói", "o mapa não respondeu à escolha");
  await p.locator('[role="tab"][aria-selected="true"]').focus();
  await p.keyboard.press("ArrowDown");
  espero((await p.locator('[role="tab"][aria-selected="true"]').innerText()).startsWith("marts"), "as setas não trocam a etapa do pipeline");
  await contexto.close();
}

const visitas = [
  { nome: "pc-escuro", largura: 1440, altura: 810, tema: "escuro" }, { nome: "pc-claro", largura: 1440, altura: 810, tema: "claro" },
  { nome: "note-escuro", largura: 1366, altura: 768, tema: "escuro" }, { nome: "mini-claro", largura: 360, altura: 640, tema: "claro", celular: true },
  { nome: "cel-escuro", largura: 390, altura: 844, tema: "escuro", celular: true }, { nome: "cel-claro", largura: 390, altura: 844, tema: "claro", celular: true },
];
await Promise.all([...visitas.map(visitar), interagir()].map((x) => x.catch((e) => anotar("falha", e.message))));
await navegador.close();
fechar();
console.log(problemas.length ? problemas.join("\n") : "Tudo certo.");
process.exit(problemas.length ? 1 : 0);
