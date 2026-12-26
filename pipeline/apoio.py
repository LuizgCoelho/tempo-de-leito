"""Tabelas de apoio: CID-10, SIGTAP, CNES, códigos do SIH e municípios do IBGE."""

import json
import re
from pathlib import Path

import psycopg
from dbfread import DBF

from pipeline.carregar import substituir_tabela
from pipeline.config import PASTA_APOIO

# Arquivo .CNV do DATASUS -> nome do campo no SIH.
CODIGOS = {"SAIDAPERM.CNV": "COBRANCA", "LEITOS.CNV": "ESPEC", "CARATEND.CNV": "CAR_INT"}


# Subgrupos trazem antes o número do grupo pai e pontos: " 22  24  ... Neoplasias".
LINHA_CNV = re.compile(r"^\s*(?:\d+\s+(?=\d+\s+\.))?(\d+)\s+(?:\.+\s+)?(\S.*?)\s+(\S+)\s*$")


def ler_cnv(caminho: Path) -> list[tuple[int, str, str]]:
    """Lê um .CNV do TabWin: (ordem, descrição, códigos separados por vírgula).

    A primeira linha é um cabeçalho. Se alguma outra fugir do formato, é
    melhor parar do que perder códigos em silêncio.
    """
    _cabecalho, *textos = caminho.read_bytes().decode("cp1252").splitlines()
    linhas = []
    for texto in filter(str.strip, textos):
        achado = LINHA_CNV.match(texto)
        if not achado:
            raise ValueError(f"{caminho.name}: linha fora do formato: {texto!r}")
        linhas.append((int(achado[1]), achado[2], achado[3].strip(",")))
    return linhas


def faixas_cid(caminho: Path, tipo: str) -> list[tuple]:
    """Transforma 'A00-B99' em (tipo, ordem, nome, 'A00', 'B99')."""
    faixas = []
    for ordem, nome, codigos in ler_cnv(caminho):
        for faixa in filter(None, codigos.split(",")):
            inicio, _, fim = faixa.partition("-")
            faixas.append((tipo, ordem, nome, inicio, fim or inicio))
    return faixas


def _dbf(nome: str) -> list[dict]:
    pasta = PASTA_APOIO / "tab_sih" / "DBF"
    return list(DBF(str(pasta / nome), encoding="cp850", char_decode_errors="replace"))


def centroide(geometria: dict) -> tuple[float, float]:
    """Centro (latitude, longitude) do maior polígono do município."""
    poligonos = geometria["coordinates"] if geometria["type"] == "MultiPolygon" else [geometria["coordinates"]]
    melhor = (0.0, 0.0, 0.0)
    for poligono in poligonos:
        area = cx = cy = 0.0
        anel = poligono[0]
        for (x1, y1), (x2, y2) in zip(anel, anel[1:], strict=False):
            cruz = x1 * y2 - x2 * y1
            area, cx, cy = area + cruz, cx + (x1 + x2) * cruz, cy + (y1 + y2) * cruz
        if abs(area) > abs(melhor[0]):
            melhor = (area, cy / (3 * area), cx / (3 * area))
    return round(melhor[1], 5), round(melhor[2], 5)


def municipios() -> list[tuple]:
    """Municípios do Brasil (DATASUS), com nome e centro do IBGE para os do RJ."""
    malha = json.loads((PASTA_APOIO / "malha_rj.json").read_text(encoding="utf-8"))
    centros = {f["properties"]["codarea"][:6]: centroide(f["geometry"]) for f in malha["features"]}
    ibge = json.loads((PASTA_APOIO / "municipios_rj.json").read_text(encoding="utf-8"))
    nomes = {str(m["id"])[:6]: m["nome"] for m in ibge}

    linhas = {}
    for _, descricao, _ in ler_cnv(PASTA_APOIO / "tab_sih" / "CNV" / "BR_municip.cnv"):
        codigo, _, nome = re.split(r"\s{2,}", descricao)[0].partition(" ")
        if re.fullmatch(r"\d{6}", codigo):
            linhas[codigo] = (codigo, nomes.get(codigo, nome.title()), codigo[:2], *centros.get(codigo, (None, None)))
    for codigo, nome in nomes.items():
        linhas[codigo] = (codigo, nome, "33", *centros[codigo])
    return list(linhas.values())


def carregar_apoio(conexao: psycopg.Connection) -> None:
    cnv = PASTA_APOIO / "tab_sih" / "CNV"
    cid = {r["CD_COD"]: r["CD_DESCR"][len(r["CD_COD"]) + 1 :].strip() for r in _dbf("S_CID.DBF")}
    substituir_tabela(conexao, "cid", list(cid.items()))
    substituir_tabela(
        conexao, "cid_faixa", faixas_cid(cnv / "CID10CAP.CNV", "capitulo") + faixas_cid(cnv / "CID10GRUPO.CNV", "grupo")
    )
    substituir_tabela(conexao, "procedimento", list({r["IP_COD"]: r["IP_DSCR"] for r in _dbf("TB_SIGTAW.dbf")}.items()))
    grupos = {r["CO_GRUPO"]: r["NO_GRUPO"] for r in _dbf("TB_GRUPO.DBF")}
    subgrupos = {r["CO_SUB_GRU"]: r["NO_SUB_GRU"] for r in _dbf("TB_SUBGR.DBF")}
    substituir_tabela(conexao, "procedimento_grupo", list((grupos | subgrupos).items()))
    substituir_tabela(conexao, "estabelecimento", list({r["CNES"]: r["NOMEFANT"] for r in _dbf("TCNESRJ.dbf")}.items()))
    substituir_tabela(conexao, "municipio", municipios())
    codigos = [
        (campo, codigo, descricao)
        for arquivo, campo in CODIGOS.items()
        for _, descricao, lista in ler_cnv(cnv / arquivo)
        for codigo in lista.split(",")
    ]
    substituir_tabela(conexao, "codigo", codigos)
