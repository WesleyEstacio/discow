# Discows: guia da marca (Vaca de fone)

Aprovada em 08/12/2026. Substitui a marca anterior (o "o" de disco com selo-mancha), que fica em `brand/logo/final/` só como histórico.

## A ideia
Uma vaca de fone de ouvido. A vaca vem do nome (disc + **cows**, e os seguidores são o rebanho) e o fone diz que o app é sobre música. O desenho segue a linguagem dos ícones de app atuais: um personagem grande e chapado, em uma cor só, sobre um fundo de cor forte.

## Cores

| Papel | Hex | Uso |
|---|---|---|
| Marca | Laranja `#FF6B1A` | Fundo do ícone e do perfil, botões principais, estrelas da nota, destaques |
| Tinta | Preto `#0B0B0B` | A vaca, textos, fundo do tema escuro |
| Leite | Creme `#FFF3D6` | Fundos de peças de marca, cards de compartilhar, telas vazias |
| Texto no claro | Laranja escuro `#C2410C` | Só para texto e link laranja sobre fundo claro |

Versão escura do ícone: fundo preto e vaca laranja. Versão creme: fundo creme, vaca preta e fone laranja (a usada no perfil do Instagram).

### Na plataforma
- A interface é neutra (branco no tema claro, preto no escuro), para as capas dos álbuns serem as protagonistas. O laranja é a cor de ação (`--primary` no `src/app/globals.css`).
- **Tema escuro:** botões em laranja `#FF6B1A` com **texto preto** (6,9:1). Texto e link laranja também passam (6,9:1).
- **Tema claro:** botões em laranja escuro `#C2410C` com **texto branco** (5,2:1). Texto e link usam o mesmo laranja escuro. O laranja vivo fica no logo e no ícone.
- Nunca: laranja vivo com texto branco (2,9:1) ou texto laranja vivo sobre branco.
- No código, as cores da marca ficam em `src/components/brand/brand-colors.ts`.

## Arquivos (`brand/logo/vaca-de-fone/`)

| Arquivo | Uso |
|---|---|
| `discows-icone-app-claro.svg` / `-escuro.svg` | Ícone de app, quadrado sem cantos (o sistema arredonda) |
| `discows-perfil-instagram-claro.svg` / `-escuro.svg` | Foto de perfil, com a vaca menor para caber no recorte redondo |
| `discows-simbolo-preto.svg` / `-laranja.svg` / `-creme.svg` | Só a vaca, fundo transparente |
| `png/icone-*-{16,32,48,180,192,512,1024}.png` | Favicon, apple-touch-icon, PWA e lojas |
| `png/perfil-instagram-*-1080.png` | Upload direto no Instagram (claro, escuro, creme e creme com fone laranja) |
| `discows-perfil-instagram-creme*.svg` / `discows-icone-app-creme*.svg` | Versões em fundo creme; a com fone laranja leva a cor da marca |
| `instagram-creme.png` | Simulação do perfil no Instagram claro e escuro |
| `png/simbolo-*-1024.png` | Símbolo em PNG grande |
| `apresentacao.png` | Prancha de apresentação da marca |
| `paletas-alternativas.png` | Paletas testadas antes da escolha do laranja (histórico) |

## Regras de uso
- **Respiro:** deixe ao redor da vaca pelo menos a largura de uma concha do fone livre de outros elementos.
- **Tamanho mínimo:** 16 px no ícone. O símbolo solto, sem fundo, pede pelo menos 24 px.
- **Fundos:** a vaca preta vai sobre o laranja ou o creme e a vaca laranja sobre o preto. Sobre foto ou capa de álbum, use a vaca creme ou preta, a que tiver mais contraste.
- **Não faça:** mudar a vaca de cor fora dessas versões, usar o laranja com texto branco, trocar o laranja por outro tom, adicionar olhos ou boca, separar o fone da cabeça, esticar, aplicar sombra ou gradiente na vaca.

## Observações
- O SoundCloud também usa laranja (`#FF5500`, com branco e degradê). A Discows se diferencia pelo tom tangerina, pelo preto e creme chapados e pela vaca.
- Os SVGs são geométricos e usam máscara para os recortes. Por isso o fundo transparente funciona de verdade, e o arquivo é limpo para gráfica.
- Não foi feita busca de marca registrada. Antes de registrar, faça uma busca no INPI.

## Logotipo (o nome)

O nome "discows" foi desenhado do zero com a mesma lógica da vaca: um traço só, de espessura constante, com pontas e curvas redondas, como o arco do fone. O pingo do "i" em laranja é o único acento de cor do nome.

Arquivos em `brand/logo/logotipo/final/` (SVG + `png/*-2000.png`):

| Arquivo | Uso |
|---|---|
| `discows-logotipo-claro.svg` | Nome preto com pingo laranja, para fundo claro (principal) |
| `discows-logotipo-escuro.svg` | Nome creme com pingo laranja, para fundo escuro |
| `discows-logotipo-preto.svg` / `-creme.svg` | Uma cor só (carimbo, gravação, bordado, sobre foto) |
| `discows-assinatura-claro.svg` / `-escuro.svg` | Vaca + nome, fundo transparente (topo do site, rodapé, cards) |
| `discows-assinatura-laranja.svg` / `-creme.svg` | Vaca + nome com fundo, prontos para banner e slide |
| `../logotipo-final.png` | Prancha com todas as versões |

### Regras do nome
- **Tamanho mínimo:** 80 px de largura na tela. Abaixo disso, use só a vaca.
- **Assinatura:** a vaca fica à esquerda, com a altura de cerca de 1,5 vez a altura do nome, e o espaço entre os dois é de uma letra "o".
- **Não faça:** trocar o pingo laranja de lugar ou de cor (exceto nas versões de uma cor), digitar o nome em outra fonte, mudar a espessura do traço, inclinar ou esticar.
- **Observação técnica:** os SVGs do nome usam traço (`stroke`), não contorno. Para gráfica, converta o traço em contorno no Figma ou no Illustrator ("Outline stroke").

## Focinho (elemento de apoio)

O focinho da vaca, sozinho, é um elemento gráfico da marca. Ele não entra no nome e não substitui a vaca: é o "carimbo" divertido da Discows.

Arquivos em `brand/logo/focinho/` (SVG com fundo transparente de verdade + `png/*.png`):

| Arquivo | Uso |
|---|---|
| `discows-focinho-preto.svg` / `-laranja.svg` / `-creme.svg` | O focinho solto, em uma cor |
| `discows-focinho-selo-laranja.svg` / `-creme.svg` / `-preto.svg` | Selo redondo: adesivo, reação, avatar de sistema |
| `discows-focinho-icone-laranja.svg` | Versão quadrada |
| `discows-focinho-padrao.svg` | Estampa de focinhos para fundos, embalagem e merch |
| `focinho-apresentacao.png` | Prancha com as aplicações |

### Onde usar
Adesivos, merch (camiseta, ecobag, boné), estampa de fundo, tela de carregamento, página 404, telas vazias, reação ou "curtida" no app e posts comemorativos.

### Regras
- Fora de contexto, um focinho sozinho pode ser confundido com o de um porco. Use-o perto da marca (com a vaca, o nome ou as cores) e nunca como logo principal.
- As cores seguem a marca: preto no creme, laranja no preto ou creme no laranja.
- Na estampa, os focinhos podem girar levemente (até 10°), mas sempre na mesma escala.
