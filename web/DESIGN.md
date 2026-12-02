# MyStats — Design system (web)

Referência única antes de criar qualquer componente novo. Se não está aqui e
não é um primitivo do shadcn já instalado (`src/components/ui/`), pare e
atualize este arquivo primeiro — isso é o que evita inventar um componente
ad hoc que diverge do resto.

## Direção visual

**Frutiger aero / liquid glass** — vidro translúcido com blur, luz suave,
paleta de céu/água, um acento quente de energia. A forma do bloco encoda o
tipo de conteúdo (não é tudo "card"):

| Tipo de conteúdo | Forma |
|---|---|
| Fato consolidado do dia (metas) | Painel de vidro grande, `radius-2xl`, um brilho diagonal sutil (único "momento" bold da página) |
| Sugestão (não é um registro, é uma dica) | Painel sólido com gradiente (`rounded-3xl`), sem o blur/translúcido do painel de metas — se diferencia por TRATAMENTO (sólido vs. vidro) e cor, não por forma orgânica (testado como gota — cortava texto nas bordas, revertido pra retângulo normal) |
| Lista de refeições (fatos individuais) | Sem caixa nenhuma — linhas separadas por divisor fino, ação (editar/remover) num menu de 3 pontos por linha |
| Gráficos | Seguem a skill `dataviz` (já implementado) — não mudam |

Não uniformizar tudo em "vidro" — isso vira o kit-de-card genérico que o brief
pediu pra evitar. A regra: forma muda com o TIPO de conteúdo.

## Cor

| Token | Papel | Light | Dark |
|---|---|---|---|
| `--bg-gradient` | Fundo da página (céu) | `linear-gradient(180deg, #EAF6FB 0%, #FFFFFF 60%)` | `linear-gradient(180deg, #07131C 0%, #0C1E2B 60%)` |
| `--glass-surface` | Preenchimento dos painéis de vidro | `rgba(255,255,255,0.55)` | `rgba(16,38,54,0.55)` |
| `--glass-border` | Borda/brilho do vidro | `rgba(255,255,255,0.8)` | `rgba(255,255,255,0.12)` |
| `--ink` | Texto primário | `#0F2A3D` | `#EAF6FB` |
| `--ink-muted` | Texto secundário | `#4C6B7A` | `#9AB6C4` |
| `--calorias` | Métrica de calorias (= slot 1 do dataviz) | `#1E8FD5` | `#3987e5` |
| `--calorias-trilha` | Trilha da barra de progresso de calorias | `rgba(30,143,213,0.18)` | `rgba(57,135,229,0.18)` |
| `--proteina` | Métrica de proteína (= slot 2 do dataviz) | `#2FAE66` | `#199e70` |
| `--proteina-trilha` | Trilha da barra de progresso de proteína | `rgba(47,174,102,0.18)` | `rgba(25,158,112,0.18)` |
| `--sugestao` | Acento da bolha de sugestão (energia/atenção) | `#FF8A4C` | `#FF9A61` |
| `--sugestao-grad-de` / `--sugestao-grad-para` | Pontas do gradiente da bolha de sugestão | `#FFD9BF` / `#FFB98A` | `#3A2318` / `#4A2C1A` |
| `--perigo` | Ação destrutiva (remover) | `#E34948` | `#e66767` |

`--calorias`/`--proteina` são os MESMOS hex do `dataviz` (gráficos) — a cor de
uma métrica nunca muda entre o painel de metas, os gráficos e a lista.

**Toggle manual de tema** (light/dark/system, `BotaoTema.tsx` + `src/lib/tema.tsx`):
a classe `.dark` em `<html>` decide qual coluna da tabela acima vale — não é
mais só `prefers-color-scheme`. Um script inline em `layout.tsx` aplica essa
classe antes da hidratação (evita flash); o `TemaProvider` mantém em sync com
a escolha salva em `localStorage` e com mudanças do tema do sistema quando a
opção é "system".

## Tipografia

**Uma família só**: [Figtree](https://fonts.google.com/specimen/Figtree)
(humanista, terminais arredondados — combina com vidro/glossy sem precisar de
uma segunda família). Pesos: 400 (corpo), 600 (rótulos/ênfase), 700 (números
grandes do painel de metas).

- Números do painel de metas: 36–44px/700.
- Título de seção: 15px/600, sentence case (nunca all-caps).
- Corpo/lista: 14px/400.

## Layout

Mobile-first (uso real é no celular); desktop ganha uma 2ª coluna, não um
shell de SaaS com sidebar:

```
Mobile                          Desktop (≥1024px)
┌─────────────────┐             ┌──────────────┬─────────────────┐
│ ← 28 nov →       │             │ ← 28 nov →    │                  │
│ ╔═════════════╗  │             │ ╔══════════╗ │  Refeições de hoje│
│ ║ metas (vidro)║  │             │ ║  metas   ║ │  ── item ⋯       │
│ ╚═════════════╝  │             │ ╚══════════╝ │  ── item ⋯       │
│  ◯ sugestão      │             │  ◯ sugestão  │                  │
│ Refeições de hoje│             │  (sticky)     │  Gráficos        │
│ ── item ⋯        │             │              │  Peso            │
│ Gráficos / Peso  │             │              │                  │
└─────────────────┘             └──────────────┴─────────────────┘
```

Alinhamento à esquerda (é um painel utilitário, não uma landing page —
centralizar leria como marketing). `max-width` do conteúdo: 1100px.

## Componentes shadcn instalados (usar estes antes de criar novo)

`button`, `card` (só onde a forma pedir retângulo — não usar para a bolha de
sugestão nem para linhas da lista), `input`, `label`, `popover`, `calendar`,
`dialog` (editar refeição), `alert-dialog` (confirmar remoção), `dropdown-menu`
(menu de 3 pontos), `badge` (tipo de refeição), `separator`, `skeleton`
(loading).

## Regras de redação (copy)

- Sentence case sempre — nunca ALL CAPS em rótulo.
- Sem eyebrow acima de título, sem "·" separando metadados, sem "→" em botão.
- Ações nomeiam o efeito: botão "Salvar" → confirmação "Salvo"; "Remover" →
  diálogo de confirmação explícito (ação destrutiva nunca é silenciosa).
- Vazio é convite, não deboche: "Nenhuma refeição hoje — registre pelo chat
  ou pelo WhatsApp." nunca "Nada aqui ¯\\_(ツ)_/¯".
