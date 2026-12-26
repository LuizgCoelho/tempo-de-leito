"""Carga na camada raw."""

import logging
from datetime import UTC, datetime
from pathlib import Path

import psycopg

from pipeline.config import COLUNAS_AIH
from pipeline.ler import ler_arquivo

log = logging.getLogger(__name__)


def criar_tabelas(conexao: psycopg.Connection) -> None:
    conexao.execute((Path(__file__).parent / "sql" / "raw.sql").read_text(encoding="utf-8"))
    conexao.commit()


def carregar_mes(conexao: psycopg.Connection, caminho: Path) -> dict[str, int]:
    """Substitui no banco todas as linhas do arquivo.

    Apagar e inserir na mesma transação é o que garante que recarregar não
    duplica: ou o mês novo entra inteiro, ou o antigo continua como estava.
    """
    validas, rejeitadas = ler_arquivo(caminho)
    arquivo = caminho.name
    publicado = datetime.fromtimestamp(caminho.stat().st_mtime, tz=UTC)
    colunas = ", ".join(c.lower() for c in COLUNAS_AIH)

    with conexao.transaction(), conexao.cursor() as cursor:
        for tabela in ("aih", "rejeitadas", "cargas"):
            cursor.execute(f"delete from raw.{tabela} where arquivo_origem = %s", (arquivo,))
        with cursor.copy(f"copy raw.aih (arquivo_origem, linha_arquivo, {colunas}) from stdin") as copia:
            for linha in validas:
                copia.write_row((arquivo, linha["linha_arquivo"], *(linha[c] for c in COLUNAS_AIH)))
        cursor.executemany(
            "insert into raw.rejeitadas values (%s, %s, %s)",
            [(arquivo, numero, motivo) for numero, motivo in rejeitadas],
        )
        totais = {"lidas": len(validas) + len(rejeitadas), "carregadas": len(validas), "rejeitadas": len(rejeitadas)}
        cursor.execute("insert into raw.cargas values (%s, %s, %s, %s, %s)", (arquivo, publicado, *totais.values()))
    log.info("%s: %d lidas, %d carregadas, %d rejeitadas.", arquivo, *totais.values())
    return totais


def substituir_tabela(conexao: psycopg.Connection, tabela: str, linhas: list[tuple]) -> None:
    """Troca todo o conteúdo de uma tabela de apoio."""
    if not linhas:
        raise ValueError(f"Nenhuma linha para raw.{tabela}: o arquivo de apoio mudou de formato?")
    with conexao.transaction(), conexao.cursor() as cursor:
        cursor.execute(f"truncate raw.{tabela}")
        with cursor.copy(f"copy raw.{tabela} from stdin") as copia:
            for linha in linhas:
                copia.write_row(linha)
    log.info("raw.%s: %d linhas.", tabela, len(linhas))
