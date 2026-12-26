# Decisões

Cada decisão com o motivo. Datas em dezembro de 2026.

## Dados e contagem

**Uma internação é um `N_AIH`, não uma linha do arquivo (26/12).** O dicionário diz que `IDENT` 5 é "longa permanência". Nos dados de 2025, essas AIHs aparecem uma vez por mês, com o mesmo `N_AIH` e no máximo 31 dias por registro. Nas 2.149 AIHs que se repetem, a data de internação, o hospital e o diagnóstico são sempre os mesmos. Contar linhas transformaria uma internação de um ano em doze internações de um mês. O teste `regra_uma_aih_uma_internacao` vigia essa premissa.

**Duas medidas de tempo.**
- `permanencia_dias`: da internação até a última saída conhecida. Responde "quanto durou". Pode começar antes de 2025.
- `dias_leito`: soma de `DIAS_PERM` nos registros de 2025. Responde "quanto do leito foi usado nesse conjunto de arquivos".

**Leito-dia fica fora da análise de permanência.** No leito-dia a pessoa volta para casa, mas o registro pode somar 30 dias corridos (mediana de 30 em aids e 27 em saúde mental). Misturar os dois faria o HIV parecer ter mediana maior do que tem nas internações com pernoite. As 27.055 internações continuam no `fato_internacao`; só a visão `internacao_analisada` as exclui.

**AIH encerrada por "permanência" continua na conta.** Em cerca de 6% das internações, o último motivo de saída (códigos 21 a 28) indica que a pessoa seguiu internada, possivelmente com outra AIH de número diferente. O dado público não permite ligar as duas com segurança, então essas durações estão subestimadas. Isso aparece nas limitações.

**Recorte por competência.** 2025 é o ano de processamento. Há internações que começaram antes, a mais antiga anos antes.

**CEP e data de nascimento não são carregados.** Ajudariam a identificar pessoas e nenhuma pergunta precisa deles.

**Dois capítulos da CID entram junto com Ouvidos.** "Códigos especiais" e "Não disponível" somam 7 internações. Sozinhos, seriam menores que o mínimo publicável.

**Distância é uma linha reta entre os centros dos municípios.** É uma aproximação: não é trajeto nem tempo de viagem.

## Pipeline

**Supabase no lugar do PostgreSQL em Docker (26/12, decisão do autor).** Continua sendo PostgreSQL, então SQL, dbt e Python não mudam. Impactos:
- cota de 500 MB no plano grátis: o `raw` guarda 21 das 113 colunas, o `staging` é `view` e só os `marts` ocupam espaço;
- o projeto pausa após dias sem uso, por isso o site lê JSON e nunca o banco;
- o GitHub Actions usa um PostgreSQL descartável, nunca o Supabase.

**Situação da carga (26/12).** O projeto no Supabase está criado, mas ainda vazio: falta a senha do banco no `.env`. Os JSONs publicados foram gerados pelo mesmo código em um PostgreSQL local de testes.

**O fato antigo é apagado antes de ser recriado.** O dbt mantém as duas versões por um instante, e o banco chegou a 498 MB em um teste local. Apagando antes, o pico cai e cabe na cota.

**`pyreaddbc` para ler `.dbc`.** Em dezembro de 2026, `datasus-dbc` só tinha versão pronta para Windows até o Python 3.12; `pyreaddbc` tinha até o 3.13. Nenhuma das duas tinha para o 3.14, por isso o projeto usa Python 3.13.

**Tudo em texto no `raw`.** Se uma data vier errada, a carga não quebra e o problema fica visível. A conversão é papel do `staging`.

**Recarga por "apagar e inserir" na mesma transação.** É a forma mais simples de não duplicar: ou o mês novo entra inteiro, ou o antigo fica como estava.

**Chaves naturais nas dimensões.** CID, CNES, SIGTAP e código do IBGE já são únicos e estáveis. Chaves artificiais só acrescentariam uma etapa.

**Calendário sem fuso horário.** O teste de relacionamento falhou no início: com fuso de São Paulo, o horário de verão deslocava a série e o último dia do ano sumia. A geração usa `timestamp` sem fuso.

## Publicação

**Mínimo de 10 internações, com supressão complementar.** Esconder só a célula pequena não basta quando dá para descobri-la subtraindo do total. Nesses casos a menor célula visível também some.

**A proteção é testada nos arquivos publicados (26/12).** A primeira versão dos JSONs deixava subtrair os grupos da CID do total de dois capítulos e chegar a restos de 8 e 7 internações. A exportação agora aplica a mesma supressão aos diagnósticos, e `tests/test_publicacao.py` refaz essas subtrações a cada envio.

**Medianas prontas para cada filtro.** Mediana não se recombina: a mediana de dois grupos não sai das medianas de cada um. O banco calcula todas as combinações com `cube`.

**Grãos calculados por grupo.** Cada partícula do site vale 100 internações. Elas são distribuídas a partir de contagens agregadas, não de registros individuais.

## Site

**Direção visual A, Sedimento (26/12, decisão do autor).** Foi escolhida entre três direções, guardadas em `docs/direcoes/`. O tempo vira camada: cada grão se deposita e as internações longas pesam mais.

**Verde só para o que passa de 15 dias e para o que é clicável.** Os tons terrosos ficam com o resto. O par principal foi verificado para daltonismo. Os gráficos sempre trazem rótulo ou tabela, então a cor nunca é a única pista.

**Bibliotecas do site, uma linha para cada:**
- Next.js e React: geram HTML pronto, com os números já dentro, para hospedar sem servidor.
- OGL: desenha os quase 9 mil grãos em WebGL com uma fração do peso do three.js, porque só precisamos de pontos.
- Fontsource: hospeda as fontes junto do site, sem chamar servidores de terceiros.
- Playwright, axe-core e Lighthouse: só no desenvolvimento, para conferir telas, acessibilidade e desempenho.

**Sem biblioteca de gráfico, mapa ou animação.** As barras são HTML, o mapa é um SVG com uma projeção de poucas linhas e a rolagem usa a posição da própria página. Menos código para baixar e para explicar.

**Rolagem define a cena.** Não há tempo escondido: parar de rolar para a animação, e voltar desfaz. Com `prefers-reduced-motion`, as cenas trocam sem movimento.

**Versão leve.** Em aparelhos com pouca memória ou poucos núcleos, cada grão passa a valer 300 internações e a legenda muda junto. Sem WebGL, um canvas 2D desenha as mesmas cenas.

**Eixo em raiz quadrada nas cenas de diagnóstico e UTI.** Quase tudo acontece nos primeiros dias; a escala abre espaço para eles, e o eixo mostra os valores.

**Município sem percentual no mapa.** Quando a parte interna do fluxo é pequena ou foi oculta por proteção, a parcela não é calculada e o mapa mostra "oculta".
