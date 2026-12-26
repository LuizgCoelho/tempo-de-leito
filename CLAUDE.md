# Tempo de Leito

Pipeline e site sobre o que se associa a internações longas no SUS do RJ (SIH/SUS, competências de 2025).

## Regras
- Responder em português. Código do pipeline simples: o autor precisa explicá-lo em entrevista.
- Nunca inventar dado, conclusão ou nome de campo. Todo número do site vem de `site/public/dados/*.json`.
- Escrever "internações" ou "registros", nunca "pacientes", quando o número for de AIHs.
- Linguagem de associação, não de causa. Sem ranking de hospitais e sem recomendação clínica.
- Nada com menos de 10 internações é publicado (`pipeline/protecao.py`).
- Não mudar a stack sem explicar o impacto e pedir confirmação.
- Decisão nova: registrar em `docs/decisoes.md` com data e motivo.
- Senha só no `.env`. Dados brutos ficam em `dados/`, fora do Git.

## Comandos
- `python -m pipeline tudo`: 12 meses, do download ao JSON.
- `python -m pipeline mes 3`: um mês. `python -m pipeline modelos`: só dbt e JSON.
- `pytest -q` e `ruff check .`: testes e lint.
- `cd site && npm run dev`: site local. `npm run build`: exportação estática.

## Mapa
- `pipeline/`: Python (baixar, ler, carregar, conferir, exportar).
- `transformacao/`: dbt (`staging` → `marts` → `respostas`).
- `site/`: Next.js estático (`lib/cenas.ts` posiciona os grãos, `lib/desenho.ts` desenha). Publicado por `.github/workflows/site.yml`.
- `docs/`: decisões, direções visuais e explicação das consultas.
