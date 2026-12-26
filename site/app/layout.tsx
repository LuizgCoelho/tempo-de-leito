import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import "./globals.css";

const titulo = localFont({ src: "../node_modules/@fontsource/young-serif/files/young-serif-latin-400-normal.woff2", variable: "--fonte-titulo", display: "swap" });
const texto = localFont({ src: "../node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2", variable: "--fonte-texto", weight: "400 900", display: "swap" });

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const descricao = "Uma leitura das internações do SUS no Rio de Janeiro em 2025: quanto duram, o que mais as prolonga e quem ocupa os leitos por mais tempo.";

export const metadata: Metadata = {
  metadataBase: new URL("https://luizgcoelho.github.io"),
  title: "Tempo de Leito: o que mais prolonga as internações no SUS do Rio",
  description: descricao,
  authors: [{ name: "Luiz Coelho" }],
  alternates: { canonical: `${base}/` },
  icons: { icon: `${base}/icone.svg` },
  openGraph: { title: "Tempo de Leito", description: descricao, locale: "pt_BR", type: "website", images: [`${base}/capa.png`] },
};
export const viewport: Viewport = { themeColor: "#17110c", colorScheme: "dark light" };

// Aplica o tema salvo antes da primeira pintura, para a tela não piscar.
const tema = `try{document.documentElement.dataset.tema=localStorage.getItem("tema")==="claro"?"claro":"escuro"}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" data-tema="escuro" className={`${titulo.variable} ${texto.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: tema }} /></head>
      <body>{children}</body>
    </html>
  );
}
