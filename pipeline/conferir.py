"""Confere se nenhuma linha se perdeu entre o arquivo, o raw e o fato."""

import logging

import psycopg

log = logging.getLogger(__name__)


def buscar_totais(conexao: psycopg.Connection) -> dict[str, int]:
    consulta = """
        select
            (select sum(linhas_lidas) from raw.cargas),
            (select count(*) from raw.rejeitadas),
            (select count(*) from raw.aih),
            (select sum(qtd_registros) from marts.fato_internacao),
            (select count(*) from marts.fato_internacao),
            (select count(*) from marts.internacao_analisada)
    """
    nomes = ("arquivo", "rejeitadas", "raw", "registros_no_fato", "internacoes", "analisadas")
    return dict(zip(nomes, map(int, conexao.execute(consulta).fetchone()), strict=True))


def explicar_diferencas(t: dict[str, int]) -> list[tuple[str, int, str]]:
    """Etapas com total e explicação. Levanta erro se alguma diferença não tiver motivo."""
    if t["arquivo"] != t["raw"] + t["rejeitadas"]:
        raise ValueError(f"Arquivo tem {t['arquivo']} linhas, mas raw + rejeitadas somam {t['raw'] + t['rejeitadas']}.")
    if t["raw"] != t["registros_no_fato"]:
        raise ValueError(f"raw tem {t['raw']} registros, mas o fato representa {t['registros_no_fato']}.")
    return [
        ("Arquivos do DATASUS", t["arquivo"], "Linhas lidas nos arquivos .dbc."),
        ("raw", t["raw"], f"{t['rejeitadas']} linhas rejeitadas na leitura."),
        (
            "marts.fato_internacao",
            t["internacoes"],
            f"{t['raw'] - t['internacoes']} registros mensais de continuação foram unidos à internação de origem.",
        ),
        (
            "marts.internacao_analisada",
            t["analisadas"],
            f"{t['internacoes'] - t['analisadas']} internações em leito-dia ficam fora da análise de permanência.",
        ),
    ]


def conferir_totais(conexao: psycopg.Connection) -> list[tuple[str, int, str]]:
    etapas = explicar_diferencas(buscar_totais(conexao))
    for nome, total, explicacao in etapas:
        log.info("%-28s %9d  %s", nome, total, explicacao)
    return etapas
