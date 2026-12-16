"""Folha A4 com o QR Code de um projeto, para colar na parede da obra (TREELE,
16/12/2026). Pronta para imprimir: logo e cores da treèle, o QR grande e a
identificação do projeto. Não traz número de revisão: a folha fica colada, e
o código sempre abre a revisão liberada vigente."""

from io import BytesIO
from pathlib import Path

from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import mm
from reportlab.pdfgen import canvas

PETROLEO = colors.HexColor("#004359")
PETROLEO_FUNDO = colors.HexColor("#00303f")
TEXTO = colors.HexColor("#1d2b30")
CINZA = colors.HexColor("#5b6b70")
MARCA = [colors.HexColor("#98c93c"), colors.HexColor("#00a5e8"), colors.HexColor("#ffc10e")]
LOGO = Path(__file__).parent / "logo-treele-construtora.png"


def _quebrar(c: canvas.Canvas, texto: str, fonte: str, tamanho: float, largura: float) -> list[str]:
    linhas, atual = [], ""
    for palavra in texto.split():
        tentativa = f"{atual} {palavra}".strip()
        if c.stringWidth(tentativa, fonte, tamanho) <= largura or not atual:
            atual = tentativa
        else:
            linhas.append(atual)
            atual = palavra
    if atual:
        linhas.append(atual)
    return linhas


def _centro(c: canvas.Canvas, texto: str, fonte: str, tamanho: float, y: float, cor=TEXTO, largura=170 * mm) -> float:
    """Escreve centralizado, quebrando em linhas; devolve o y da próxima."""
    c.setFillColor(cor)
    c.setFont(fonte, tamanho)
    for linha in _quebrar(c, texto, fonte, tamanho, largura):
        c.drawCentredString(A4[0] / 2, y, linha)
        y -= tamanho * 1.25
    return y


def gerar(url: str, obra: str, codigo: str, titulo: str | None, disciplina: str, gerado_em: str) -> bytes:
    saida = BytesIO()
    c = canvas.Canvas(saida, pagesize=A4)
    largura, altura = A4
    c.setTitle(f"QR Code – {codigo}")
    c.setAuthor("Treèle Construtora")

    # Cabeçalho: logo e a faixa com as três cores da marca.
    c.drawImage(str(LOGO), 18 * mm, altura - 32 * mm, width=42 * mm, height=20 * mm,
                preserveAspectRatio=True, mask="auto")
    c.setFillColor(PETROLEO)
    c.setFont("Helvetica-Bold", 11)
    c.drawRightString(largura - 18 * mm, altura - 20 * mm, "PROJETO NA OBRA")
    c.setFont("Helvetica", 9)
    c.setFillColor(CINZA)
    c.drawRightString(largura - 18 * mm, altura - 25.5 * mm, "Treèle Projetos")
    faixa = (largura - 36 * mm) / 3
    for i, cor in enumerate(MARCA):
        c.setFillColor(cor)
        c.rect(18 * mm + i * faixa, altura - 38 * mm, faixa, 1.6 * mm, stroke=0, fill=1)

    # Identificação do projeto.
    y = altura - 52 * mm
    y = _centro(c, obra.upper(), "Helvetica-Bold", 12, y, PETROLEO)
    y -= 3 * mm
    y = _centro(c, codigo, "Helvetica-Bold", 22 if len(codigo) <= 26 else 17, y, TEXTO)
    if titulo:
        y -= 1 * mm
        y = _centro(c, titulo, "Helvetica", 14, y, TEXTO)
    y = _centro(c, disciplina, "Helvetica", 10.5, y - 1 * mm, CINZA)

    # O QR, grande, dentro de uma moldura arredondada.
    lado = 128 * mm
    topo_qr = min(y - 6 * mm, altura - 100 * mm)
    x0, y0 = (largura - lado) / 2, topo_qr - lado
    c.setStrokeColor(PETROLEO)
    c.setLineWidth(1.4)
    c.roundRect(x0 - 6 * mm, y0 - 6 * mm, lado + 12 * mm, lado + 12 * mm, 6 * mm, stroke=1, fill=0)
    qr = QrCodeWidget(url, barLevel="M")
    qr.barFillColor = PETROLEO_FUNDO
    x1, y1, x2, y2 = qr.getBounds()
    desenho = Drawing(lado, lado, transform=[lado / (x2 - x1), 0, 0, lado / (y2 - y1), 0, 0])
    desenho.add(qr)
    renderPDF.draw(desenho, c, x0, y0)

    # Instrução.
    y = y0 - 16 * mm
    y = _centro(c, "Aponte a câmera do celular para o código", "Helvetica-Bold", 16, y, PETROLEO)
    y -= 1 * mm
    _centro(
        c,
        "Abre sempre a revisão vigente, liberada para obra. Para ver o projeto é preciso permitir a "
        "localização do celular.",
        "Helvetica", 10.5, y, CINZA, largura=150 * mm,
    )

    # Rodapé.
    c.setFillColor(PETROLEO)
    c.rect(0, 0, largura, 16 * mm, stroke=0, fill=1)
    c.setFillColor(colors.white)
    c.setFont("Helvetica-Bold", 9.5)
    c.drawString(18 * mm, 9.5 * mm, "Uso exclusivo da obra. Não retire esta folha.")
    c.setFont("Helvetica", 8.5)
    c.drawString(18 * mm, 5 * mm, f"Folha gerada em {gerado_em}")
    c.drawRightString(largura - 18 * mm, 7 * mm, "projetos.treele.com.br")

    c.showPage()
    c.save()
    return saida.getvalue()
