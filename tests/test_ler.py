import pytest

from pipeline.ler import ler_arquivo, linhas_do_dbf, motivo_da_rejeicao
from tests.amostra import escrever_dbf, linhas_ficticias

BOA = linhas_ficticias(2)[1]


def test_linha_correta_e_aceita():
    assert motivo_da_rejeicao(BOA) is None


@pytest.mark.parametrize(
    ("campo", "valor", "motivo"),
    [
        ("N_AIH", "123", "N_AIH inválido"),
        ("DIAS_PERM", "", "DIAS_PERM não numérico"),
        ("DT_INTER", "20251301", "DT_INTER inválida"),
        ("DT_SAIDA", "", "DT_SAIDA inválida"),
        ("DT_SAIDA", "20200101", "saída antes da internação"),
    ],
)
def test_linha_com_problema_e_rejeitada_com_motivo(campo, valor, motivo):
    assert motivo_da_rejeicao(BOA | {campo: valor}) == motivo


def test_arquivo_separa_validas_e_rejeitadas_sem_perder_linha(tmp_path):
    linhas = linhas_ficticias(200)
    validas, rejeitadas = ler_arquivo(escrever_dbf(linhas, tmp_path / "x.dbf"))
    assert len(validas) + len(rejeitadas) == len(linhas)
    assert rejeitadas == [(len(linhas), "DT_SAIDA inválida")]
    assert validas[0]["linha_arquivo"] == 1
    assert validas[0]["N_AIH"] == linhas[0]["N_AIH"]


def test_arquivo_sem_coluna_esperada_avisa(tmp_path, monkeypatch):
    arquivo = escrever_dbf(linhas_ficticias(2), tmp_path / "x.dbf")
    monkeypatch.setattr("pipeline.ler.COLUNAS_AIH", ["NAO_EXISTE"])
    with pytest.raises(ValueError, match="NAO_EXISTE"):
        list(linhas_do_dbf(arquivo))
