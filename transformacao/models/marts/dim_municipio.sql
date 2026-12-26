-- Municípios de residência ou de internação. Latitude e longitude são o centro
-- da área do município (IBGE) e só existem para o RJ.
with usado as (
    select municipio_residencia as codigo from {{ ref('stg_aih') }}
    union
    select municipio_internacao from {{ ref('stg_aih') }}
)

select
    usado.codigo as municipio_codigo,
    coalesce(m.nome, 'Não identificado') as nome,
    left(usado.codigo, 2) as uf_codigo,
    left(usado.codigo, 2) = '33' as fica_no_rj,
    m.latitude,
    m.longitude
from usado
left join {{ source('raw', 'municipio') }} as m on m.codigo = usado.codigo
