"""O README é escrito à mão: este teste garante que seus números são os mesmos dos JSONs."""

import json
from pathlib import Path

RAIZ = Path(__file__).parent.parent


def _ler(nome: str) -> dict:
    return json.loads((RAIZ / "site/public/dados" / f"{nome}.json").read_text(encoding="utf-8"))


def _milhar(valor: int) -> str:
    return f"{valor:,}".replace(",", ".")


def _pct(valor: float) -> str:
    return f"{valor:.1f}%".replace(".", ",")


def test_numeros_do_readme_vem_dos_json():
    texto = (RAIZ / "README.md").read_text(encoding="utf-8")
    resumo, historia, pipeline = _ler("resumo"), _ler("historia"), _ler("pipeline")
    longas = resumo["longas"][0]
    capitulos = [d for d in historia["diagnosticos"] if d["nivel"] == "capitulo"]
    maior = max(capitulos, key=lambda d: d["mediana"])

    esperados = [_milhar(etapa["linhas"]) for etapa in pipeline["etapas"]]
    esperados += [_pct(longas["pct_internacoes"]), _pct(longas["pct_dias_leito"])]
    esperados += [_pct(f["mais15"]) for f in resumo["fatores"] if f["fator"] in ("Passou pela UTI", "60 anos ou mais")]
    esperados += [f"A mediana é de {resumo['geral']['mediana']:.0f} dias", f"{maior['mediana']:.0f} dias."]

    assert maior["nome"].startswith("Infecções")
    assert [e for e in esperados if e not in texto] == []
