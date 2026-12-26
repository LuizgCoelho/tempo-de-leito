import pytest

from pipeline.apoio import centroide, faixas_cid, ler_cnv
from pipeline.conferir import explicar_diferencas

TOTAIS = {"arquivo": 105, "rejeitadas": 5, "raw": 100, "registros_no_fato": 100, "internacoes": 97, "analisadas": 90}


def escrever(caminho, texto):
    caminho.write_bytes(texto.encode("cp1252"))
    return caminho


def test_le_cnv_com_subgrupo(tmp_path):
    arquivo = escrever(
        tmp_path / "x.cnv",
        "2 3 L\n      1  Doenças infecciosas intestinais                    A00-A09,\n"
        " 22  24  ... Neoplasias malig do lábio                    C00-C14,\n",
    )
    assert ler_cnv(arquivo) == [
        (1, "Doenças infecciosas intestinais", "A00-A09"),
        (24, "Neoplasias malig do lábio", "C00-C14"),
    ]
    assert faixas_cid(arquivo, "grupo")[0] == ("grupo", 1, "Doenças infecciosas intestinais", "A00", "A09")


def test_cnv_fora_do_formato_para_o_pipeline(tmp_path):
    with pytest.raises(ValueError, match="fora do formato"):
        ler_cnv(escrever(tmp_path / "x.cnv", "1 3\nlinha-quebrada\n"))


def test_centroide_usa_o_maior_poligono():
    quadrado = [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]]
    ilha = [[10, 10], [11, 10], [11, 11], [10, 11], [10, 10]]
    assert centroide({"type": "MultiPolygon", "coordinates": [[ilha], [quadrado]]}) == (2.0, 2.0)


def test_diferencas_sao_explicadas():
    etapas = explicar_diferencas(TOTAIS)
    assert [total for _, total, _ in etapas] == [105, 100, 97, 90]
    assert etapas[2][2].startswith("3 registros")


@pytest.mark.parametrize("campo", ["raw", "registros_no_fato"])
def test_diferenca_sem_motivo_e_erro(campo):
    with pytest.raises(ValueError):
        explicar_diferencas(TOTAIS | {campo: 99})
