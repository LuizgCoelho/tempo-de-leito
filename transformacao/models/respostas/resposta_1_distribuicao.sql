-- Pergunta 1: como as internações se distribuem por tempo de permanência?
-- Um dia por linha até 60; acima disso, tudo junto na linha 61.
select
    least(permanencia_dias, 61) as dias,
    count(*) as internacoes,
    sum(dias_leito) as dias_leito,
    round(100.0 * count(*) / sum(count(*)) over (), 3) as pct_internacoes,
    round(100.0 * sum(count(*)) over (order by least(permanencia_dias, 61)) / sum(count(*)) over (), 3) as pct_acumulado
from {{ ref('internacao_analisada') }}
group by least(permanencia_dias, 61)
