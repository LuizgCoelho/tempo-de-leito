import pytest

from pipeline.baixar import com_novas_tentativas, nome_do_arquivo


def test_nome_oficial_do_arquivo():
    assert nome_do_arquivo(1) == "RDRJ2501.dbc"
    assert nome_do_arquivo(12) == "RDRJ2512.dbc"


def test_mes_invalido():
    with pytest.raises(ValueError, match="Mês inválido"):
        nome_do_arquivo(13)


def test_tenta_de_novo_e_consegue():
    chamadas = []

    def falha_duas_vezes():
        chamadas.append(1)
        if len(chamadas) < 3:
            raise OSError("rede caiu")
        return "ok"

    assert com_novas_tentativas(falha_duas_vezes, "arquivo", espera=0) == "ok"
    assert len(chamadas) == 3


def test_desiste_com_mensagem_clara():
    def sempre_falha():
        raise OSError("rede caiu")

    with pytest.raises(RuntimeError, match="arquivo.dbc após 2 tentativas: rede caiu"):
        com_novas_tentativas(sempre_falha, "arquivo.dbc", tentativas=2, espera=0)
