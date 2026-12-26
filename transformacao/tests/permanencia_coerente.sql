-- Permanência não pode ser negativa, e os dias registrados em 2025 não podem
-- passar da duração total (a sobra de 1 é o dia em que um registro vira outro).
select numero_aih, permanencia_dias, dias_leito
from {{ ref('fato_internacao') }}
where permanencia_dias < 0 or dias_leito < 0 or dias_leito > permanencia_dias + 1
