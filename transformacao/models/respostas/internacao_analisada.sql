{{ config(materialized='view') }}
-- Base das cinco respostas: o fato com os nomes das dimensões, sem leito-dia.
-- No leito-dia a pessoa não dorme no hospital, mas o registro pode somar 30
-- dias corridos; misturar os dois distorceria a mediana (ver docs/decisoes.md).
select
    f.numero_aih,
    f.permanencia_dias,
    f.dias_leito,
    f.sexo,
    f.carater,
    f.tipo_leito,
    f.desfecho,
    f.dias_uti > 0 as usou_uti,
    -- Dois capítulos sem conteúdo clínico somam menos de 10 internações. Entram
    -- junto com Ouvidos, o menor capítulo, para nenhum grupo publicado ser mínimo.
    case when d.capitulo_ordem in (22, 23) then 8 else d.capitulo_ordem end as capitulo_ordem,
    case when d.capitulo_ordem in (8, 22, 23) then 'Ouvidos e códigos especiais' else d.capitulo end as capitulo,
    d.grupo_ordem,
    d.grupo,
    f.faixa_etaria_id,
    i.nome as faixa_etaria,
    i.a_partir_de_60,
    f.municipio_residencia,
    f.municipio_internacao,
    r.fica_no_rj as mora_no_rj,
    f.municipio_residencia <> f.municipio_internacao as fora_do_municipio,
    -- Distância em linha reta entre os centros dos municípios (haversine).
    round((
        2 * 6371 * asin(sqrt(
            power(sin(radians(h.latitude - r.latitude) / 2), 2)
            + cos(radians(r.latitude)) * cos(radians(h.latitude))
            * power(sin(radians(h.longitude - r.longitude) / 2), 2)
        ))
    )::numeric, 1) as distancia_km
from {{ ref('fato_internacao') }} as f
inner join {{ ref('dim_diagnostico') }} as d on d.diagnostico_codigo = f.diagnostico_codigo
inner join {{ ref('dim_faixa_etaria') }} as i on i.faixa_etaria_id = f.faixa_etaria_id
inner join {{ ref('dim_municipio') }} as r on r.municipio_codigo = f.municipio_residencia
inner join {{ ref('dim_municipio') }} as h on h.municipio_codigo = f.municipio_internacao
where f.tipo_leito not like 'Leito Dia%'
