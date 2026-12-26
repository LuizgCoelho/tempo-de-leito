-- Pergunta 4: que parcela passa de 15 e de 30 dias, e quanto do leito ela ocupa?
-- Os cortes são critérios desta análise, não definições oficiais.
select
    corte.dias as corte_dias,
    count(*) filter (where i.permanencia_dias > corte.dias) as internacoes,
    round(100.0 * count(*) filter (where i.permanencia_dias > corte.dias) / count(*), 2) as pct_internacoes,
    sum(i.dias_leito) filter (where i.permanencia_dias > corte.dias) as dias_leito,
    round(100.0 * sum(i.dias_leito) filter (where i.permanencia_dias > corte.dias) / sum(i.dias_leito), 2) as pct_dias_leito
from {{ ref('internacao_analisada') }} as i
cross join (values (15), (30)) as corte (dias)
group by corte.dias
