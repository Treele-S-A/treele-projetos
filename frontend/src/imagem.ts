/**
 * Preparo do logo no navegador, antes de enviar.
 *
 * O logo aparece sobre um quadrinho claro e, no cartão da obra, também como
 * estampa (a silhueta branca, grande e apagada). Os dois pedem fundo
 * transparente, mas o arquivo que chega costuma ter fundo branco ou quase
 * branco: aí sobra um retângulo em volta do logo e a estampa vira um bloco
 * (logo do VTR, TREELE, 10/12/2026). Por isso, aqui:
 *
 * 1. o fundo claro e liso é retirado, sem serrilhar a borda do desenho;
 * 2. as margens vazias são cortadas, para o logo não sair minúsculo;
 * 3. a imagem é reduzida (lado maior de 640 px: nunca aparece maior que isso,
 *    e quem está na obra baixa pelo 4G).
 *
 * Fundo escuro, colorido ou foto fica como veio: retirá-lo deixaria letras
 * brancas sobre o quadrinho branco.
 */

const LADO_MAXIMO = 640;
/** O trabalho é feito maior que o resultado: a redução final alisa a borda. */
const LADO_TRABALHO = 1600;
const TAMANHO_MAXIMO = 1024 * 1024; // o limite do servidor (api/obras.py)
const TIPOS = ["image/png", "image/jpeg", "image/webp"];

/** Diferença de cor até a qual o pixel ainda é fundo (o JPEG suja o branco). */
const TOLERANCIA = 14;

type Cor = [number, number, number];

function novoCanvas(largura: number, altura: number) {
  const tela = document.createElement("canvas");
  tela.width = largura;
  tela.height = altura;
  const ctx = tela.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Este navegador não conseguiu preparar a imagem.");
  ctx.imageSmoothingQuality = "high";
  return { tela, ctx };
}

/** Retângulo do que não é transparente, ou null na imagem vazia. */
function contorno(img: ImageData) {
  const { data, width, height } = img;
  let x0 = width;
  let y0 = height;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] <= 16) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, largura: x1 - x0 + 1, altura: y1 - y0 + 1 };
}

/** A cor do fundo, se a beirada da imagem for opaca, lisa e clara. */
function fundoClaro(img: ImageData): Cor | null {
  const { data, width, height } = img;
  const beirada: number[] = [];
  for (let x = 0; x < width; x++) beirada.push(x, (height - 1) * width + x);
  for (let y = 1; y < height - 1; y++) beirada.push(y * width, y * width + width - 1);
  const opacos = beirada.filter((i) => data[i * 4 + 3] > 240);
  if (opacos.length < beirada.length * 0.7) return null;

  const mediana = (canal: number) => {
    const v = opacos.map((i) => data[i * 4 + canal]).sort((a, b) => a - b);
    return v[v.length >> 1];
  };
  const cor: Cor = [mediana(0), mediana(1), mediana(2)];
  if (Math.min(...cor) < 215) return null;
  // O desenho pode encostar na beirada, mas a maior parte dela tem de ser fundo.
  const lisos = opacos.filter((i) => distancia(data, i, cor) <= TOLERANCIA);
  return lisos.length >= opacos.length * 0.7 ? cor : null;
}

function distancia(data: Uint8ClampedArray, i: number, cor: Cor) {
  return Math.max(
    Math.abs(data[i * 4] - cor[0]),
    Math.abs(data[i * 4 + 1] - cor[1]),
    Math.abs(data[i * 4 + 2] - cor[2]),
  );
}

/** Torna o fundo transparente, inclusive dentro das letras. O pixel da borda,
 *  que mistura desenho e fundo, vira desenho translúcido: sem isso ficaria um
 *  contorno claro em volta de tudo. */
function retirarFundo(img: ImageData, fundo: Cor) {
  const { data, width, height } = img;
  const total = width * height;
  const dist = new Uint8Array(total);
  for (let i = 0; i < total; i++) dist[i] = data[i * 4 + 3] <= 16 ? 0 : distancia(data, i, fundo);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const d = dist[i];
      if (d <= TOLERANCIA) {
        data[i * 4 + 3] = 0;
        continue;
      }
      // Há fundo a até 2 px? Então compara com a cor cheia do desenho ao lado.
      let encostaNoFundo = false;
      let cheio = d;
      for (let v = Math.max(0, y - 2); v <= Math.min(height - 1, y + 2); v++) {
        for (let u = Math.max(0, x - 2); u <= Math.min(width - 1, x + 2); u++) {
          const n = dist[v * width + u];
          if (n <= TOLERANCIA) encostaNoFundo = true;
          if (n > cheio) cheio = n;
        }
      }
      if (!encostaNoFundo || cheio === d) continue;
      const parte = d / cheio;
      for (let c = 0; c < 3; c++) {
        data[i * 4 + c] = (data[i * 4 + c] - (1 - parte) * fundo[c]) / parte;
      }
      data[i * 4 + 3] = Math.round(data[i * 4 + 3] * parte);
    }
  }
}

/** A versão branca do logo: sobre o quadrinho claro, não se vê nada. */
function todoBranco(img: ImageData) {
  const { data } = img;
  let visiveis = 0;
  let brancos = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    visiveis++;
    if (Math.min(data[i], data[i + 1], data[i + 2]) > 235) brancos++;
  }
  return visiveis === 0 || brancos > visiveis * 0.97;
}

const gerarBlob = (tela: HTMLCanvasElement, tipo: string) =>
  new Promise<Blob | null>((ok) => tela.toBlob(ok, tipo, 0.9));

export async function prepararLogo(arquivo: File): Promise<Blob> {
  if (!TIPOS.includes(arquivo.type)) {
    throw new Error("Escolha uma imagem PNG, JPG ou WebP. SVG não é aceito.");
  }

  let imagem: ImageBitmap;
  try {
    imagem = await createImageBitmap(arquivo);
  } catch {
    throw new Error("Não foi possível abrir esta imagem. O arquivo pode estar corrompido.");
  }

  const reducao = Math.min(1, LADO_TRABALHO / Math.max(imagem.width, imagem.height));
  const { tela, ctx } = novoCanvas(
    Math.max(1, Math.round(imagem.width * reducao)),
    Math.max(1, Math.round(imagem.height * reducao)),
  );
  ctx.drawImage(imagem, 0, 0, tela.width, tela.height);
  imagem.close();

  // Corta o vazio, olha a beirada, tira o fundo. Duas voltas, porque às vezes
  // há uma caixa branca dentro de uma margem de outro tom.
  let area = { x: 0, y: 0, largura: tela.width, altura: tela.height };
  for (let volta = 0; volta < 3; volta++) {
    const img = ctx.getImageData(area.x, area.y, area.largura, area.altura);
    const c = contorno(img);
    if (!c) break;
    area = { x: area.x + c.x, y: area.y + c.y, largura: c.largura, altura: c.altura };
    const dentro = ctx.getImageData(area.x, area.y, area.largura, area.altura);
    const fundo = volta < 2 ? fundoClaro(dentro) : null;
    if (!fundo) break;
    retirarFundo(dentro, fundo);
    ctx.putImageData(dentro, area.x, area.y);
  }

  if (todoBranco(ctx.getImageData(area.x, area.y, area.largura, area.altura))) {
    throw new Error(
      "Este logo é todo branco e não apareceria sobre o fundo claro do sistema. Envie a versão colorida ou escura.",
    );
  }

  // Uma pequena folga em volta, para o desenho não encostar na borda.
  const folga = Math.round(Math.max(area.largura, area.altura) * 0.03);
  const escala = Math.min(1, LADO_MAXIMO / (Math.max(area.largura, area.altura) + 2 * folga));
  const final = novoCanvas(
    Math.max(1, Math.round((area.largura + 2 * folga) * escala)),
    Math.max(1, Math.round((area.altura + 2 * folga) * escala)),
  );
  final.ctx.drawImage(
    tela, area.x, area.y, area.largura, area.altura,
    folga * escala, folga * escala, area.largura * escala, area.altura * escala,
  );

  // PNG guarda a transparência. Só uma foto passaria do limite: vai em WebP.
  let blob = await gerarBlob(final.tela, "image/png");
  if (blob && blob.size > TAMANHO_MAXIMO) blob = await gerarBlob(final.tela, "image/webp");
  if (!blob) throw new Error("Não foi possível preparar a imagem.");
  return blob;
}
