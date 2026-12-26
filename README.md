# Tempo de Leito

**O que mais prolonga as internações no SUS do Rio de Janeiro?** Um pipeline de dados e uma reportagem visual sobre as internações registradas no SIH/SUS em 2025.

**[Abrir o site](https://luizgcoelho.github.io/tempo-de-leito/)**

[![Abertura do site: a pergunta central sobre dunas feitas de grãos, em que cada grão vale 100 internações](docs/imagens/abertura.png)](https://luizgcoelho.github.io/tempo-de-leito/)

## Principais conclusões

- **Poucas internações concentram os leitos.** Das 892.082 internações analisadas, 8,5% passam de 15 dias e somam 42,7% dos dias de leito. A mediana é de 3 dias.
- **A passagem pela UTI marca a maior diferença.** Passam de 15 dias 25,2% das internações com UTI e 6,6% das demais.
- **Infecções têm a maior mediana entre os capítulos de diagnóstico:** 7 dias.
- **A partir dos 60 anos, a internação longa é mais frequente:** 13,2%, contra 6,2% antes dessa idade.
- **Internar-se fora do próprio município quase não muda a duração:** a mediana é de 3 dias nos dois casos.

Isso é associação, não causa. A UTI, por exemplo, sinaliza casos mais graves.

![Cena do site: contadas em dias de leito, as internações com mais de 15 dias ocupam quase metade da altura](docs/imagens/dias-de-leito.png)

## Como funciona

```mermaid
flowchart LR
    A[DATASUS<br>12 arquivos .dbc] -->|Python| B[(raw)]
    B -->|dbt| C[staging]
    C -->|dbt| D[(marts<br>fato e dimensões)]
    D -->|dbt| E[respostas]
    E -->|Python<br>oculta grupos pequenos| F[JSON agregado]
    F --> G[Site estático<br>GitHub Pages]
```

| Etapa | Total |
|---|---|
| Linhas lidas e carregadas no `raw` | 926.269 |
| Internações no fato, com as continuações mensais unidas | 919.137 |
| Internações analisadas, sem o leito-dia | 892.082 |

**Tecnologias:** Python 3.13, PostgreSQL (preparado para o Supabase), dbt, pytest, GitHub Actions, Next.js com TypeScript e WebGL.

As cinco perguntas estão em [`transformacao/models/respostas`](transformacao/models/respostas) e são explicadas em [`docs/consultas.md`](docs/consultas.md).

## Como rodar

Pré-requisitos: Python 3.13, Node 24 e um PostgreSQL 15 ou mais novo. Um projeto gratuito do Supabase serve.

```bash
python -m venv .venv
.venv\Scripts\activate          # no Linux ou Mac: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env          # preencha com os dados do seu banco

python -m pipeline tudo         # os 12 meses, do download ao JSON
python -m pipeline mes 3        # só março; recarregar não duplica
```

O site usa os JSONs que já estão no repositório e não precisa de banco:

```bash
cd site
npm install
npm run dev
```

### Testes

```bash
pytest -q && ruff check .                       # Python
python -m pipeline modelos                      # modelos e testes do dbt
cd site && npm run build && npm run conferir    # site em celular e computador, nos dois temas
```

O último comando exige um build com `BASE_PATH=/tempo-de-leito` e o navegador do Playwright (`npx playwright install chromium`). A cada envio, o GitHub Actions roda os testes de Python e do dbt com uma amostra fictícia, em um banco descartável.

## Decisões técnicas

- **Uma internação é um número de AIH, não uma linha.** Internações longas geram um registro por mês; sem unir esses registros, justamente as longas seriam contadas errado.
- **Mediana e percentis no lugar da média,** que é puxada por poucas internações muito longas.
- **O site não acessa o banco.** Ele lê JSONs agregados: nada fica exposto e a hospedagem é gratuita.
- **Grupos com menos de 10 internações são ocultos,** e também os que permitiriam descobri-los por subtração.
- **Recarga em uma transação:** apaga e insere o mês inteiro, ou não muda nada.

Todas as decisões e seus motivos estão em [`docs/decisoes.md`](docs/decisoes.md).

## Limitações

- Os números contam internações, não pessoas. Quem se internou três vezes conta três vezes.
- 2025 é o ano de processamento. Algumas internações começaram antes.
- Só inclui o SUS e os hospitais do estado do Rio. Não há rede particular.
- Gravidade, espera por vaga e condição social não estão nos dados.
- Quando uma AIH é encerrada e outra é aberta para a mesma internação, o dado público não permite ligar as duas. Parte das longas é ainda mais longa.

## Como a IA foi usada

Defini a pergunta, o escopo, as regras de análise e a direção visual, e valido os dados. O código do pipeline e do site foi escrito com IA (Claude) sob a minha direção. As regras que ela seguiu estão em [`CLAUDE.md`](CLAUDE.md).

## Fonte

SIH/SUS, arquivos RD (AIH reduzida) do Rio de Janeiro, competências de janeiro a dezembro de 2025, publicados pelo DATASUS. Malha municipal do IBGE.

**Luiz Coelho** · [GitHub](https://github.com/LuizgCoelho) · [LinkedIn](https://www.linkedin.com/in/luizg-coelho)
