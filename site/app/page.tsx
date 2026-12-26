import { Caminho } from "@/componentes/Caminho";
import { Explorar } from "@/componentes/Explorar";
import { Historia } from "@/componentes/Historia";
import { Mapa } from "@/componentes/Mapa";
import { Resposta } from "@/componentes/Resposta";
import { Tabela } from "@/componentes/Tabela";
import { Trilho } from "@/componentes/Trilho";
import { data, dias, numero, pct } from "@/lib/formato";
import { ler } from "@/lib/servidor";
import type { DadosPipeline, Historia as DadosHistoria, Resumo } from "@/lib/tipos";

export default function Pagina() {
  const resumo = ler<Resumo>("resumo");
  const historia = ler<DadosHistoria>("historia");
  const pipeline = ler<DadosPipeline>("pipeline");

  const { geral, longas: [mais15, mais30], periodo } = resumo;
  const ano = periodo.inicio.slice(0, 4);
  const fator = (nome: string, presente: boolean) => resumo.fatores.find((f) => f.fator === nome && f.presente === presente)!;
  const uti = fator("Passou pela UTI", true), semUti = fator("Passou pela UTI", false);
  const idoso = fator("60 anos ou mais", true), jovem = fator("60 anos ou mais", false);
  const capitulos = historia.diagnosticos.filter((d) => d.nivel === "capitulo");
  const maiorMediana = capitulos.reduce((a, b) => (b.mediana > a.mediana ? b : a));
  const maisLeito = capitulos.reduce((a, b) => (b.diasLeito > a.diasLeito ? b : a));
  const bebes = historia.idades.find((f) => f.id === 1)!;
  const octogenario = historia.idades.find((f) => f.id === 10)!;
  const [bruto, , fato, analise] = pipeline.etapas;
  // O navegador só precisa dos capítulos para as cenas; os grupos ficam no HTML da resposta.
  const paraCenas = { ...historia, diagnosticos: capitulos };

  const textos = [
    <div key="abertura" className="texto abertura">
      <h1>O que mais prolonga as internações no SUS do Rio?</h1>
      <p className="lide">
        As internações longas aparecem mais junto de UTI, de infecções e da idade a partir de 60 anos. Das {numero(geral.internacoes)} internações de {ano}, só <b>{pct(mais15.pct_internacoes)}</b> passaram
        de 15 dias. Elas ocuparam <b>{pct(mais15.pct_dias_leito)}</b> dos dias de leito.
      </p>
    </div>,
    <div key="distribuicao" className="texto">
      <h2>Metade das internações termina em até {dias(geral.mediana)}.</h2>
      <p>Nove em cada dez terminam em até {dias(geral.p90)}. A média é de {dias(geral.media)}, puxada para cima por poucas internações muito longas. Por isso, aqui a medida principal é a mediana.</p>
      <Tabela titulo="Ver a distribuição em tabela" colunas={["Dias", "Internações", "Acumulado"]}
        linhas={historia.distribuicao.map((d) => [d.dias > 60 ? "Mais de 60" : d.dias, numero(d.n), pct(d.acumulado)])} />
    </div>,
    <div key="longas" className="texto">
      <h2>Uma minoria passa de 15 dias.</h2>
      <p>São {numero(mais15.internacoes)} internações, {pct(mais15.pct_internacoes)} do total. Dentro delas, {numero(mais30.internacoes)} passam de 30 dias.</p>
    </div>,
    <div key="camadas" className="texto">
      <h2>Contadas uma a uma, as longas são uma camada fina.</h2>
      <p>Empilhe todas as internações: as que passam de 15 dias cabem em {pct(mais15.pct_internacoes)} da altura.</p>
    </div>,
    <div key="peso" className="texto">
      <h2>Contadas em dias de leito, ocupam {pct(mais15.pct_dias_leito)}.</h2>
      <p>Os grãos são os mesmos. O que muda é o peso: cada um cresce conforme o tempo que ocupou o leito. As que passam de 30 dias, sozinhas, somam {pct(mais30.pct_dias_leito)}.</p>
    </div>,
    <div key="diagnostico" className="texto">
      <h2>{maiorMediana.nome} têm a maior mediana: {dias(maiorMediana.mediana)}.</h2>
      <p>{maisLeito.nome} fica em {dias(maisLeito.mediana)}, mas é tão comum que lidera em dias de leito: {numero(maisLeito.diasLeito)}. O gráfico mostra os grupos de diagnóstico que mais ocupam leitos.</p>
      <Tabela titulo="Ver todos os diagnósticos em tabela" colunas={["Diagnóstico", "Internações", "Mediana (dias)", "Mais de 15 dias", "Dias de leito"]}
        linhas={capitulos.map((d) => [d.nome, numero(d.n), numero(d.mediana), d.mais15 === null ? "oculto" : pct(d.mais15), numero(d.diasLeito)])} />
    </div>,
    <div key="idade" className="texto">
      <h2>A partir dos 60 anos, a internação longa é {numero(idoso.mais15! / jovem.mais15!, 1)} vezes mais frequente.</h2>
      <p>{pct(idoso.mais15!)} passam de 15 dias, contra {pct(jovem.mais15!)} antes dessa idade. A parcela sobe a cada faixa desde os 20 anos e chega a {pct(octogenario.mais15!)} aos 80. Bebês com menos de 1 ano também ficam acima da média: {pct(bebes.mais15!)}.</p>
      <Tabela titulo="Ver as idades em tabela" colunas={["Idade", "Internações", "Mediana (dias)", "Mais de 15 dias"]}
        linhas={historia.idades.filter((f) => f.id !== null).map((f) => [f.nome!, numero(f.n), numero(f.mediana), pct(f.mais15!)])} />
    </div>,
    <div key="uti" className="texto">
      <h2>A passagem pela UTI marca a maior diferença.</h2>
      <p>Mediana de {dias(uti.mediana)}, contra {dias(semUti.mediana)} sem UTI. Passam de 15 dias {pct(uti.mais15!)} das internações com UTI e {pct(semUti.mais15!)} das demais. A UTI sinaliza casos graves; os dados não dizem que ela causa a demora.</p>
    </div>,
  ];

  return (
    <>
      <a className="pular" href="#resposta">Pular a animação e ir para a resposta</a>
      <Trilho />
      <main>
        <Historia historia={paraCenas} resumo={resumo} textos={textos} />

        <section className="bloco" id="resposta">
          <h2>O que acompanha as internações longas</h2>
          <p className="lide">Cada linha compara dois grupos de internações. Quanto mais longe um ponto do outro, mais a característica separa as longas das curtas. Isso é associação, não causa.</p>
          <Resposta resumo={resumo} historia={historia} />
        </section>

        <section className="bloco largo" id="mapa">
          <h2>Para onde se vai quando é preciso internar</h2>
          <p className="lide">Escolha um município no mapa ou na lista para ver os fluxos entre a cidade onde a pessoa mora e a cidade onde foi internada.</p>
          <Mapa />
        </section>

        <section className="bloco largo" id="explorar">
          <h2>Faça o seu recorte</h2>
          <p className="lide">Os três gráficos também são filtros. O endereço da página guarda a sua escolha, então dá para compartilhar.</p>
          <Explorar />
        </section>

        <section className="bloco largo" id="pipeline">
          <h2>De {numero(bruto.linhas)} linhas a esta página</h2>
          <p className="lide">Python carrega, PostgreSQL guarda e dbt transforma e testa. Escolha uma camada para ver o que acontece nela e um trecho do código que roda de verdade.</p>
          <Caminho dados={pipeline} />
          <Tabela titulo="Ver as cargas mês a mês" colunas={["Arquivo", "Lidas", "Carregadas", "Rejeitadas", "Publicado em"]}
            linhas={pipeline.cargas.map((c) => [c.arquivo, numero(c.lidas), numero(c.carregadas), numero(c.rejeitadas), data(c.publicadoEm)])} />
        </section>

        <section className="bloco" id="metodo">
          <h2>Método e limitações</h2>
          <dl className="metodo">
            <div><dt>Internação não é pessoa</dt><dd>A unidade é a AIH, a autorização de internação. Quem se internou três vezes conta três vezes. Longas permanências geram um registro por mês; eles foram unidos pelo número da AIH.</dd></div>
            <div><dt>O mês é o do processamento</dt><dd>{ano} é o ano em que a conta foi processada, não necessariamente o da internação. Algumas começaram antes.</dd></div>
            <div><dt>Só o SUS, só o estado do Rio</dt><dd>Internações particulares e por plano de saúde não aparecem. Também ficam de fora moradores do Rio internados em outros estados.</dd></div>
            <div><dt>Leito-dia fica fora</dt><dd>São {numero(fato.linhas - analise.linhas)} internações em que a pessoa dorme em casa. O registro soma dias corridos e distorceria a permanência.</dd></div>
            <div><dt>Associação não é causa</dt><dd>Os dados mostram o que aparece junto com internações longas. Gravidade, vaga de retaguarda e condição social não estão nos registros.</dd></div>
            <div><dt>Algumas longas são ainda mais longas</dt><dd>Quando a AIH é encerrada e outra é aberta para a mesma internação, o dado público não permite ligar as duas.</dd></div>
            <div><dt>Grupos pequenos são ocultos</dt><dd>Nada com menos de {resumo.minimoPublicado} internações é publicado, nem o que permitiria chegar a esse número por subtração.</dd></div>
            <div><dt>Os grãos são uma aproximação</dt><dd>Cada um representa {resumo.internacoesPorGrao} internações, arredondadas a partir de totais por grupo. As medianas e os percentuais vêm do banco, não dos grãos.</dd></div>
          </dl>
          <p className="nota">Fonte: {resumo.fonte}. {periodo.arquivos} arquivos do Rio de Janeiro, competências de {ano}, publicados até {data(periodo.publicado_em)}. Malha municipal: IBGE. Dados gerados em {data(resumo.geradoEm)}.</p>
        </section>

        <section className="bloco" id="sobre">
          <h2>Sobre</h2>
          <p className="lide">Sou Luiz Coelho, estudante de Análise e Desenvolvimento de Sistemas, e este é um projeto de portfólio em engenharia de dados.</p>
          <p>Defini a pergunta, o escopo, as regras de análise e a direção visual, e valido os dados. O código, incluindo este front-end, foi construído com IA sob a minha direção. As decisões e seus motivos estão registrados no repositório.</p>
          <p className="ligacoes">
            <a href="https://github.com/LuizgCoelho/tempo-de-leito">Código no GitHub</a>
            <a href="https://github.com/LuizgCoelho">Perfil no GitHub</a>
            <a href="https://www.linkedin.com/in/luizg-coelho">LinkedIn</a>
          </p>
        </section>
      </main>
    </>
  );
}
