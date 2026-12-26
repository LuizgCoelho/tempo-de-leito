"""Linha de comando do pipeline.

python -m pipeline tudo          roda os 12 meses, do download ao JSON
python -m pipeline mes 3         roda só março e atualiza os modelos e o JSON
python -m pipeline carga         só baixa e carrega o raw (12 meses)
python -m pipeline modelos       só dbt, conferência e JSON
"""

import argparse
import logging
import os
import subprocess
import sys

from pipeline import baixar, carregar, conferir, config, exportar
from pipeline.apoio import carregar_apoio

log = logging.getLogger("pipeline")


def rodar_dbt() -> None:
    """Roda modelos e testes do dbt. Se um teste falhar, o pipeline para aqui."""
    # O dbt monta a tabela nova antes de apagar a antiga. Com as duas juntas, o banco
    # encostaria nos 500 MB do plano grátis; o site lê JSON, então pode ficar sem o fato.
    with config.conectar() as conexao:
        conexao.execute("drop table if exists marts.fato_internacao cascade")
    comando = [sys.executable, "-m", "dbt.cli.main", "build", "--profiles-dir", "."]
    resultado = subprocess.run(comando, cwd=config.PASTA_DBT, env=os.environ | {"PYTHONUTF8": "1"}, check=False)
    if resultado.returncode:
        raise SystemExit("O dbt encontrou erro em modelo ou teste. Veja a mensagem acima.")


def carregar_raw(meses: list[int]) -> None:
    baixar.baixar_apoio()
    arquivos = [baixar.baixar_mes(mes) for mes in meses]
    with config.conectar() as conexao:
        carregar.criar_tabelas(conexao)
        carregar_apoio(conexao)
        for arquivo in arquivos:
            carregar.carregar_mes(conexao, arquivo)


def modelar_e_exportar() -> None:
    rodar_dbt()
    with config.conectar() as conexao:
        etapas = conferir.conferir_totais(conexao)
        exportar.exportar_tudo(conexao, etapas)


def main() -> None:
    config.configurar_log()
    opcoes = argparse.ArgumentParser(prog="pipeline", description="Pipeline do Tempo de Leito")
    comandos = opcoes.add_subparsers(dest="comando", required=True)
    comandos.add_parser("tudo", help="12 meses, do download ao JSON")
    mes = comandos.add_parser("mes", help="um único mês")
    mes.add_argument("numero", type=int, choices=range(1, 13))
    comandos.add_parser("carga", help="só download e raw")
    comandos.add_parser("modelos", help="só dbt, conferência e JSON")
    escolha = opcoes.parse_args()

    if escolha.comando != "modelos":
        carregar_raw([escolha.numero] if escolha.comando == "mes" else list(range(1, 13)))
    if escolha.comando != "carga":
        modelar_e_exportar()
    log.info("Pronto.")


if __name__ == "__main__":
    try:
        main()
    except (RuntimeError, ValueError) as erro:
        raise SystemExit(f"Erro: {erro}") from erro
