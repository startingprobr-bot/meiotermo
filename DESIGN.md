# Tindin · identidade visual

> "Tindin" = din-din (dinheiro) + Tinder (match). **Dinheiro a dois. Deu match nas finanças.**

## Logo
Duas moedas: lavanda (uma pessoa) e rosa (a outra). Onde elas se encontram nasce um coração branco: o match.
Arquivo-fonte: `public/icons/icon.svg` (PNGs 192/512 e maskable são gerados a partir dele).

## Cores (`public/css/app.css`, `:root`)
| Papel | Cor | Uso |
|---|---|---|
| Marca | `--lav #B9AAF6` → `--pink #F7B3C2` | logo, botão principal (degradê `#8F7CEB → #D98FB0`) |
| Texto | `--ink #3B3552`, `--soft #6E6886`, `--muted #A19BB5` | títulos, apoio, legendas |
| Fundo | `--bg #FBF7F3`, `--card #FFF` | tela e cartões |

## Regra dos ícones (a mais importante)
Cada categoria **mora numa caixinha** do acordo. O emoji da categoria fica sempre num quadradinho arredondado
com a **cor clara da caixinha** (classes `tn-*`). Assim, uma lista cheia de lançamentos continua organizada:
dá para bater o olho e ver de onde saiu o dinheiro.

| Caixinha | Classe | Cor |
|---|---|---|
| 💰 Entradas | `tn-entrada` | menta |
| 🏠 Essencial | `tn-essencial` | céu |
| 🐷 Guardar | `tn-guardar` | menta |
| ✨ Viver | `tn-viver` | manteiga |
| Caixinhas da família (dízimo, doação…) | `tn-x0`, `tn-x1`, `tn-x2` | lavanda, rosa, pêssego (em rodízio) |
| Contas (Pix, cartão…) | `tn-conta` | neutro |

Não pinte o ícone por entrada/saída nem por cor aleatória: a cor vem **só** da caixinha.

### Desenho dos ícones: Hugeicons
- Pacote **Hugeicons** (https://hugeicons.com, licença MIT), estilo de linha arredondada, traço 1,5. Tem comida, doces, igreja, pet etc.
- O traço usa a cor escura da caixinha; o fundo do quadradinho, a cor clara.
- **Menu de baixo** usa os desenhos próprios do app (casa, lâmpada, +, câmera, pessoa) — escolha do Bruno.
- No banco, um ícone é guardado como `h:NomeDoIcone` (ex.: `h:IceCream01`). `i:` era o Iconsax antigo e é convertido sozinho.
- A lista fica em `public/js/icons.js` (gerada do pacote `@hugeicons/core-free-icons`), em temas com palavras em português para a busca.

### Emojis
- **Só nos avatares** (perfil). Nada de emoji decorativo em botões, títulos ou status: lá vai ícone de linha.
- Emojis usam a fonte **Noto Color Emoji** (Google Fonts), que não tem o contorno preto dos emojis do Windows.

## Forma e tipo
- Fonte: **Nunito** (700 a 900). Números em `.num`.
- Cantos: cartões 22px, ícones 14–16px, botões 18px. Nada quadrado.
- Sombras suaves lavanda (`--shadow`). Movimento curto e com mola (`--ease`), respeitando `prefers-reduced-motion`.

## Tom
Caloroso, curto, sem julgar. Nunca "supérfluo", "preguiça", "pobre". Sons fofos: *plim* entrando, *moedinha saindo* na saída.
