"""Confere os JSONs publicados: nada com menos de 10 internações pode sair."""

import json
from pathlib import Path

from pipeline.protecao import MINIMO

DADOS = Path(__file__).parent.parent / "site/public/dados"


def _ler(nome: str) -> dict:
    return json.loads((DADOS / f"{nome}.json").read_text(encoding="utf-8"))


def test_nenhum_grupo_pequeno_publicado():
    historia, mapa, cubo = _ler("historia"), _ler("mapa"), _ler("cubo")
    contagens = [c[3] for c in cubo["celulas"]]
    contagens += [f["n"] for f in mapa["fluxos"]]
    contagens += [m[c] for m in mapa["municipios"] for c in ("residentes", "recebidas") if m[c] is not None]
    for parte in ("distribuicao", "diagnosticos", "idades", "deslocamento"):
        contagens += [item["n"] for item in historia[parte]]
    assert min(contagens) >= MINIMO


def test_percentual_nao_revela_grupo_pequeno():
    """Percentual vezes total daria a contagem de longas: ela também precisa respeitar o mínimo."""
    for celula in _ler("cubo")["celulas"]:
        n, mais15, mais30 = celula[3], celula[9], celula[10]
        for pct in (mais15, mais30):
            if pct is not None:
                # O percentual tem uma casa decimal, daí a folga do arredondamento.
                assert (pct + 0.05) * n / 100 >= MINIMO, celula


def test_filtros_do_cubo_nao_permitem_subtracao():
    """Em cada soma de uma dimensão, ou nada falta, ou faltam pelo menos 10 internações."""
    celulas = {tuple(c[:3]): c[3] for c in _ler("cubo")["celulas"]}
    for posicao, tudo in ((0, 0), (1, 0), (2, "0")):
        somas: dict[tuple, int] = {}
        for chave, n in celulas.items():
            if chave[posicao] != tudo:
                pai = (*chave[:posicao], tudo, *chave[posicao + 1 :])
                somas[pai] = somas.get(pai, 0) + n
        for pai, soma in somas.items():
            if pai in celulas:
                falta = celulas[pai] - soma
                assert falta == 0 or falta >= MINIMO, (pai, falta)
