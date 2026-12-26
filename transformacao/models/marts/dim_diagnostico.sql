-- Só os códigos usados. Código fora da tabela oficial aparece como não identificado.
select
    usado.codigo as diagnostico_codigo,
    coalesce(d.descricao, 'Não identificado') as descricao,
    coalesce(d.categoria, left(usado.codigo, 3)) as categoria,
    coalesce(d.capitulo_ordem, 23) as capitulo_ordem,
    coalesce(d.capitulo, 'Não disponível') as capitulo,
    coalesce(d.grupo_ordem, 0) as grupo_ordem,
    coalesce(d.grupo, 'Não identificado') as grupo
from (select distinct diagnostico_codigo as codigo from {{ ref('stg_aih') }}) as usado
left join {{ ref('stg_diagnostico') }} as d on d.codigo = usado.codigo
