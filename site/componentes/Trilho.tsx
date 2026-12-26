"use client";
import { useEffect, useRef, useState } from "react";
import { Tema } from "./Tema";

const SECOES = [
  ["abertura", "Início"], ["cena-distribuicao", "História"], ["resposta", "Resposta"], ["mapa", "Mapa"],
  ["explorar", "Explorar"], ["pipeline", "Pipeline"], ["metodo", "Método"], ["sobre", "Sobre"],
] as const;

/** Navegação em forma de testemunho de sondagem: cada camada é uma seção. */
export function Trilho() {
  const [ativa, setAtiva] = useState("abertura");
  const menu = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    let pedido = 0;
    const medir = () => {
      pedido = 0;
      let atual: string = SECOES[0][0];
      for (const [id] of SECOES) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top < innerHeight * 0.45) atual = id;
      }
      setAtiva(atual);
    };
    const pedir = () => { if (!pedido) pedido = requestAnimationFrame(medir); };
    medir();
    addEventListener("scroll", pedir, { passive: true });
    return () => { removeEventListener("scroll", pedir); cancelAnimationFrame(pedido); };
  }, []);

  const links = SECOES.map(([id, nome]) => (
    <a key={id} href={`#${id}`} aria-current={ativa === id ? "true" : undefined} onClick={() => menu.current?.removeAttribute("open")}>
      <span>{nome}</span>
    </a>
  ));
  return (
    <header className="topo">
      <nav className="trilho" aria-label="Seções">{links}</nav>
      <details className="menu" ref={menu}>
        <summary>Seções</summary>
        <nav aria-label="Seções, menu">{links}</nav>
      </details>
      <Tema />
    </header>
  );
}
