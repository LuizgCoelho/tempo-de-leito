select
    usado.cnes,
    coalesce(e.nome, 'Não identificado') as nome,
    usado.municipio_codigo
from (
    select cnes, max(municipio_internacao) as municipio_codigo from {{ ref('stg_aih') }} group by cnes
) as usado
left join {{ source('raw', 'estabelecimento') }} as e on e.cnes = usado.cnes
