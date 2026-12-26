-- O código do SIGTAP é hierárquico: 2 dígitos dizem o grupo, 4 o subgrupo.
select
    p.codigo,
    p.descricao,
    coalesce(g.descricao, 'Não identificado') as grupo,
    coalesce(s.descricao, 'Não identificado') as subgrupo
from {{ source('raw', 'procedimento') }} as p
left join {{ source('raw', 'procedimento_grupo') }} as g on g.codigo = left(p.codigo, 2)
left join {{ source('raw', 'procedimento_grupo') }} as s on s.codigo = left(p.codigo, 4)
