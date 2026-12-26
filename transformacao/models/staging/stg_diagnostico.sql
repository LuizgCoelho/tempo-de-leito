-- Cada código CID com seu capítulo e grupo. A tabela oficial traz faixas
-- ("A00" a "B99"); quando duas servem, vale a mais específica.
select
    c.codigo,
    c.descricao,
    left(c.codigo, 3) as categoria,
    capitulo.ordem as capitulo_ordem,
    coalesce(rotulo.nome_curto, 'Não identificado') as capitulo,
    grupo.ordem as grupo_ordem,
    coalesce(grupo.nome, 'Não identificado') as grupo
from {{ source('raw', 'cid') }} as c
left join lateral (
    select f.ordem from {{ source('raw', 'cid_faixa') }} as f
    where f.tipo = 'capitulo' and left(c.codigo, 3) between f.inicio and f.fim
    order by f.inicio desc, f.fim limit 1
) as capitulo on true
left join lateral (
    select f.ordem, f.nome from {{ source('raw', 'cid_faixa') }} as f
    where f.tipo = 'grupo' and left(c.codigo, 3) between f.inicio and f.fim
    order by f.inicio desc, f.fim limit 1
) as grupo on true
left join {{ ref('capitulo_rotulo') }} as rotulo on rotulo.ordem = capitulo.ordem
