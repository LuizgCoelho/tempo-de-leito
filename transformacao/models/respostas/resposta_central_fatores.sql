-- Pergunta central: o que mais se associa a internações longas?
-- Cada fator divide as internações em dois grupos; compara-se um com o outro.
-- É associação: UTI, por exemplo, indica gravidade, não causa a demora.
select
    fator.ordem,
    fator.nome as fator,
    fator.presente,
    {{ resumo_permanencia() }}
from {{ ref('internacao_analisada') }} as i
cross join lateral (
    values
    (1, 'Passou pela UTI', i.usou_uti),
    (2, 'Transtorno mental como diagnóstico', i.capitulo_ordem = 5),
    (3, 'Infecção como diagnóstico', i.capitulo_ordem = 1),
    (4, 'Entrada por urgência', i.carater = 'Urgência'),
    (5, '60 anos ou mais', i.a_partir_de_60),
    (6, 'Internação fora do município onde mora', i.fora_do_municipio)
) as fator (ordem, nome, presente)
group by fator.ordem, fator.nome, fator.presente
