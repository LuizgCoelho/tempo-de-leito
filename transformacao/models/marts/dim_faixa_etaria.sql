select faixa_etaria_id::smallint as faixa_etaria_id, nome, idade_minima, idade_maxima, a_partir_de_60
from {{ ref('faixa_etaria') }}
