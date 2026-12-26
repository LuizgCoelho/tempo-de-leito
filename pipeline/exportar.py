"""Gera os JSONs agregados que o site lê. Todo número do site nasce aqui."""

import json
import logging
from datetime import date
from decimal import Decimal
from pathlib import Path

import psycopg
from psycopg.rows import dict_row

from pipeline.config import PASTA_APOIO, PASTA_DBT, PASTA_JSON, RAIZ
from pipeline.protecao import MINIMO, TOTAL, distribuir_graos, percentual_publicavel, suprimir

log = logging.getLogger(__name__)

INTERNACOES_POR_GRAO = 100
TRECHOS = {
    "carga": "pipeline/carregar.py",
    "staging": "transformacao/models/staging/stg_aih.sql",
    "fato": "transformacao/models/marts/fato_internacao.sql",
    "teste": "transformacao/tests/totais_batem_do_raw_ao_fato.sql",
    "resposta": "transformacao/models/respostas/resposta_4_longas.sql",
    "protecao": "pipeline/protecao.py",
}


def _simples(valor):
    if isinstance(valor, Decimal):
        return int(valor) if valor == valor.to_integral_value() else float(valor)
    if isinstance(valor, date):
        return valor.isoformat()
    raise TypeError(type(valor))


def consultar(conexao: psycopg.Connection, sql: str) -> list[dict]:
    with conexao.cursor(row_factory=dict_row) as cursor:
        return cursor.execute(sql).fetchall()


def medidas(linha: dict) -> dict:
    """Medidas de um grupo, já com a proteção aplicada aos percentuais."""
    n = linha["internacoes"]
    return {
        "n": n,
        **{c: round(float(linha[c]), 1) for c in ("p25", "mediana", "p75", "p90")},
        "diasLeito": linha["dias_leito"],
        "mais15": percentual_publicavel(linha["pct_mais_15"], n),
        "mais30": percentual_publicavel(linha["pct_mais_30"], n),
    }


def _grandes(linhas: list[dict]) -> list[dict]:
    return [linha for linha in linhas if linha["internacoes"] >= MINIMO]


def montar_resumo(conexao: psycopg.Connection) -> dict:
    geral = consultar(
        conexao,
        """
        select count(*) as internacoes, sum(dias_leito) as dias_leito,
            percentile_cont(0.5) within group (order by permanencia_dias) as mediana,
            percentile_cont(0.9) within group (order by permanencia_dias) as p90,
            round(avg(permanencia_dias), 1) as media
        from marts.internacao_analisada""",
    )[0]
    cargas = consultar(
        conexao,
        """
        select count(*) as arquivos, max(publicado_em)::date as publicado_em,
            (select to_char(min(competencia), 'YYYY-MM') from staging.stg_aih) as inicio,
            (select to_char(max(competencia), 'YYYY-MM') from staging.stg_aih) as fim
        from raw.cargas""",
    )[0]
    fatores = consultar(conexao, "select * from marts.resposta_central_fatores order by ordem, presente")
    return {
        "geradoEm": date.today(),
        "fonte": "SIH/SUS (AIH reduzida, arquivos RD), DATASUS",
        "periodo": cargas,
        "internacoesPorGrao": INTERNACOES_POR_GRAO,
        "minimoPublicado": MINIMO,
        "geral": geral,
        "longas": consultar(conexao, "select * from marts.resposta_4_longas order by corte_dias"),
        "fatores": [{"fator": f["fator"], "presente": f["presente"], **medidas(f)} for f in _grandes(fatores)],
        "deslocamentoAjustado": consultar(conexao, "select * from marts.resposta_5_ajustada")[0],
    }


def _diagnosticos_publicaveis(linhas: list[dict]) -> list[dict]:
    """Esconde grupos pequenos e os que permitiriam achá-los subtraindo do total do capítulo."""

    def chave(d: dict) -> tuple:
        return d["capitulo"], TOTAL if d["nivel"] == "capitulo" else (d["codigo"], d["nome"])

    contagens = {chave(d): d["internacoes"] for d in linhas}
    contagens[(TOTAL, TOTAL)] = sum(d["internacoes"] for d in linhas if d["nivel"] == "capitulo")
    visiveis = suprimir(contagens)
    return [d for d in linhas if chave(d) in visiveis]


def montar_historia(conexao: psycopg.Connection) -> dict:
    distribuicao = consultar(conexao, "select * from marts.resposta_1_distribuicao order by dias")
    diagnosticos = consultar(conexao, "select * from marts.resposta_2_diagnostico order by dias_leito desc")
    idades = consultar(
        conexao,
        """
        select * from marts.resposta_3_idade where capitulo_ordem is null
        order by faixa_etaria_id nulls last, a_partir_de_60""",
    )
    deslocamento = consultar(conexao, "select * from marts.resposta_5_deslocamento order by ordem")
    celulas = consultar(
        conexao,
        """
        select capitulo_ordem, faixa_etaria_id, usou_uti::integer as uti,
            case when permanencia_dias <= 3 then 0 when permanencia_dias <= 7 then 1
                 when permanencia_dias <= 15 then 2 when permanencia_dias <= 30 then 3 else 4 end as classe,
            count(*) as n
        from marts.internacao_analisada group by 1, 2, 3, 4""",
    )
    graos = distribuir_graos(
        {(c["capitulo_ordem"], c["faixa_etaria_id"], c["uti"], c["classe"]): c["n"] for c in celulas},
        INTERNACOES_POR_GRAO,
    )
    return {
        "distribuicao": [
            {"dias": d["dias"], "n": d["internacoes"], "diasLeito": d["dias_leito"], "acumulado": d["pct_acumulado"]}
            for d in _grandes(distribuicao)
        ],
        "diagnosticos": [
            {"nivel": d["nivel"], "codigo": d["codigo"], "nome": d["nome"], "capitulo": d["capitulo"], **medidas(d)}
            for d in _diagnosticos_publicaveis(diagnosticos)
        ],
        "idades": [
            {"id": i["faixa_etaria_id"], "nome": i["faixa_etaria"], "aPartirDe60": i["a_partir_de_60"], **medidas(i)}
            for i in _grandes(idades)
        ],
        "deslocamento": [
            {"nome": d["deslocamento"], "km": d["distancia_mediana_km"], **medidas(d)} for d in _grandes(deslocamento)
        ],
        "graos": [[*chave, quantidade] for chave, quantidade in sorted(graos.items())],
    }


def montar_mapa(conexao: psycopg.Connection) -> dict:
    fluxos = consultar(conexao, "select * from marts.resposta_5_fluxo")
    municipios = consultar(
        conexao,
        """
        select municipio_codigo as codigo, nome, latitude, longitude
        from marts.dim_municipio where fica_no_rj and latitude is not null order by nome""",
    )
    contagens = {}
    for f in fluxos:
        origem, destino, n = f["origem"], f["destino"], f["internacoes"]
        for chave in ((origem, destino), (origem, 0), (0, destino), (0, 0)):
            contagens[chave] = contagens.get(chave, 0) + n
    visiveis = suprimir(contagens)
    for m in municipios:
        m["residentes"] = contagens.get((m["codigo"], 0)) if (m["codigo"], 0) in visiveis else None
        m["recebidas"] = contagens.get((0, m["codigo"])) if (0, m["codigo"]) in visiveis else None
    return {
        "municipios": municipios,
        "fluxos": [
            {
                "origem": f["origem"],
                "destino": f["destino"],
                "km": f["distancia_km"],
                "n": f["internacoes"],
                "mediana": f["mediana"],
            }
            for f in sorted(fluxos, key=lambda f: -f["internacoes"])
            if (f["origem"], f["destino"]) in visiveis
        ],
    }


def montar_cubo(conexao: psycopg.Connection) -> dict:
    """Todas as combinações de diagnóstico, idade e município de residência.

    Medianas não podem ser recombinadas no navegador, então cada combinação
    (inclusive "todos") já sai calculada do banco.
    """
    linhas = consultar(
        conexao,
        """
        select coalesce(capitulo_ordem, 0) as capitulo, coalesce(faixa_etaria_id, 0) as faixa,
            coalesce(municipio, '0') as municipio, count(*) as internacoes, sum(dias_leito) as dias_leito,
            percentile_cont(array[0.25, 0.5, 0.75, 0.9]) within group (order by permanencia_dias) as p,
            100.0 * count(*) filter (where permanencia_dias > 15) / count(*) as pct_mais_15,
            100.0 * count(*) filter (where permanencia_dias > 30) / count(*) as pct_mais_30
        from (
            select *, case when mora_no_rj then municipio_residencia else 'fora' end as municipio
            from marts.internacao_analisada
        ) as i
        group by cube (capitulo_ordem, faixa_etaria_id, municipio)""",
    )

    def chave(x: dict) -> tuple:
        return x["capitulo"], x["faixa"], 0 if x["municipio"] == "0" else x["municipio"]

    visiveis = suprimir({chave(x): x["internacoes"] for x in linhas})
    celulas = []
    for x in sorted((x for x in linhas if chave(x) in visiveis), key=lambda x: tuple(map(str, chave(x)))):
        n = x["internacoes"]
        celulas.append([
            x["capitulo"], x["faixa"], x["municipio"], n, *(round(p, 1) for p in x["p"]), x["dias_leito"],
            percentual_publicavel(x["pct_mais_15"], n), percentual_publicavel(x["pct_mais_30"], n),
        ])  # fmt: skip
    return {
        "campos": [
            "capitulo", "faixa", "municipio", "n", "p25", "mediana", "p75", "p90", "diasLeito", "mais15", "mais30",
        ],
        "capitulos": consultar(conexao, """
            select distinct capitulo_ordem as id, capitulo as nome from marts.internacao_analisada order by 2"""),
        "faixas": consultar(conexao, "select faixa_etaria_id as id, nome from marts.dim_faixa_etaria order by 1"),
        "celulas": celulas,
    }  # fmt: skip


def montar_pipeline(conexao: psycopg.Connection, etapas: list[tuple[str, int, str]]) -> dict:
    resultados = json.loads((PASTA_DBT / "target" / "run_results.json").read_text(encoding="utf-8"))["results"]
    testes = [r for r in resultados if r["unique_id"].startswith("test.")]
    return {
        "etapas": [{"nome": n, "linhas": t, "explicacao": e} for n, t, e in etapas],
        "cargas": consultar(
            conexao,
            """
            select arquivo_origem as arquivo, linhas_lidas as lidas, linhas_carregadas as carregadas,
                linhas_rejeitadas as rejeitadas, publicado_em::date as "publicadoEm"
            from raw.cargas order by 1""",
        ),
        "testes": {"total": len(testes), "aprovados": sum(r["status"] == "pass" for r in testes)},
        "trechos": {
            nome: {"arquivo": caminho, "codigo": (RAIZ / caminho).read_text(encoding="utf-8")}
            for nome, caminho in TRECHOS.items()
        },
    }


def exportar_tudo(conexao: psycopg.Connection, etapas: list[tuple[str, int, str]], pasta: Path = PASTA_JSON) -> None:
    pasta.mkdir(parents=True, exist_ok=True)
    arquivos = {
        "resumo": montar_resumo(conexao),
        "historia": montar_historia(conexao),
        "mapa": montar_mapa(conexao),
        "cubo": montar_cubo(conexao),
        "pipeline": montar_pipeline(conexao, etapas),
    }
    for nome, conteudo in arquivos.items():
        texto = json.dumps(conteudo, ensure_ascii=False, separators=(",", ":"), default=_simples)
        (pasta / f"{nome}.json").write_text(texto, encoding="utf-8", newline="\n")
        log.info("%s.json: %.0f KB", nome, len(texto.encode()) / 1000)
    malha = PASTA_APOIO / "malha_rj.json"
    if malha.exists():
        (pasta / "malha.json").write_bytes(malha.read_bytes())
