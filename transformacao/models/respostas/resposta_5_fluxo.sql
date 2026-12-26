-- Fluxos entre município de residência e de internação, para o mapa.
select
    municipio_residencia as origem,
    municipio_internacao as destino,
    max(distancia_km) as distancia_km,
    {{ resumo_permanencia() }}
from {{ ref('internacao_analisada') }}
where mora_no_rj
group by municipio_residencia, municipio_internacao
