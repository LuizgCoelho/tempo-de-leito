from pipeline.protecao import distribuir_graos, percentual_publicavel, suprimir


def test_esconde_grupo_pequeno():
    visiveis = suprimir({(0,): 120, (1,): 50, (2,): 61, (3,): 4, (4,): 5})
    assert (3,) not in visiveis and (4,) not in visiveis


def test_nao_deixa_descobrir_por_subtracao():
    # 100 - 60 - 35 = 5: com uma só escondida, daria para descobrir. Esconde também a de 35.
    assert suprimir({(0,): 100, (1,): 60, (2,): 35, (3,): 5}) == {(0,), (1,)}


def test_vale_para_duas_dimensoes():
    celulas = {(1, 1): 40, (1, 2): 5, (2, 1): 30, (2, 2): 25}
    contagens = dict(celulas)
    for (a, b), n in celulas.items():
        for chave in ((a, 0), (0, b), (0, 0)):
            contagens[chave] = contagens.get(chave, 0) + n
    visiveis = suprimir(contagens)
    for soma, partes in {(1, 0): [(1, 1), (1, 2)], (0, 2): [(1, 2), (2, 2)]}.items():
        escondidas = [p for p in partes if p not in visiveis]
        assert soma not in visiveis or len(escondidas) != 1


def test_percentual_que_revela_poucos_casos_some():
    assert percentual_publicavel(5, 100) is None
    assert percentual_publicavel(95, 100) is None
    assert percentual_publicavel(25, 100) == 25.0


def test_graos_preservam_o_total():
    graos = distribuir_graos({("a",): 1040, ("b",): 930, ("c",): 30}, por_grao=100)
    assert sum(graos.values()) == 20
    assert distribuir_graos({("a",): 196, ("b",): 4}, por_grao=100) == {("a",): 2}
