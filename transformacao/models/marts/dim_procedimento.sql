select
    usado.codigo as procedimento_codigo,
    coalesce(p.descricao, 'Não identificado') as descricao,
    coalesce(p.grupo, 'Não identificado') as grupo,
    coalesce(p.subgrupo, 'Não identificado') as subgrupo
from (select distinct procedimento_codigo as codigo from {{ ref('stg_aih') }}) as usado
left join {{ ref('stg_procedimento') }} as p on p.codigo = usado.codigo
