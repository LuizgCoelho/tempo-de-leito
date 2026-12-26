-- Falha se algum registro do raw se perdeu ou foi contado duas vezes no fato.
select r.registros, f.registros as no_fato, r.dias, f.dias as dias_no_fato
from (select count(*) as registros, sum(dias_perm::integer) as dias from {{ source('raw', 'aih') }}) as r
cross join (select sum(qtd_registros) as registros, sum(dias_leito) as dias from {{ ref('fato_internacao') }}) as f
where r.registros <> f.registros or r.dias <> f.dias
