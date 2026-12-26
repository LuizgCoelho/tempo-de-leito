-- Camada raw: os dados como vieram, em texto, com a origem de cada linha.
create schema if not exists raw;

create table if not exists raw.aih (
    arquivo_origem text not null,
    linha_arquivo  integer not null,
    carregado_em   timestamptz not null default now(),
    ano_cmpt text, mes_cmpt text, n_aih text, ident text, espec text, car_int text,
    cobranca text, dt_inter text, dt_saida text, dias_perm text, uti_mes_to text,
    diag_princ text, proc_rea text, cod_idade text, idade text, sexo text, morte text,
    cnes text, munic_res text, munic_mov text, val_tot text,
    primary key (arquivo_origem, linha_arquivo)
);

-- Uma linha por arquivo carregado: é daqui que sai a conferência de totais.
create table if not exists raw.cargas (
    arquivo_origem    text primary key,
    publicado_em      timestamptz not null,
    linhas_lidas      integer not null,
    linhas_carregadas integer not null,
    linhas_rejeitadas integer not null,
    carregado_em      timestamptz not null default now()
);

create table if not exists raw.rejeitadas (
    arquivo_origem text not null,
    linha_arquivo  integer not null,
    motivo         text not null,
    primary key (arquivo_origem, linha_arquivo)
);

create table if not exists raw.cid (codigo text primary key, descricao text not null);
create table if not exists raw.cid_faixa (
    tipo text not null, ordem integer not null, nome text not null,
    inicio text not null, fim text not null,
    primary key (tipo, ordem, inicio)
);
create table if not exists raw.procedimento (codigo text primary key, descricao text not null);
create table if not exists raw.procedimento_grupo (codigo text primary key, descricao text not null);
create table if not exists raw.estabelecimento (cnes text primary key, nome text not null);
create table if not exists raw.municipio (
    codigo text primary key, nome text not null, uf text not null,
    latitude numeric, longitude numeric
);
create table if not exists raw.codigo (
    campo text not null, codigo text not null, descricao text not null,
    primary key (campo, codigo)
);
