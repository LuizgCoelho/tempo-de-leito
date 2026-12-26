-- Cada resposta que divide todas as internações precisa somar o mesmo total.
with base as (select count(*) as n from {{ ref('internacao_analisada') }}),
somas as (
    select 'distribuicao' as resposta, sum(internacoes) as n from {{ ref('resposta_1_distribuicao') }}
    union all
    select 'capitulo', sum(internacoes) from {{ ref('resposta_2_diagnostico') }} where nivel = 'capitulo'
    union all
    select 'grupo', sum(internacoes) from {{ ref('resposta_2_diagnostico') }} where nivel = 'grupo'
    union all
    select 'idade', sum(internacoes) from {{ ref('resposta_3_idade') }}
    where faixa_etaria_id is not null and capitulo_ordem is null
)
select somas.* from somas cross join base where somas.n <> base.n
