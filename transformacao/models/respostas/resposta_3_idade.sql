-- Pergunta 3: como a permanência muda com a idade, em especial a partir dos 60?
-- capitulo_ordem nulo = todos os diagnósticos; preenchido = só aquele capítulo,
-- para ver se o efeito da idade continua dentro do mesmo tipo de doença.
select
    faixa_etaria_id,
    faixa_etaria,
    a_partir_de_60,
    capitulo_ordem,
    capitulo,
    {{ resumo_permanencia() }}
from {{ ref('internacao_analisada') }}
group by grouping sets (
    (faixa_etaria_id, faixa_etaria, a_partir_de_60),
    (faixa_etaria_id, faixa_etaria, a_partir_de_60, capitulo_ordem, capitulo),
    (a_partir_de_60),
    (a_partir_de_60, capitulo_ordem, capitulo)
)
