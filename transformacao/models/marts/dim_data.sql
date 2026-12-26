-- Calendário do primeiro dia de internação ao último dia de saída.
-- O ::timestamp evita o fuso horário: com ele, os dias em que o horário de verão
-- começava deslocavam a série em uma hora e o último dia sumia.
with limites as (
    select min(data_internacao) as inicio, max(data_saida) as fim from {{ ref('fato_internacao') }}
)

select
    dia::date as data,
    extract(year from dia)::integer as ano,
    extract(month from dia)::integer as mes,
    extract(isodow from dia)::integer as dia_da_semana,
    extract(isodow from dia) >= 6 as fim_de_semana
from limites, generate_series(limites.inicio::timestamp, limites.fim::timestamp, interval '1 day') as dia
