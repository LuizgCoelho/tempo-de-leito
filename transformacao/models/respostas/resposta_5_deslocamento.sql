-- Pergunta 5: quem se interna fora do município onde mora fica mais tempo?
-- Só residentes no RJ, porque a distância depende da malha do estado.
select
    case
        when not fora_do_municipio then 0
        when distancia_km < 25 then 1
        when distancia_km < 50 then 2
        when distancia_km < 100 then 3
        else 4
    end as ordem,
    case
        when not fora_do_municipio then 'No próprio município'
        when distancia_km < 25 then 'Fora, até 25 km'
        when distancia_km < 50 then 'Fora, de 25 a 50 km'
        when distancia_km < 100 then 'Fora, de 50 a 100 km'
        else 'Fora, 100 km ou mais'
    end as deslocamento,
    percentile_cont(0.5) within group (order by distancia_km) as distancia_mediana_km,
    {{ resumo_permanencia() }}
from {{ ref('internacao_analisada') }}
where mora_no_rj
group by 1, 2
