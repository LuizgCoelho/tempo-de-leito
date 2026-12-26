{# Medidas usadas em todas as respostas. Mediana e percentis porque o tempo de
   permanência é assimétrico: poucas internações muito longas puxam a média. #}
{% macro resumo_permanencia() %}
    count(*) as internacoes,
    percentile_cont(0.25) within group (order by permanencia_dias) as p25,
    percentile_cont(0.50) within group (order by permanencia_dias) as mediana,
    percentile_cont(0.75) within group (order by permanencia_dias) as p75,
    percentile_cont(0.90) within group (order by permanencia_dias) as p90,
    round(avg(permanencia_dias), 2) as media,
    sum(dias_leito) as dias_leito,
    round(100.0 * count(*) filter (where permanencia_dias > 15) / count(*), 2) as pct_mais_15,
    round(100.0 * count(*) filter (where permanencia_dias > 30) / count(*), 2) as pct_mais_30
{% endmacro %}
