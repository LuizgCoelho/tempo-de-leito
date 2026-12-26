-- Base da regra de contagem: registros com o mesmo N_AIH têm a mesma data de
-- internação, o mesmo hospital e o mesmo diagnóstico.
select numero_aih
from {{ ref('stg_aih') }}
group by numero_aih
having count(distinct data_internacao) > 1 or count(distinct cnes) > 1 or count(distinct diagnostico_codigo) > 1
