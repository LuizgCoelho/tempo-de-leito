"""Leitura do .dbc: descompacta para .dbf e separa linhas válidas de rejeitadas."""

import tempfile
from collections.abc import Iterable, Iterator
from datetime import datetime
from pathlib import Path

from dbfread import DBF
from pyreaddbc import dbc2dbf

from pipeline.config import COLUNAS_AIH


def motivo_da_rejeicao(linha: dict[str, str]) -> str | None:
    """Devolve por que a linha não pode ser usada, ou None se ela está boa."""
    if len(linha["N_AIH"]) != 13 or not linha["N_AIH"].isdigit():
        return "N_AIH inválido"
    if not linha["DIAS_PERM"].isdigit():
        return "DIAS_PERM não numérico"
    datas = []
    for campo in ("DT_INTER", "DT_SAIDA"):
        try:
            datas.append(datetime.strptime(linha[campo], "%Y%m%d"))
        except ValueError:
            return f"{campo} inválida"
    if datas[1] < datas[0]:
        return "saída antes da internação"
    return None


def linhas_do_dbf(caminho: Path) -> Iterator[dict[str, str]]:
    """Lê o .dbf como texto puro, sem converter nada: conversão é papel do staging."""
    tabela = DBF(str(caminho), raw=True)
    faltando = set(COLUNAS_AIH) - set(tabela.field_names)
    if faltando:
        raise ValueError(f"{caminho.name} não tem as colunas esperadas: {sorted(faltando)}")
    for registro in tabela:
        yield {coluna: registro[coluna].decode("latin-1").strip() for coluna in COLUNAS_AIH}


def separar(linhas: Iterable[dict[str, str]]) -> tuple[list[dict[str, str]], list[tuple[int, str]]]:
    """Devolve (linhas válidas com seu número, linhas rejeitadas com o motivo)."""
    validas, rejeitadas = [], []
    for numero, linha in enumerate(linhas, start=1):
        motivo = motivo_da_rejeicao(linha)
        if motivo:
            rejeitadas.append((numero, motivo))
        else:
            validas.append({"linha_arquivo": numero, **linha})
    return validas, rejeitadas


def ler_arquivo(caminho: Path) -> tuple[list[dict[str, str]], list[tuple[int, str]]]:
    """Lê um .dbc do DATASUS (ou um .dbf já descompactado, como o da amostra de testes)."""
    if caminho.suffix.lower() == ".dbf":
        return separar(linhas_do_dbf(caminho))
    with tempfile.TemporaryDirectory(dir=caminho.parent) as pasta:
        dbf = Path(pasta) / f"{caminho.stem}.dbf"
        dbc2dbf(str(caminho), str(dbf))
        return separar(linhas_do_dbf(dbf))
