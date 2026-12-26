"""Amostra pequena e FICTÍCIA para o GitHub Actions. Nenhum registro é real.

Gera um .dbf com as mesmas colunas do arquivo RD e tabelas de apoio mínimas,
carrega no banco e deixa tudo pronto para o dbt:  python -m tests.amostra
"""

import random
import struct
import tempfile
from datetime import date, timedelta
from pathlib import Path

from pipeline import carregar, config

CIDS = {"A419": "Septicemia", "F200": "Esquizofrenia", "I219": "Infarto", "J189": "Pneumonia", "O800": "Parto"}
MUNICIPIOS = {"330455": ("Rio de Janeiro", -22.92, -43.45), "330330": ("Niterói", -22.9, -43.06),
              "330490": ("São Gonçalo", -22.82, -43.0)}  # fmt: skip


def linhas_ficticias(quantidade: int = 1500, semente: int = 7) -> list[dict[str, str]]:
    sorteio = random.Random(semente)
    linhas = []
    for i in range(quantidade):
        entrada = date(2025, 1, 1) + timedelta(days=sorteio.randrange(20))
        dias = int(sorteio.expovariate(1 / 6))
        residencia, internacao = sorteio.choice(list(MUNICIPIOS)), sorteio.choice(list(MUNICIPIOS))
        base = {
            "ANO_CMPT": "2025", "MES_CMPT": "01", "N_AIH": f"{9900000000000 + i}", "IDENT": "1",
            "ESPEC": sorteio.choice(["01", "03", "09"]), "CAR_INT": sorteio.choice(["01", "02"]), "COBRANCA": "12",
            "DT_INTER": f"{entrada:%Y%m%d}", "DT_SAIDA": f"{entrada + timedelta(days=dias):%Y%m%d}",
            "DIAS_PERM": str(dias), "UTI_MES_TO": str(sorteio.choice([0, 0, 0, 2])),
            "DIAG_PRINC": sorteio.choice(list(CIDS)), "PROC_REA": "0303010037", "COD_IDADE": "4",
            "IDADE": str(sorteio.randrange(1, 99)), "SEXO": sorteio.choice("13"), "MORTE": "0", "CNES": "0000001",
            "MUNIC_RES": residencia, "MUNIC_MOV": internacao, "VAL_TOT": "100.00",
        }  # fmt: skip
        linhas.append(base)
        if i % 100 == 0:  # internação longa: um segundo registro com o mesmo N_AIH
            saida = entrada + timedelta(days=dias)
            linhas[-1] = base | {"COBRANCA": "21"}
            linhas.append(base | {"IDENT": "5", "DT_SAIDA": f"{saida + timedelta(days=30):%Y%m%d}", "DIAS_PERM": "30"})
    linhas.append(linhas[1] | {"N_AIH": "9999999999999", "DT_SAIDA": "20250231"})  # data impossível: deve ser rejeitada
    return linhas


def escrever_dbf(linhas: list[dict[str, str]], destino: Path) -> Path:
    """Escreve um .dbf mínimo (dBase III), só com campos de texto."""
    tamanhos = {c: max(len(linha[c]) for linha in linhas) for c in config.COLUNAS_AIH}
    with destino.open("wb") as arquivo:
        cabecalho = 32 + 32 * len(tamanhos) + 1
        arquivo.write(struct.pack("<BBBBIHH20x", 3, 125, 1, 1, len(linhas), cabecalho, 1 + sum(tamanhos.values())))
        for coluna, tamanho in tamanhos.items():
            arquivo.write(struct.pack("<11sc4xBB14x", coluna.encode(), b"C", tamanho, 0))
        arquivo.write(b"\r")
        for linha in linhas:
            arquivo.write(b" " + b"".join(linha[c].ljust(t).encode("latin-1") for c, t in tamanhos.items()))
        arquivo.write(b"\x1a")
    return destino


def carregar_amostra() -> dict[str, int]:
    apoio = {
        "cid": list(CIDS.items()),
        "cid_faixa": [("capitulo", 1, "I", "A00", "B99"), ("capitulo", 5, "V", "F00", "F99"),
                      ("capitulo", 9, "IX", "I00", "I99"), ("capitulo", 10, "X", "J00", "J99"),
                      ("capitulo", 15, "XV", "O00", "O99"), ("grupo", 1, "Bacterianas", "A30", "A49")],
        "procedimento": [("0303010037", "Procedimento fictício")],
        "procedimento_grupo": [("03", "Procedimentos clínicos"), ("0303", "Tratamentos clínicos")],
        "estabelecimento": [("0000001", "Hospital Fictício")],
        "municipio": [(c, nome, "33", lat, lon) for c, (nome, lat, lon) in MUNICIPIOS.items()],
        "codigo": [("ESPEC", "01", "01-Cirúrgico"), ("ESPEC", "03", "03-Clínico"),
                   ("ESPEC", "09", "09-Leito Dia / Cirúrgicos"), ("CAR_INT", "01", "01 Eletivo"),
                   ("CAR_INT", "02", "02 Urgência"), ("COBRANCA", "12", "Alta melhorado"),
                   ("COBRANCA", "21", "Permanência")],
    }  # fmt: skip
    with tempfile.TemporaryDirectory() as pasta, config.conectar() as conexao:
        if conexao.execute("select to_regclass('raw.aih') is not null and exists (select 1 from pg_tables "
                           "where schemaname = 'raw' and tablename = 'cargas')").fetchone()[0]:  # fmt: skip
            reais = conexao.execute("select count(*) from raw.cargas where arquivo_origem like 'RDRJ%'").fetchone()[0]
            if reais:
                raise SystemExit("Este banco tem dados reais. A amostra fictícia só pode ir para um banco de testes.")
        carregar.criar_tabelas(conexao)
        for tabela, conteudo in apoio.items():
            carregar.substituir_tabela(conexao, tabela, conteudo)
        arquivo = escrever_dbf(linhas_ficticias(), Path(pasta) / "FICTICIO.dbf")
        carregar.carregar_mes(conexao, arquivo)
        return carregar.carregar_mes(conexao, arquivo)  # segunda carga: não pode duplicar


if __name__ == "__main__":
    config.configurar_log()
    carregar_amostra()
