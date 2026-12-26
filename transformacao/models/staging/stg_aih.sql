-- Um registro por linha do arquivo, com tipos corrigidos e códigos traduzidos.
select
    a.arquivo_origem,
    a.linha_arquivo,
    to_date(a.ano_cmpt || a.mes_cmpt, 'YYYYMM') as competencia,
    a.n_aih as numero_aih,
    a.ident = '5' as registro_de_longa_permanencia,
    to_date(a.dt_inter, 'YYYYMMDD') as data_internacao,
    to_date(a.dt_saida, 'YYYYMMDD') as data_saida,
    a.dias_perm::integer as dias_no_registro,
    a.uti_mes_to::integer as dias_uti,
    a.diag_princ as diagnostico_codigo,
    a.proc_rea as procedimento_codigo,
    a.cnes,
    a.munic_res as municipio_residencia,
    a.munic_mov as municipio_internacao,
    -- IDADE depende de COD_IDADE: 4 = anos, 5 = 100 anos ou mais; os demais
    -- códigos medem dias ou meses, ou seja, menos de 1 ano.
    case a.cod_idade
        when '4' then a.idade::integer
        when '5' then 100 + a.idade::integer
        when '2' then 0
        when '3' then 0
    end as idade_anos,
    case a.sexo when '1' then 'Masculino' when '3' then 'Feminino' else 'Ignorado' end as sexo,

    regexp_replace(leito.descricao, '^\d+-', '') as tipo_leito,
    regexp_replace(carater.descricao, '^\d+ ', '') as carater,
    saida.descricao as motivo_saida,
    case
        when a.morte = '1' then 'Óbito'
        when a.cobranca like '2%' then 'Permanência'
        when a.cobranca = '31' then 'Transferência'
        when a.cobranca = '51' then 'Encerramento administrativo'
        else 'Alta'
    end as desfecho,
    a.val_tot::numeric(14, 2) as valor_registrado
from {{ source('raw', 'aih') }} as a
left join {{ source('raw', 'codigo') }} as leito on leito.campo = 'ESPEC' and leito.codigo = a.espec
left join {{ source('raw', 'codigo') }} as carater on carater.campo = 'CAR_INT' and carater.codigo = a.car_int
left join {{ source('raw', 'codigo') }} as saida on saida.campo = 'COBRANCA' and saida.codigo = a.cobranca
