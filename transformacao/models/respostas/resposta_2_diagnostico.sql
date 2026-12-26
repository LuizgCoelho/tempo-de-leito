-- Pergunta 2: que diagnósticos têm maior mediana e quais somam mais dias de leito?
-- Duas leituras: capítulo da CID (visão geral) e grupo (mais específico).
select
    'capitulo' as nivel,
    capitulo_ordem as codigo,
    capitulo as nome,
    capitulo,
    {{ resumo_permanencia() }}
from {{ ref('internacao_analisada') }}
group by capitulo_ordem, capitulo

union all

select
    'grupo' as nivel,
    grupo_ordem as codigo,
    grupo as nome,
    capitulo,
    {{ resumo_permanencia() }}
from {{ ref('internacao_analisada') }}
group by grupo_ordem, grupo, capitulo
