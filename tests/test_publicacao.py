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
    historia = _ler("historia")
    medidas = [(c[3], c[9], c[10]) for c in _ler("cubo")["celulas"]]
    for parte in ("diagnosticos", "idades", "deslocamento"):
        medidas += [(i["n"], i["mais15"], i["mais30"]) for i in historia[parte]]
    for n, *percentuais in medidas:
        for pct in percentuais:
            if pct is not None:
                # O percentual tem uma casa decimal, daí a folga do arredondamento.
                assert (pct + 0.05) * n / 100 >= MINIMO, (n, pct)


def _resto_seguro(resto: int) -> bool:
    return resto == 0 or resto >= MINIMO


def test_historia_nao_permite_subtracao():
    historia, resumo = _ler("historia"), _ler("resumo")
    total = resumo["geral"]["internacoes"]
    capitulos = {d["nome"]: d["n"] for d in historia["diagnosticos"] if d["nivel"] == "capitulo"}
    grupos = dict.fromkeys(capitulos, 0)
    for d in historia["diagnosticos"]:
        if d["nivel"] == "grupo":
            grupos[d["capitulo"]] += d["n"]
    restos = {nome: n - grupos[nome] for nome, n in capitulos.items()}
    restos["todos os capítulos"] = total - sum(capitulos.values())
    restos["idades"] = total - sum(i["n"] for i in historia["idades"] if i["id"] is not None)
    restos["dias"] = total - sum(d["n"] for d in historia["distribuicao"])
    restos["deslocamento"] = total - sum(d["n"] for d in historia["deslocamento"])
    assert {nome: r for nome, r in restos.items() if not _resto_seguro(r)} == {}


def test_mapa_nao_permite_subtracao():
    mapa = _ler("mapa")
    for lado, total in (("origem", "residentes"), ("destino", "recebidas")):
        somas: dict[str, int] = {}
        for f in mapa["fluxos"]:
            somas[f[lado]] = somas.get(f[lado], 0) + f["n"]
        for m in mapa["municipios"]:
            if m[total] is not None:
                assert _resto_seguro(m[total] - somas.get(m["codigo"], 0)), (m["nome"], lado)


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
                assert _resto_seguro(falta), (pai, falta)
