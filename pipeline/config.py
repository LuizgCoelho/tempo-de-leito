"""Caminhos, conexão e lista de colunas usadas pelo pipeline."""

import logging
import os
from pathlib import Path

import psycopg
from dotenv import load_dotenv

RAIZ = Path(__file__).resolve().parent.parent
PASTA_BRUTO = RAIZ / "dados" / "bruto"
PASTA_APOIO = RAIZ / "dados" / "apoio"
PASTA_JSON = RAIZ / "site" / "public" / "dados"
PASTA_DBT = RAIZ / "transformacao"

ANO = 2025
UF = "RJ"

# Colunas do arquivo RD guardadas no raw. CEP e data de nascimento ficam de
# fora de propósito: ajudariam a identificar pessoas e a análise não precisa.
COLUNAS_AIH = [
    "ANO_CMPT", "MES_CMPT", "N_AIH", "IDENT", "ESPEC", "CAR_INT", "COBRANCA",
    "DT_INTER", "DT_SAIDA", "DIAS_PERM", "UTI_MES_TO", "DIAG_PRINC", "PROC_REA",
    "COD_IDADE", "IDADE", "SEXO", "MORTE", "CNES", "MUNIC_RES", "MUNIC_MOV", "VAL_TOT",
]  # fmt: skip

# Variáveis já definidas no terminal (ou no GitHub Actions) têm prioridade sobre o .env.
load_dotenv(RAIZ / ".env")


def configurar_log() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s", datefmt="%H:%M:%S")


def conectar() -> psycopg.Connection:
    """Abre uma conexão com o banco descrito nas variáveis DB_*."""
    host = os.getenv("DB_HOST")
    senha = os.getenv("DB_PASSWORD")
    if not host or not senha:
        raise SystemExit("Faltam DB_HOST ou DB_PASSWORD. Copie .env.example para .env e preencha.")
    return psycopg.connect(
        host=host,
        port=os.getenv("DB_PORT", "5432"),
        dbname=os.getenv("DB_NAME", "postgres"),
        user=os.getenv("DB_USER", "postgres"),
        password=senha,
        sslmode=os.getenv("DB_SSLMODE", "require"),
        connect_timeout=20,
    )
