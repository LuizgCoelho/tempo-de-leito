{{ config(post_hook="analyze {{ this }}") }}
-- Uma linha por internação (N_AIH). Internações longas geram um registro por
-- mês, todos com o mesmo N_AIH e a mesma data de internação; aqui eles viram um.
with ordenado as (
    select
        *,
        row_number() over (partition by numero_aih order by data_saida, competencia, linha_arquivo) as do_inicio,
        row_number() over (partition by numero_aih order by data_saida desc, competencia desc, linha_arquivo desc) as do_fim
    from {{ ref('stg_aih') }}
),

totais as (
    select
        numero_aih,
        count(*) as qtd_registros,
        max(data_saida) as data_saida,
        sum(dias_no_registro) as dias_leito,
        sum(dias_uti) as dias_uti,
        sum(valor_registrado) as valor_registrado
    from ordenado
    group by numero_aih
)

select
    i.numero_aih,
    i.data_internacao,
    t.data_saida,
    i.diagnostico_codigo,
    i.procedimento_codigo,
    i.cnes,
    i.municipio_residencia,
    i.municipio_internacao,
    f.faixa_etaria_id::smallint as faixa_etaria_id,
    i.sexo,
    i.carater,
    i.tipo_leito,
    -- Permanência = a pessoa seguiu internada depois do último registro conhecido.
    u.desfecho,
    -- Quanto tempo a internação durou, do primeiro dia à última saída conhecida.
    t.data_saida - i.data_internacao as permanencia_dias,
    -- Quantos dias foram registrados nos arquivos de 2025.
    t.dias_leito::integer as dias_leito,
    t.dias_uti::integer as dias_uti,
    t.qtd_registros::smallint as qtd_registros,
    t.valor_registrado
from ordenado as i
inner join totais as t on t.numero_aih = i.numero_aih
inner join ordenado as u on u.numero_aih = i.numero_aih and u.do_fim = 1
left join {{ ref('faixa_etaria') }} as f on i.idade_anos between f.idade_minima and f.idade_maxima
where i.do_inicio = 1
