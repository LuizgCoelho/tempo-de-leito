"use client";
import { useEffect, useState } from "react";

export function Tema() {
  const [claro, setClaro] = useState<boolean | null>(null);
  useEffect(() => setClaro(document.documentElement.dataset.tema === "claro"), []);
  const alternar = () => {
    const novo = !claro;
    setClaro(novo);
    document.documentElement.dataset.tema = novo ? "claro" : "escuro";
    try { localStorage.setItem("tema", novo ? "claro" : "escuro"); } catch { /* navegação privada */ }
    window.dispatchEvent(new Event("tema"));
  };
  return (
    <button type="button" className="tema" onClick={alternar} aria-label={claro ? "Mudar para o tema escuro" : "Mudar para o tema claro"}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        {claro ? (
          <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
        ) : (
          <><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" /></>
        )}
      </svg>
    </button>
  );
}
