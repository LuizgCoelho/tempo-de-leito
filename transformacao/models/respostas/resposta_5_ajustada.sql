-- Quem viaja para se internar tem outro perfil de doença e idade. Para comparar
-- de forma mais justa, recalculamos quem ficou no próprio município como se
-- tivesse a mesma mistura de diagnóstico e idade de quem saiu.
with por_perfil as (
    select
        capitulo_ordem,
        faixa_etaria_id,
        count(*) filter (where fora_do_municipio) as n_fora,
        count(*) filter (where not fora_do_municipio) as n_dentro,
        avg((permanencia_dias > 15)::integer) filter (where fora_do_municipio) as longas_fora,
        avg((permanencia_dias > 15)::integer) filter (where not fora_do_municipio) as longas_dentro
    from {{ ref('internacao_analisada') }}
    where mora_no_rj
    group by capitulo_ordem, faixa_etaria_id
)

select
    round(100 * sum(longas_dentro * n_dentro) / sum(n_dentro), 2) as pct_mais_15_dentro,
    round(100 * sum(longas_fora * n_fora) / sum(n_fora), 2) as pct_mais_15_fora,
    round(100 * sum(longas_dentro * n_fora) / sum(n_fora), 2) as pct_mais_15_dentro_com_perfil_de_fora
from por_perfil
where n_fora > 0 and n_dentro > 0
