"""Download dos arquivos públicos do DATASUS (FTP) e do IBGE (HTTP)."""

import logging
import os
import time
import zipfile
from datetime import UTC, datetime
from ftplib import FTP, all_errors
from pathlib import Path
from urllib.request import urlopen

from pipeline.config import ANO, PASTA_APOIO, PASTA_BRUTO, UF

log = logging.getLogger(__name__)

SERVIDOR = "ftp.datasus.gov.br"
PASTA_FTP = "/dissemin/publicos/SIHSUS/200801_"
IBGE = "https://servicodados.ibge.gov.br/api"
URL_MALHA = (
    f"{IBGE}/v3/malhas/estados/33?formato=application/vnd.geo%2Bjson&intrarregiao=municipio&qualidade=intermediaria"
)
URL_MUNICIPIOS = f"{IBGE}/v1/localidades/estados/33/municipios"


def nome_do_arquivo(mes: int, ano: int = ANO, uf: str = UF) -> str:
    """Nome oficial do arquivo RD, por exemplo RDRJ2501.dbc."""
    if not 1 <= mes <= 12:
        raise ValueError(f"Mês inválido: {mes}. Use um número de 1 a 12.")
    return f"RD{uf}{ano % 100:02d}{mes:02d}.dbc"


def com_novas_tentativas(acao, descricao: str, tentativas: int = 4, espera: float = 2.0):
    """Executa a ação e repete em caso de falha de rede, esperando mais a cada vez."""
    for numero in range(1, tentativas + 1):
        try:
            return acao()
        except all_errors as erro:  # inclui OSError, que cobre as falhas de HTTP
            if numero == tentativas:
                raise RuntimeError(f"Não consegui baixar {descricao} após {tentativas} tentativas: {erro}") from erro
            pausa = espera * 2 ** (numero - 1)
            log.warning(
                "Falha em %s (%s). Tentativa %d de %d em %.0fs.", descricao, erro, numero + 1, tentativas, pausa
            )
            time.sleep(pausa)


def _baixar_ftp(caminho_ftp: str, destino: Path) -> None:
    temporario = destino.with_suffix(destino.suffix + ".parcial")
    with FTP(SERVIDOR, timeout=60) as ftp:
        ftp.login()
        ftp.voidcmd("TYPE I")
        tamanho = ftp.size(caminho_ftp)
        modificado = ftp.voidcmd(f"MDTM {caminho_ftp}").split()[-1][:14]
        with temporario.open("wb") as arquivo:
            ftp.retrbinary(f"RETR {caminho_ftp}", arquivo.write)
    if temporario.stat().st_size != tamanho:
        raise OSError(f"download incompleto: {temporario.stat().st_size} de {tamanho} bytes")
    temporario.replace(destino)
    # Guarda no próprio arquivo a data em que o DATASUS o publicou.
    publicado = datetime.strptime(modificado, "%Y%m%d%H%M%S").replace(tzinfo=UTC).timestamp()
    os.utime(destino, (publicado, publicado))


def baixar_mes(mes: int, forcar: bool = False) -> Path:
    """Baixa um mês do SIH. Se o arquivo já existe, não baixa de novo."""
    destino = PASTA_BRUTO / nome_do_arquivo(mes)
    destino.parent.mkdir(parents=True, exist_ok=True)
    if destino.exists() and not forcar:
        log.info("%s já está no disco.", destino.name)
        return destino
    com_novas_tentativas(lambda: _baixar_ftp(f"{PASTA_FTP}/Dados/{destino.name}", destino), destino.name)
    log.info("%s baixado (%.1f MB).", destino.name, destino.stat().st_size / 1e6)
    return destino


def _baixar_http(url: str, destino: Path) -> None:
    with urlopen(url, timeout=60) as resposta:
        destino.write_bytes(resposta.read())


def baixar_apoio(forcar: bool = False) -> None:
    """Baixa as tabelas de códigos do DATASUS e a malha de municípios do IBGE."""
    PASTA_APOIO.mkdir(parents=True, exist_ok=True)
    tabelas = PASTA_APOIO / "TAB_SIH.zip"
    if forcar or not tabelas.exists():
        com_novas_tentativas(lambda: _baixar_ftp(f"{PASTA_FTP}/Auxiliar/TAB_SIH.zip", tabelas), tabelas.name)
    if forcar or not (PASTA_APOIO / "tab_sih").exists():
        with zipfile.ZipFile(tabelas) as pacote:
            pacote.extractall(PASTA_APOIO / "tab_sih")
    for nome, url in {"malha_rj.json": URL_MALHA, "municipios_rj.json": URL_MUNICIPIOS}.items():
        destino = PASTA_APOIO / nome
        if forcar or not destino.exists():
            com_novas_tentativas(lambda u=url, d=destino: _baixar_http(u, d), nome)
    log.info("Tabelas de apoio prontas.")
