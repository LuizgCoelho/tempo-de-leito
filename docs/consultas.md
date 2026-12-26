# As consultas, explicadas

As respostas ficam em `transformacao/models/respostas/`. Todas partem de `internacao_analisada`, que junta o fato às dimensões e tira o leito-dia.

## A peça que se repete: `resumo_permanencia()`

É uma macro do dbt, um pedaço de SQL reaproveitado. `percentile_cont(0.5) within group (order by permanencia_dias)` põe as internações em fila, da mais curta à mais longa, e pega a do meio: a mediana. `count(*) filter (where permanencia_dias > 15)` conta só as linhas que passam na condição.

**Por que não a média?** Algumas internações duram anos e puxam a média para cima. A mediana não se abala com elas.

## 1. Distribuição (`resposta_1_distribuicao`)

`least(permanencia_dias, 61)` junta tudo acima de 60 dias em uma linha só. `sum(count(*)) over ()` é uma função de janela: soma o total sem perder as linhas, o que permite calcular o percentual. Com `order by`, a mesma soma vira acumulada.

## 2. Diagnóstico (`resposta_2_diagnostico`)

Duas consultas unidas por `union all`: uma por capítulo da CID e outra por grupo. A mediana mostra onde cada internação demora. `dias_leito` mostra onde o conjunto pesa mais. As duas listas são diferentes, e essa diferença é a resposta.

## 3. Idade (`resposta_3_idade`)

`grouping sets` faz vários `group by` de uma vez: por faixa, por faixa e capítulo, por "60 ou mais". Olhar dentro do capítulo mostra se a idade ainda pesa quando a doença é parecida.

## 4. Longas (`resposta_4_longas`)

`cross join (values (15), (30))` repete a conta para cada corte. Compare as duas porcentagens: a das internações e a dos dias de leito.

## 5. Deslocamento (`resposta_5_deslocamento`, `_ajustada`, `_fluxo`)

A distância usa a fórmula de haversine, que mede a linha reta sobre a superfície da Terra. Quem viaja costuma ter outro perfil de doença. Por isso a versão ajustada recalcula quem ficou no próprio município como se tivesse a mistura de diagnóstico e idade de quem saiu. O nome disso é padronização direta.

## Pergunta central (`resposta_central_fatores`)

`cross join lateral` cria seis cópias de cada internação, uma por fator, marcando se ele está presente. Um único `group by` compara os dois lados de todos os fatores. É associação: a UTI indica gravidade, não prova que causa a demora.

## O fato (`fato_internacao`)

`row_number() over (partition by numero_aih order by data_saida)` numera os registros de cada internação. O número 1 traz os dados de entrada; o último traz o desfecho. O restante é somado.
