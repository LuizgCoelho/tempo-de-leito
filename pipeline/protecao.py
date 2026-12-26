"""Proteção estatística: nenhum grupo com menos de 10 internações é publicado.

Esconder só as células pequenas não basta: se uma linha tem total 100 e a única
célula escondida é a que falta para completar, basta subtrair para descobri-la.
Por isso, quando isso acontece, a menor célula visível também é escondida.
"""

from collections import defaultdict

MINIMO = 10
TOTAL = 0  # código que representa "todos" em cada dimensão


def suprimir(contagens: dict[tuple, int], minimo: int = MINIMO) -> set[tuple]:
    """Recebe {(dim1, dim2, ...): n}, com TOTAL nas somas, e devolve as chaves publicáveis."""
    visiveis = {chave for chave, n in contagens.items() if n >= minimo}
    linhas = defaultdict(list)
    for chave in contagens:
        for posicao, valor in enumerate(chave):
            if valor != TOTAL:
                linhas[chave[:posicao] + (TOTAL,) + chave[posicao + 1 :]].append((posicao, chave))

    por_linha = defaultdict(list)
    for soma, partes in linhas.items():
        for posicao, chave in partes:
            por_linha[(soma, posicao)].append(chave)

    mudou = True
    while mudou:
        mudou = False
        for (soma, _), partes in por_linha.items():
            if soma not in visiveis:
                continue
            escondidas = [c for c in partes if c not in visiveis]
            expostas = [c for c in partes if c in visiveis]
            if escondidas and expostas and (len(escondidas) == 1 or sum(contagens[c] for c in escondidas) < minimo):
                visiveis.discard(min(expostas, key=lambda c: (contagens[c], c)))
                mudou = True
    return visiveis


def percentual_publicavel(percentual: float, total: int, minimo: int = MINIMO) -> float | None:
    """Esconde o percentual quando ele revela menos de 10 casos (ou menos de 10 fora dele)."""
    casos = round(total * float(percentual) / 100)
    return None if casos < minimo or total - casos < minimo else round(float(percentual), 1)


def distribuir_graos(contagens: dict[tuple, int], por_grao: int, minimo: int = MINIMO) -> dict[tuple, int]:
    """Converte contagens em grãos inteiros sem perder o total (método do maior resto)."""
    alvo = round(sum(contagens.values()) / por_grao)
    graos = {chave: n // por_grao for chave, n in contagens.items()}
    restos = sorted((c for c, n in contagens.items() if n >= minimo), key=lambda c: (-(contagens[c] % por_grao), c))
    for chave in restos[: alvo - sum(graos.values())]:
        graos[chave] += 1
    return {chave: n for chave, n in graos.items() if n}
