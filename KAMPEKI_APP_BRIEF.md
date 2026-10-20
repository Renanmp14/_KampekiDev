# Kampeki Finance — Project Brief

## Visão Geral

Aplicação web fullstack em **Node.js** para lançamento e visualização de custos e folha de pagamento do Kampeki. O **Google Sheets** funciona como banco de dados. Toda a lógica de negócio, validações e regras ficam na aplicação — o Sheets é apenas a camada de persistência.

---

## Stack

- **Backend:** Node.js + Express
- **Frontend:** React (Vite)
- **Banco de dados:** Google Sheets via Google Sheets API v4
- **Autenticação:** JWT (email + senha definidos no `.env`)
- **Credenciais Google:** Service Account via `.env` (`GOOGLE_CREDENTIALS_JSON`)

---

## Variáveis de Ambiente (`.env`)

```dotenv
PORT=3001
NODE_ENV=development

JWT_SECRET=string_aleatoria_longa
JWT_EXPIRES_IN=7d

ADMIN_EMAIL=admin@kampeki.local
ADMIN_PASSWORD=admin@2026

GOOGLE_SHEET_ID=ID_DA_PLANILHA_AQUI
GOOGLE_CREDENTIALS_JSON={"type":"service_account", ...}
```

---

## Estrutura do Projeto

```
kampeki-finance/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── google.js          # inicializa Google Sheets API
│   │   ├── middleware/
│   │   │   └── auth.js            # valida JWT
│   │   ├── routes/
│   │   │   ├── auth.js
│   │   │   ├── fornecedor.js
│   │   │   ├── tag.js
│   │   │   ├── itens.js
│   │   │   └── custos.js
│   │   │   └── folha.js
│   │   ├── services/
│   │   │   ├── sheets.js          # leitura/escrita genérica no Sheets
│   │   │   ├── fornecedor.js
│   │   │   ├── tag.js
│   │   │   ├── itens.js
│   │   │   ├── custos.js
│   │   │   └── folha.js
│   │   ├── utils/
│   │   │   ├── uuid.js            # geração de UUID v4
│   │   │   ├── date.js            # helpers de data
│   │   │   └── switch-categoria.js # mapeamento subcategoria → categoria
│   │   └── app.js
│   ├── .env
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/                   # chamadas ao backend
│   │   ├── components/
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Fornecedor.jsx
│   │   │   ├── Tag.jsx
│   │   │   ├── Itens.jsx
│   │   │   ├── Custos.jsx
│   │   │   ├── Folha.jsx
│   │   │   └── dash/
│   │   │       ├── DashCustos.jsx
│   │   │       ├── DashFolha.jsx
│   │   │       └── DashPeriodo.jsx
│   │   ├── App.jsx
│   │   └── main.jsx
│   └── package.json
```

---

## Google Sheets — Estrutura das Abas

A planilha já existe no Drive com a estrutura abaixo. Na primeira execução, a aplicação valida se cada aba existe. Se não existir, cria com os cabeçalhos corretos.

### Aba: `FORNECEDOR`
| UUID | NOME_FORNECEDOR |

### Aba: `TAG`
| UUID | TAG |

### Aba: `ITENS`
| UUID | DESCRICAO_ITEM | SUB_CATEGORIA | CATEGORIA |

> `CATEGORIA` é derivada de `SUB_CATEGORIA` via mapeamento interno (ver seção Regras de Negócio).

### Aba: `CUSTOS`
| UUID | DATA_NOTA | NUM_NOTA | MES_ANO | MES_NUM | ANO | DIA_MES_ANO | FORNECEDOR | ITEM | SUB_CATEGORIA | CATEGORIA | QTD | VALOR_UNIT | VALOR_TOTAL |

### Aba: `FOLHA`
| UUID | MES_ANO | MES_NUM | ANO | TAG | ITEM_FOLHA | VALOR | OBSERVACAO |

---

## Inicialização da Planilha

Ao iniciar o backend, executar `initSheets()`:

1. Autenticar com a Service Account
2. Para cada aba (`FORNECEDOR`, `TAG`, `ITENS`, `CUSTOS`, `FOLHA`):
   - Verificar se existe pelo nome
   - Se não existir → criar a aba e inserir a linha de cabeçalho
3. Se todas existem → apenas continuar (não modificar dados existentes)

---

## Autenticação

- Endpoint `POST /api/auth/login` recebe `{ email, password }`
- Valida contra `ADMIN_EMAIL` e `ADMIN_PASSWORD` do `.env`
- Retorna JWT com expiração definida em `JWT_EXPIRES_IN`
- Todas as rotas da API (exceto `/api/auth/login`) exigem header `Authorization: Bearer <token>`
- Frontend armazena o token em `localStorage` e redireciona para login se expirado

---

## Regras de Negócio

### Mapeamento SUB_CATEGORIA → CATEGORIA

```js
const categoriaMap = {
  // CMV
  "ALIMENTOS EM GERAL": "CMV",
  "HORTIFRUTI": "CMV",
  "BEBIDAS": "CMV",
  "DESTILADOS": "CMV",
  "CERVEJA": "CMV",
  "DOCES": "CMV",
  "PRODUTO ORIENTAL": "CMV",
  "VINHOS E ESPUMANTES": "CMV",
  "CAMARÃO": "CMV",
  "PEIXES": "CMV",
  "POLVO": "CMV",
  "OSTRA": "CMV",
  "SALMÃO": "CMV",
  "ATUM": "CMV",
  "BLUEFIN": "CMV",
  "WAGYU": "CMV",
  "GELO": "CMV",
  "EMBALAGENS": "CMV",
  "CARNE VERMELHA": "CMV",
  // FOLHA CANOAS
  "INSUMOS FUNCIONÁRIOS": "FOLHA CANOAS",
  "CARNE FUNCIONÁRIO": "FOLHA CANOAS",
  "UNIFORME": "FOLHA CANOAS",
  "FGTS": "FOLHA CANOAS",
  "FOLHA CANOAS": "FOLHA CANOAS",
  // FOLHA POA
  "FOLHA POA": "FOLHA POA",
  // FOLHA TELE
  "FOLHA TELE": "FOLHA TELE",
  // DESPESA ADMINISTRATIVA
  "MATERIAL DE OPERAÇÃO": "DESPESA ADMINISTRATIVA",
  "MATERIAL LIMPEZA": "DESPESA ADMINISTRATIVA",
  "PRODUTO DE LIMPEZA": "DESPESA ADMINISTRATIVA",
  "MATERIAL DE MANUTENÇÃO": "DESPESA ADMINISTRATIVA",
  "MANUTENÇÃO": "DESPESA ADMINISTRATIVA",
  "MATERIAL ESCRITÓRIO": "DESPESA ADMINISTRATIVA",
  "UTENSILIOS": "DESPESA ADMINISTRATIVA",
  "MARKETING": "DESPESA ADMINISTRATIVA",
  "MATERIAL DE MARKETING": "DESPESA ADMINISTRATIVA",
  "SISTEMA": "DESPESA ADMINISTRATIVA",
  "INTERNET": "DESPESA ADMINISTRATIVA",
  "ALUGUEL CANOAS": "DESPESA ADMINISTRATIVA",
  "ALUGUEL POA": "DESPESA ADMINISTRATIVA",
  "GAS": "DESPESA ADMINISTRATIVA",
  "GAS NATURAL": "DESPESA ADMINISTRATIVA",
  "LUZ POA": "DESPESA ADMINISTRATIVA",
  "TAXAS": "DESPESA ADMINISTRATIVA",
  "TAXAS POA": "DESPESA ADMINISTRATIVA",
  "ADVOGADO": "DESPESA ADMINISTRATIVA",
  "SEGURANÇA": "DESPESA ADMINISTRATIVA",
  "FRETE": "DESPESA ADMINISTRATIVA",
  "ATIVO IMOBILIZADO": "DESPESA ADMINISTRATIVA",
  "LOUÇAS": "DESPESA ADMINISTRATIVA",
  "MOTOBOY CASA": "DESPESA ADMINISTRATIVA",
  "MOTOBOY OCTO": "DESPESA ADMINISTRATIVA",
  // OUTROS
  "DISTRIBUIÇÃO DE LUCRO": "DISTRIBUIÇÃO DE LUCRO",
  "IMPOSTOS": "IMPOSTOS",
};
```

### Fornecedor
- `NOME_FORNECEDOR` não pode se repetir (case-insensitive)
- UUID gerado pela aplicação no momento do cadastro

### Tag
- `TAG` não pode se repetir (case-insensitive)
- UUID gerado pela aplicação

### Itens
- `DESCRICAO_ITEM` não pode se repetir (case-insensitive)
- `CATEGORIA` é preenchida automaticamente pela aplicação a partir do mapeamento acima — nunca enviada pelo frontend
- UUID gerado pela aplicação

### Lançamento de Custo
Campos obrigatórios: `DATA_NOTA`, `NUM_NOTA`, `FORNECEDOR`, `ITEM`, `QTD`, `VALOR_UNIT`

A aplicação deve:
1. Receber `DATA_NOTA` no formato `DD/MM/YYYY`
2. Derivar automaticamente:
   - `MES_ANO` → `MM/YYYY`
   - `MES_NUM` → número do mês (1–12)
   - `ANO` → ano com 4 dígitos
   - `DIA_MES_ANO` → `DD/MM/YYYY` (string)
3. Buscar `SUB_CATEGORIA` e `CATEGORIA` a partir do item selecionado (aba ITENS)
4. Calcular `VALOR_TOTAL = QTD * VALOR_UNIT` (apresentar ao usuário antes de salvar)
5. Se `CATEGORIA` for `FOLHA CANOAS`, `FOLHA POA` ou `FOLHA TELE` → exigir seleção de `TAG`
6. UUID gerado pela aplicação

### Lançamento de Folha
Campos obrigatórios: `MES_ANO`, `TAG`, `ITEM_FOLHA`, `VALOR`

- `MES_NUM` e `ANO` derivados de `MES_ANO` pela aplicação
- `TAG` deve existir na aba TAG
- UUID gerado pela aplicação

### Edição e Exclusão
- Permitidas para todos os registros de todas as abas
- Ao editar um registro no Sheets, localizar pelo UUID e atualizar a linha inteira
- Ao excluir, remover a linha pelo UUID

---

## Módulos de Lançamento (Frontend)

### Fornecedor
- Campo: Nome do fornecedor
- Validação: não pode repetir (consulta a aba antes de salvar)
- Listagem com opção de editar e excluir

### Tag
- Campo: Nome da tag
- Validação: não pode repetir
- Listagem com opção de editar e excluir

### Itens (junto com Subcategoria/Categoria)
- Campos: Descrição do item, Subcategoria (select com todas as subcategorias do mapeamento)
- Categoria exibida automaticamente ao selecionar subcategoria (somente leitura)
- Listagem com opção de editar e excluir

### Custos
- Campos: Data (date picker), Nº Nota, Fornecedor (select), Item (select), Qtd, Valor Unitário
- Valor Total calculado e exibido em tempo real (Qtd × Valor Unit)
- Se a categoria do item selecionado for FOLHA → exibir campo Tag (select obrigatório)
- Confirmação antes de salvar mostrando o resumo do lançamento
- Listagem com filtros por mês/ano, categoria, fornecedor
- Opção de editar e excluir

### Folha
- Campos: Mês/Ano (month picker), Tag (select), Item Folha (texto livre), Valor, Observação
- Listagem com filtros por mês/ano e tag
- Opção de editar e excluir

---

## Dashboards (Frontend)

### Dash Custos
- Filtros: Mês, Ano, intervalo livre de período
- Visões:
  - Total geral no período
  - Total por categoria
  - Total por subcategoria
  - Tabela item a item com valor, % do total e variação em relação ao período anterior
  - Comparativo mês a mês (gráfico de linha ou barras)
  - Top N itens por valor (N configurável)
  - Alerta visual para itens com crescimento acima de threshold configurável (%)

### Dash Folha
- Filtros: Mês, Ano, intervalo livre de período, Tag
- Visões:
  - Subtotal por Tag
  - Subtotal por Item
  - Cruzamento Tag × Item (tabela)
  - Evolução mensal da folha total
  - Participação percentual de cada Tag no total

### Análise por Período — Custos
- Seleção de dois períodos para comparação (ex: Jan–Mar 2025 vs Jan–Mar 2026)
- Comparativo por item, subcategoria e categoria
- Variação absoluta e percentual entre os períodos

### Análise por Período — Folha
- Mesma lógica do anterior, mas restrita à aba FOLHA
- Comparativo por item, subcategoria (via tag) e categoria

---

## Observações Técnicas

- Todas as leituras do Sheets devem ignorar a linha 2 (linha de notas/instrução) e considerar dados a partir da linha 3
- Cache leve no backend para listas de Fornecedor, Tag e Itens (invalidar ao inserir/editar/excluir)
- Threshold de alerta de crescimento deve ser configurável via variável de ambiente ou painel simples de configurações
- UUID gerado com `crypto.randomUUID()` (nativo do Node.js 14.17+)
- Datas sempre trafegam como string `DD/MM/YYYY` entre frontend e backend; a conversão para objeto Date ocorre apenas internamente quando necessário

---

## Atualizações — 15/06/2026

### Aba `CUSTOS` — coluna `TAG` adicionada
A aba `CUSTOS` agora inclui a coluna `TAG` ao final (definição em `backend/src/services/sheets.js`):

```
CUSTOS: | UUID | DATA_NOTA | NUM_NOTA | MES_ANO | MES_NUM | ANO | DIA_MES_ANO | FORNECEDOR | ITEM | SUB_CATEGORIA | CATEGORIA | QTD | VALOR_UNIT | VALOR_TOTAL | TAG |
```

Decisão de modelagem: **a TAG é atributo do lançamento, não do item**. Fica vazia quando a categoria não é folha; nos lançamentos de folha é preenchida (no formulário, obrigatória; na importação, deixada em branco para tagear depois).

### Cadastros — busca e filtros
- **Itens:** filtros combináveis acima da tabela — input de texto (nome do item) + select de categoria + select de subcategoria (a subcategoria se restringe à categoria escolhida). Os três operam em conjunto, com botão "Limpar filtros" e contador `X de Y`.
- **Fornecedor:** campo de busca livre (input de texto) que filtra a lista em tempo real (`SimpleCrudPage` ganhou a prop `searchable`; Tag permanece sem busca).

### Importação de planilha — "Baixar modelo"
Todo `ImportModal` pode oferecer um botão **"⬇ Baixar modelo"** que gera um `.xlsx` só com os cabeçalhos corretos (props `templateColumns` / `templateName`). Modelos:
- Fornecedores → `LISTA FORNECEDOR`
- Itens → `ITENS`, `SUB CATEGORIA`, `CATEGORIA`
- Custos → `DATA`, `N° NOTA`, `LISTA FORNECEDOR`, `ITENS`, `SUB CATEGORIA`, `CATEGORIA`, `UN`, `VALOR`

Leitura de arquivos passa a usar `XLSX.read(buf, { cellDates: true })` (datas viram `Date`, simplificando o parse).

### Importação de Custos antigos
Novo fluxo na página **Custos** (botão "Importar planilha"). Parser no frontend (`parseCustos`) só extrai/normaliza; **toda a inteligência fica no backend** (`custos.importarLote`, rota `POST /custos/import`):

1. **Mês/ano** derivados de `DATA_NOTA` → preenche `MES_ANO`, `MES_NUM`, `ANO`, `DIA_MES_ANO`.
2. **Fornecedor** inexistente (case-insensitive) é **criado** na aba `FORNECEDOR`.
3. **Item:** se existe, usa `SUB_CATEGORIA`/`CATEGORIA` **do sistema** (ignora as do arquivo); se não existe, **cadastra** (categoria derivada da subcategoria pelo mapa, fallback para a do arquivo) e então usa.
4. **`VALOR_TOTAL` recalculado** = `UN × VALOR` (a coluna `TOTAL` do arquivo é **ignorada**).
5. **TAG em branco** nos itens de folha (a tagear depois).
6. Toda linha válida vira registro completo; linhas com dado faltando são reportadas em `errosLista` sem derrubar a importação.

Robustez: bases (`FORNECEDOR`/`ITENS`) lidas **uma vez** e novos cadastros deduplicados em memória (suporta massas grandes — validado com 1096 linhas); datas tratam `Date`/serial Excel/strings (`DD/MM/YYYY`, `D/M/YY`, ISO) com arredondamento ao dia para matar o artefato de precisão do xlsx; números aceitam formato pt-BR e en e símbolo `R$`. O resumo da importação mostra também "Fornecedores criados" e "Itens criados".

> **Atenção:** a importação **não** deduplica contra custos já existentes — rodar o mesmo arquivo duas vezes duplica os lançamentos (cada um com UUID próprio). Adequado para carga histórica única.

### Política de `VALOR_TOTAL` (recálculo vs. arquivo)
`VALOR_TOTAL` é **sempre** `round(UN × VALOR, 2)`, conforme a regra de negócio — nunca a coluna `TOTAL` do arquivo de origem. Em uma carga real, isso gerou divergência esperada entre a soma do dashboard (correta, sobre o valor gravado) e a soma manual da coluna `TOTAL` do arquivo: parte por **erros de digitação na origem** (que o recálculo corrige) e parte por **arredondamento de centavos** em itens de quantidade fracionada. O dashboard reflete fielmente o que está gravado; não é bug.

### CRUD de Custos — filtro por nota e edição em massa
Duas inteligências adicionadas à listagem de Custos:

1. **Filtro livre por nota fiscal** — input de texto que filtra a lista por `NUM_NOTA` (busca por trecho, case-insensitive), combinável com os filtros de mês/ano, categoria e fornecedor já existentes.

2. **Edição em massa** — coluna de checkbox por linha + checkbox no cabeçalho que **seleciona todos os filtrados** (respeita os filtros ativos; a seleção persiste por UUID mesmo trocando filtros). Com ≥1 selecionado, aparece a barra "Editar em massa", que abre um modal para escolher **um campo** e **um valor** replicados a todos os selecionados:
   - **Tag** (select das tags cadastradas; opção "(limpar tag)" para esvaziar) — caso de uso principal: tagear de uma vez os custos de folha (filtra pela categoria → seleciona todos → aplica).
   - **Fornecedor** (select dos fornecedores cadastrados).

   Backend: `POST /custos/bulk` `{ uuids, campo, valor }` → `custos.atualizarEmMassa`, que valida o valor (TAG cadastrada / FORNECEDOR existente) e grava **uma única coluna** em todas as linhas selecionadas numa só chamada (`sheets.updateColumnForUuids` via `values.batchUpdate`). Campos permitidos hoje: `TAG` e `FORNECEDOR` (lista branca `CAMPOS_MASSA`).

### Dash Custos — drill-down interativo
O Dash Custos virou responsivo a cliques (drill-down), compondo com o filtro de período já existente:

- **Clique numa fatia/legenda da pizza "Total por categoria"** → filtra todo o dashboard para aquela categoria (ex.: CMV). A fatia selecionada fica destacada (borda branca) e as demais esmaecidas; clicar de novo desfaz.
- **Clique numa linha de "Total por subcategoria"** → refina para aquela subcategoria. A lista de subcategorias passa a mostrar só as da categoria selecionada.
- **Total no período, contador de Lançamentos, comparativo mês a mês e a tabela "Top N itens" (incluindo a variação vs. período anterior)** recalculam conforme o drill-down ativo.
- A pizza de categoria continua sempre sobre o período inteiro (permite trocar de categoria a qualquer momento). O **% por subcategoria** é relativo ao total da categoria (`totalBaseCat`), não ao recorte da subcategoria.
- Um **chip "Drill-down ativo"** mostra Categoria/Subcategoria selecionadas, cada uma removível, mais "Limpar drill-down".

Implementação 100% no frontend (`DashCustos.jsx`), via estados `selCategoria`/`selSubcategoria` e camadas derivadas `noPeriodo → baseCat → filtrado`. Sem mudança de backend.

### Dash Custos — legibilidade do tooltip da pizza
O tooltip da pizza "Total por categoria" estava com texto escuro sobre fundo escuro (sumia no hover). Ajustado para fundo mais claro (`#222732`), borda mais visível (`#3a4150`, `borderRadius: 6`) e texto claro (`itemStyle`/`labelStyle` em `#f1f3f5`).

> Pendência (opcional): padronizar o mesmo contraste nos demais tooltips do dashboard — o do gráfico "Comparativo mês a mês" ainda usa o fundo escuro antigo (`#181b22`).

---

## Atualizações — 20/06/2026

> Esta seção registra **mudanças de decisão** em relação ao que estava documentado acima. Onde uma regra anterior foi revista, o histórico fica explícito (**Antes → Agora**) de propósito, para não se perder o motivo da virada.

### `VALOR_TOTAL` — política revista (antes ignorava o arquivo, agora respeita)

**Antes (15/06/2026, seção "Política de `VALOR_TOTAL`"):** o total era **sempre** `round(UN × VALOR, 2)`; a coluna `TOTAL` do arquivo de importação era **sempre ignorada**, e no formulário o total era um KPI somente-leitura.

**Por que mudou:** conversando com quem vai gerir o app, ficou claro que (1) no lançamento manual existem casos legítimos de **ajuste manual** do total (arredondamentos combinados, acordos com fornecedor, etc.) e (2) na importação, quando a planilha de origem **já traz** um total, ele deve ser respeitado em vez de recalculado.

**Agora:**
- **Formulário (manual):** o total continua calculado por padrão (`QTD × VALOR_UNIT`, em tempo real), mas há um botão **"✏ editar total"** que destrava o campo para edição manual; enquanto destravado, o valor digitado é mantido (não recalcula sozinho ao mexer em Qtd/V.Unit) e um botão **"↺ recalcular"** volta ao automático. Ao reabrir um custo cujo total gravado difere de `QTD × V.Unit`, o form abre **já em modo manual**, preservando o ajuste.
- **Importação:** se a coluna `TOTAL` vier **preenchida (> 0)**, usa o valor do arquivo; se vier **vazia ou zero**, recalcula `UN × VALOR`.
- **Arredondamento:** em todos os casos, grava `round(total, 2)` — inclusive quando vem do arquivo.
- Regra centralizada no backend em `custos.resolverTotal(qtd, valorUnit, totalInformado)`, usada tanto em `montarLinha` (form) quanto em `importarLote` (import). O parser `parseCustos` passou a extrair a coluna `TOTAL` (→ `VALOR_TOTAL`); o modelo `.xlsx` e o texto de ajuda do import incluem `TOTAL` (opcional).

> Consequência: a observação anterior de que "a divergência entre o dashboard e a soma da coluna `TOTAL` do arquivo é esperada" **deixa de valer para os casos em que o `TOTAL` é informado** — agora, quando informado, dashboard e arquivo batem por construção. A divergência só persiste onde o total é (re)calculado.

### Correção — valores aparecendo zerados no front (Qtd / V.Unit / Total)

**Sintoma:** algumas linhas exibiam `Qtd`, `V. Unit` e `Total` como zero no frontend, embora os dados estivessem corretos na planilha do Drive.

**Causa:** a leitura do Sheets (`sheets.getRows`) usava o default `valueRenderOption = FORMATTED_VALUE`, que devolve o **texto formatado** da célula (locale pt-BR, ex.: `"1.234,56"` / `"R$ …"`). O `format.brl()` no front fazia `Number("1.234,56")` → `NaN` → `|| 0` → **zero**. Só quebrava nas células cuja formatação de exibição usava separador de milhar/moeda; as gravadas "limpas" liam normal.

**Correção:**
- **Backend:** `getRows` passou a ler com `valueRenderOption: 'UNFORMATTED_VALUE'` (números voltam como número) + `dateTimeRenderOption: 'FORMATTED_STRING'` (datas seguem como `DD/MM/YYYY`). Vale para **todas as abas**, pois é a leitura única.
- **Frontend (blindagem):** `brl()`/`pct()` passaram a usar `toNum()` em vez de `Number()` cru; `toNum()` agora distingue separador de milhar vs. decimal (não transforma mais `"1.5"` em `15`).

### Importação de Custos — tratamento de campos ausentes (antes rejeitava, agora completa)

**Antes:** linha sem **data** ou sem **fornecedor** era rejeitada (ia para `errosLista` e não importava). A lista de erros era cortada em **50** itens.

**Agora**, conforme alinhado com o gestor:

1. **Sem data** → o sistema lê as datas das demais linhas e identifica o(s) `MM/YYYY` presentes no arquivo, atribuindo às linhas sem data o **último dia do mês**:
   - **1 mês/ano no arquivo** → aplicado automaticamente (e reportado no resultado: "Datas atribuídas → `DD/MM/YYYY`").
   - **2+ meses/anos** → o import **pergunta ao usuário** qual mês/ano seguir (uma escolha, aplicada a todas as linhas sem data).
   - **Nenhuma data válida no arquivo** → o usuário **digita** o mês/ano manualmente.
   - Implementação: a escolha é feita no front (etapa `CustosDateStep` via prop genérica `renderExtra` do `ImportModal`) e enviada como `fallbackMesAno`; o backend (`importarLote`) calcula o último dia e preenche.
2. **Sem nota** → grava **`"Sem Nota"`** e importa.
3. **Sem fornecedor** → grava **`"Sem Fornecedor"`** e importa, criando-o como **cadastro real** na aba `FORNECEDOR` (guarda-chuva para reclassificar depois). Defaults aplicados **após** o teste de linha totalmente vazia (linha vazia continua ignorada — não vira custo fantasma "Sem Fornecedor / Sem Nota").
4. **Registros idênticos com datas diferentes** (ou idênticos entre si) **sobem todos** — confirmação de comportamento já existente: a importação **não deduplica** custos, cada linha vira um registro com UUID próprio. (Continua valendo o aviso de 15/06: rodar o mesmo arquivo duas vezes duplica.)
5. **Relatório dos não importados** → `errosLista` agora volta **completa (sem corte de 50)** e é exibida na tela ("Ver não importados") com linha + identificação + motivo, para o usuário corrigir e reimportar.

**O que ainda é rejeitado** (após 1–3): item faltando, quantidade ausente/≤ 0, valor unitário ausente/< 0, item novo sem subcategoria, e subcategoria fora do mapa.

### Dash Custos — "Comparativo mês a mês" agora abre o detalhe do mês

**Antes:** o gráfico de barras "Comparativo mês a mês" era apenas visual — não dava para clicar/selecionar um mês e ver os números daquele mês.

**Agora** (em `DashCustos.jsx`, sem mudança de backend):
- **Dropdown "Ver detalhe do mês..."** no cabeçalho do card, listando os meses do período.
- **Barras clicáveis** sincronizadas com o dropdown: a barra do mês selecionado fica destacada (cheia + borda branca) e as demais esmaecem; clicar de novo (ou esvaziar o dropdown / botão "Fechar ✕") desfaz.
- **Painel de detalhe do mês** abaixo do gráfico, com: `MM/YYYY — Total · N lançamentos`, tabela **Por categoria** (valor + % do mês, com badge) e tabela **Itens (maiores)**.
- **Respeita o drill-down e o período ativos**: o detalhe usa a mesma base `filtrado` do gráfico (estado `selMes` + memo `mesDetalhe`). Ex.: com drill-down em CMV, os números do mês vêm só de CMV.
- De quebra, o **tooltip do gráfico** foi padronizado para o mesmo contraste claro dos demais (`#222732`), resolvendo a pendência anotada em 15/06 (fundo escuro `#181b22`).

> Pendência (opcional): replicar o mesmo detalhe-por-mês na evolução mensal do **Dash Folha**, que tem a mesma limitação.

---

## Atualizações — 21/06/2026

### Identidade visual — aplicação do brand Kampeki

O front foi re-skinado conforme o `KAM_BRAND_GUIDELINE_01.pdf` (extraído via PyMuPDF — paleta, tipografia e logos).

**Paleta (materiais digitais):**

| Cor | Hex | Uso no app |
|---|---|---|
| Coral | `#FF8B7C` | acento principal (botões, barras de Custos, logo) |
| Verde institucional | `#18322E` | base de cards / sidebar |
| Cinza claro | `#E6E6E6` | texto |
| Areia | `#D7C4B6` | avisos / badge despesa |
| Teal | `#4F868F` | acento 2 (Folha, seleção) |
| Oliva | `#BFCB7F` | positivo / queda |
| Vinho | `#623232` | botão excluir |
| Preto | `#000000` | — |

- Tema escuro construído sobre o verde institucional. Variáveis centralizadas no `:root` de `styles.css` (`--bg`, `--surface`, `--primary`, `--on-primary`, `--up`/`--down`, etc.). Texto de botão coral usa verde escuro (`--on-primary`).
- **Tipografia:** marca usa **Neue Haas Grotesk Display Pro** (comercial); o app prioriza essa família e cai para **Inter** (carregada via Google Fonts no `index.html`) como fallback livre. Títulos de página em CAIXA ALTA, como no guideline.
- **Logo:** wordmark **KAMPEKI** extraído como vetor limpo do PDF → componente `frontend/src/components/Logo.jsx` (SVG inline com `fill="currentColor"`, herda a cor do CSS). Usado na sidebar e no Login.
- **Favicon:** selo **KMPK** (coral sobre quadrado verde arredondado) em `frontend/public/favicon.svg`, referenciado no `index.html` (+ `theme-color`).
- Paletas de gráfico (`DashCustos`/`DashFolha`) e tooltips/eixos atualizados para as cores da marca. O tooltip do "Comparativo mês a mês" foi padronizado no mesmo processo.
- Assets canônicos: `frontend/public/kampeki-logo.svg`, `frontend/public/favicon.svg`, `frontend/src/components/Logo.jsx`.

### Correção de regra de `VALOR_TOTAL` editável e import com TOTAL (consolidação)

Já documentado na seção de 20/06; reforço aqui porque é a base do comportamento atual: total editável manualmente no formulário (botão "editar total") e import respeitando a coluna `TOTAL` quando preenchida (> 0), senão `UN × VALOR`, sempre `round(…, 2)`.

### Unificação Custos ↔ Folha (a folha é sempre lançada como Custo)

**Contexto / decisão de modelo:** **não existe lançamento de folha separado** — a folha é sempre lançada como **Custo** de categoria FOLHA (CANOAS/POA/TELE), com a `TAG`. Antes, as telas de Folha liam **apenas a aba `FOLHA`**, então os custos de folha (mesmo tageados) nunca apareciam no Dash Folha — o que parecia um bug de "tag sem efeito", mas era só o modelo separado.

**Sintoma que originou:** ao tagear custos de folha (edição em massa), a tag era gravada corretamente no custo, mas não refletia em nenhuma tela de Folha.

**Solução (unificação na leitura, no backend):** `folha.listar()` passou a retornar a **união** de duas fontes, cada linha marcada com `_origem`:
1. Lançamentos manuais da aba `FOLHA` → `_origem: 'folha'`.
2. **Custos de categoria FOLHA** mapeados para o formato folha (`TAG`, `ITEM_FOLHA = ITEM`, `VALOR = VALOR_TOTAL`, mês/ano, `CATEGORIA`) → `_origem: 'custo'`.

A detecção usa `exigeTag(CATEGORIA)` (categorias `FOLHA CANOAS/POA/TELE` do `switch-categoria.js`). Sem duplicar dados nem sincronizar: a folha continua vivendo nos custos; a Folha apenas **lê**.

**Efeito (todos consomem `folhaApi.listar()`):**
- **Dash Folha** e **Análise por Período — Folha** passam a contar os custos de folha (por Tag, por Item, evolução mensal, participação).
- **Página Folha (listagem)** mostra os custos de folha com coluna **Origem** (badge "Custo"/"Manual"); linhas de origem "Custo" ficam **somente-leitura** ("editar em Custos") para não tentar editar/excluir na aba errada.
- Custos de folha **sem tag** entram no Total, mas só aparecem em "por Tag" depois de tageados (incentivo a tagear).

> Observação: o cadastro manual de Folha ("+ Novo lançamento") continua existindo como válvula de ajuste (cria entradas `_origem: 'folha'`). Pode ser removido futuramente, já que a folha é sempre custo.

### Correção — valores zerados no front (reforço)

A leitura do Sheets em `sheets.getRows` usa `valueRenderOption: 'UNFORMATTED_VALUE'` + `dateTimeRenderOption: 'FORMATTED_STRING'`, e os parsers do front (`format.brl`/`toNum`) foram blindados — corrigindo células que apareciam zeradas por formatação pt-BR. (Detalhe completo na seção de 20/06.)

### Layout responsivo

O front passou a se adaptar a diferentes proporções de tela (era desktop-fixo):
- **Sidebar vira um drawer deslizante** em telas ≤ 820px: surge uma **barra de topo** (`.topbar`) com o logo + botão **☰**; o menu abre por cima com backdrop e fecha ao navegar ou clicar fora (estado `menuOpen` no `Layout.jsx`).
- **Grades degradam em etapas** (em vez de um corte único): `grid-4` → 2 colunas em ≤1100px; `grid-3` → 2 em ≤960px; tudo → 1 coluna em ≤680px.
- **Toolbars, filtros e abas** quebram em linha (`flex-wrap`); em ≤520px os campos de filtro perdem a largura fixa e fluem; paddings/cards reduzidos. Tabelas largas rolam horizontalmente (`.table-wrap`).

### Filtro de mês global nos dashboards (Custos e Folha)

No **Comparativo mês a mês** (Dash Custos) e na **Evolução mensal** (Dash Folha), além do dropdown, **clicar numa barra de mês filtra TODO o dashboard** — não só o gráfico:
- **Dash Custos:** o mês recorta Total, Lançamentos, pizza por Categoria, Total por Subcategoria e Top N itens. A variação "vs anterior" passa a comparar com o **mês anterior**.
- **Dash Folha:** o mês recorta Total, Lançamentos, Participação/Subtotal por Tag, Subtotal por Item e o Cruzamento Tag × Item.
- Em ambos, o **gráfico mensal continua mostrando todos os meses** (respeitando os demais drill-downs/filtros), com a barra ativa destacada; há **chip removível** do mês e os KPIs trocam para "Total no mês"/"Mês". Se o mês sai do período (ao mudar o filtro de período), o recorte se limpa sozinho. Implementação 100% frontend (estado `selMes`), sem mudança de backend.

> O painel de detalhe inline do mês (versão anterior) foi removido do Dash Custos, pois agora o dashboard inteiro reflete o mês selecionado.

### Análise por Período — gráficos + seletores A/B uniformes

- Cada comparação (Categoria/Subcategoria/Item nos Custos; Tag/Item Folha na Folha) ganhou um **gráfico de barras horizontais agrupadas Período A × Período B** (top 8 por Período B), com a **tabela detalhada** (todas as chaves + Δ absoluto/percentual) logo abaixo — antes eram só tabelas. Período A = teal (`#4f868f`), Período B = coral (`#ff8b7c`).
- **Correção visual:** os seletores **De/Até** dos cartões Período A e Período B ficavam com larguras diferentes (o botão "Limpar" condicional empurrava os campos). Padronizado via `.periodo-card .field { flex: 0 1 170px; }` — agora A e B ficam idênticos.

---

## Changelog técnico consolidado — sessão 20–21/06/2026 (por arquivo)

Detalhamento arquivo a arquivo de tudo o que foi alterado nesta sessão, para referência rápida.

### Backend

| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | `getRows` agora lê com `valueRenderOption: 'UNFORMATTED_VALUE'` + `dateTimeRenderOption: 'FORMATTED_STRING'` (números voltam como número; datas seguem string `DD/MM/YYYY`). Corrige os valores zerados no front. Vale para todas as abas. |
| `src/services/custos.js` | Novo helper `resolverTotal(qtd, valorUnit, totalInformado)` (total informado > 0 prevalece; senão `UN × VALOR`; sempre `round(…,2)`). `montarLinha` aceita `VALOR_TOTAL` do payload. `importarLote(rows, { fallbackMesAno })`: aplica último dia do mês às linhas sem data; default `"Sem Nota"`/`"Sem Fornecedor"` (após o teste de linha vazia); `errosLista` completa (sem corte de 50); conta `datasAtribuidas`/`dataFallback`. Docstring atualizada. |
| `src/utils/date.js` | Novo `ultimoDiaDoMes("MM/YYYY") → "DD/MM/YYYY"` (trata bissexto). |
| `src/routes/custos.js` | `POST /custos/import` repassa `fallbackMesAno` do body ao serviço. |
| `src/services/folha.js` | `listar()` retorna a **união** da aba `FOLHA` (`_origem:'folha'`) com os **custos de categoria FOLHA** mapeados para o formato folha (`_origem:'custo'`, via novo `custoParaFolha`). Importa `exigeTag` de `switch-categoria.js`. |

### Frontend

| Arquivo | O que mudou |
|---|---|
| `src/utils/format.js` | `brl()`/`pct()` passaram a usar `toNum()` (antes `Number()` cru). `toNum()` reescrito para distinguir separador de milhar × decimal (não quebra mais `"1.5"`). |
| `src/utils/importParse.js` | `parseCustos` extrai a coluna `TOTAL` → `VALOR_TOTAL` e adiciona "Total (arq.)" na prévia. |
| `src/api/resources.js` | `custosApi.importar(rows, extra = {})` → envia `{ rows, ...extra }` (ex.: `fallbackMesAno`). |
| `src/components/ImportModal.jsx` | Nova prop `renderExtra({ parsed, extra, setExtra, setExtraValid })` (etapa extra entre prévia e botão); passa `extra` ao `onImport(rows, extra)`; bloqueia o botão se a etapa for inválida; `mesclar` sem corte de 50. |
| `src/components/ImportResult.jsx` | Mostra "Datas atribuídas → DD/MM/YYYY" e a lista completa de não importados ("Ver não importados"). |
| `src/pages/Custos.jsx` | Campo **Valor total** editável com botão "✏ editar total" / "↺ recalcular" (estado `totalManual`); payload envia `VALOR_TOTAL` só quando manual; reabre em modo manual se o gravado divergir. Componente `CustosDateStep` (resolve linhas sem data: 1 mês → auto; 2+ → escolher; 0 → manual). `renderExtra`/`onImport(extra)` no `ImportModal`; hint e modelo `.xlsx` incluem `TOTAL`. |
| `src/pages/dash/DashCustos.jsx` | Paleta de gráfico da marca; barra coral; tooltip/eixos no verde. Mês selecionado (`selMes`) virou **filtro global** (pizza, subcategorias, total, lançamentos, Top N); o gráfico mensal mostra todos os meses (barra ativa destacada); variação "vs anterior" usa o mês anterior quando há mês; chip removível; auto-limpa fora do período. Painel de detalhe inline removido. |
| `src/pages/dash/DashFolha.jsx` | Paleta de gráfico da marca; barra teal; tooltip/eixos no verde. Mesmo **filtro global de mês** (`selMes`) afetando por Tag/Item, cruzamento, totais; gráfico mensal com dropdown + barras clicáveis + chip. |
| `src/pages/dash/DashPeriodo.jsx` | Reescrito: cada comparação (Categoria/Subcategoria/Item; Tag/Item Folha) tem **gráfico de barras horizontais A × B (top 8)** + tabela detalhada (`ComparativoSecao`), KPIs `TotaisAB`, e seletores A/B padronizados (`periodo-card`). |
| `src/pages/Folha.jsx` | Coluna **Origem** (badge "Custo"/"Manual"); linhas de origem "Custo" ficam somente-leitura ("editar em Custos"). |
| `src/components/Layout.jsx` | Barra de topo (`.topbar`) + sidebar como **drawer** mobile (estado `menuOpen`, backdrop, fecha ao navegar); usa `<Logo>`. |
| `src/pages/Login.jsx` | Usa `<Logo>` no lugar do texto. |
| `src/components/Logo.jsx` | **Novo** — wordmark KAMPEKI em SVG inline (`currentColor`). |
| `src/styles.css` | `:root` reescrito com a paleta da marca (tema escuro sobre verde); botões/badges/up-down/erro; fonte Inter + títulos em caixa alta; bloco **responsivo** (drawer ≤820px, grades graduais, toolbars/abas que quebram, ajustes ≤520px); `.periodo-card` (seletores A/B iguais). |
| `index.html` | Favicon SVG, `theme-color`, Google Fonts (Inter). |

### Assets gerados (extraídos do `KAM_BRAND_GUIDELINE_01.pdf` via PyMuPDF)

- `frontend/public/kampeki-logo.svg` — wordmark (verde institucional).
- `frontend/public/favicon.svg` — selo KMPK coral sobre quadrado verde arredondado.
- `frontend/src/components/Logo.jsx` — wordmark recolorível.

### Validação

- Backend: `node --check` nos arquivos alterados (OK).
- Frontend: `vite build` a cada etapa (OK — 856 módulos; único aviso é o de tamanho de chunk, pré-existente).
- Execução real do app **não** foi possível nesta sessão por falta do `.env` (credenciais da Service Account). Os roteiros de verificação manual estão descritos em cada subseção acima.

### Pendências em aberto

- Remover (opcional) o cadastro manual de Folha ("+ Novo lançamento"), já que a folha é sempre lançada como Custo.
- Replicar o detalhe-por-mês na evolução do Dash Folha (hoje o filtro global de mês já cobre boa parte disso).
- Adicionar os arquivos da fonte **Neue Haas Grotesk Display Pro** via `@font-face` quando houver licença (o stack já a prioriza antes do Inter).

---

## Atualizações — 21/06/2026 (parte 2)

### Importação de Custos via .ZIP de NF-e (módulo novo)

O gestor baixa do portal um `.zip` com várias NF-e (XML, modelo 55). Novo fluxo na página **Custos** (botão **"Importar NF-e (.zip)"**) que descompacta no navegador, interpreta cada XML e gera lançamentos de Custo — **um por item (`<det>`) da nota**. Validado contra um lote real de **374 notas / 996 itens** (todas com emitente, data e número presentes).

**Mapeamento NF-e → Custo** (cada `<det>` vira uma linha):

| Campo Custo | Origem no XML |
|---|---|
| `DATA_NOTA` | `ide/dhEmi` → `DD/MM/YYYY` |
| `NUM_NOTA` | `ide/nNF` |
| `FORNECEDOR` | `emit/xNome` (casado/criado por **nome**) |
| `ITEM` | `det/prod/xProd` |
| `QTD` | `det/prod/qCom` |
| `VALOR_UNIT` | `det/prod/vUnCom` → `round(…, 2)` |
| `VALOR_TOTAL` | `det/prod/vProd` → `round(…, 2)` (respeita total informado > 0) |
| `CHAVE_NFE` | `infNFe/@Id` (44 díg.) — nova coluna, usada só pela dedup |

Unidade (`uCom`) é **ignorada**.

**Decisões de modelagem (alinhadas ponto a ponto):**

1. **Onde processa:** o `.zip` é descompactado e os XMLs lidos **no frontend** (JSZip + DOMParser nativo); as notas normalizadas vão em JSON para o backend, que aplica toda a inteligência. Mantém o padrão do import de planilha.
2. **Dedup por nota (chave de acesso):** `CUSTOS` ganhou a coluna **`CHAVE_NFE`** (no fim). Se a chave já existe em `CUSTOS`, a **nota inteira é pulada** (re-rodar o mesmo `.zip` não duplica). Diferente de comparar "todos os campos iguais", isso **preserva itens repetidos legítimos** dentro de uma mesma nota (havia notas com linhas idênticas que a regra de campos-iguais apagaria). A coluna é **opcional**: o formulário manual e o import de planilha **não a exibem nem gravam** (fica vazia) — só o import de NF-e a preenche.
3. **Itens sem classificação entram mesmo assim:** se o item não existe (ou existe sem subcategoria/categoria), o custo **é importado** com `SUB_CATEGORIA`/`CATEGORIA` em branco e o item fica cadastrado em `ITENS` no estado **"a classificar"**. Nunca rejeita por falta de classificação. `VALOR_UNIT`/`VALOR_TOTAL` sempre com 2 casas.

**Classificação dos itens "incorretos" (UX na própria tela de Custos):**
- Quando há itens sem categoria/subcategoria, aparece na toolbar de Custos um **ícone de alerta "⚠ N item(ns) a classificar"** (some quando zera).
- Clicar abre o **`ClassificarItensModal`**: lista os pendentes, com `select` de **subcategoria** (categoria derivada exibida ao lado) e opção **"➕ Nova subcategoria"** (nome + categoria fixa).
- Ao classificar um item, o backend grava a classificação em `ITENS` e faz **back-fill** de `SUB_CATEGORIA`/`CATEGORIA` em **todos os custos daquele item** que estavam em branco.

**Subcategorias em runtime — nova aba `SUBCATEGORIA`:**
- O mapa fixo `categoriaMap` (código) passou a ser **estendido** por uma aba `SUBCATEGORIA (UUID | SUB_CATEGORIA | CATEGORIA)`. `categoriaDe()` consulta o mapa fixo **+** o mapa dinâmico (carregado no boot e recarregado ao criar subcategoria), continuando síncrono.
- Subcategoria nova aponta para uma das **categorias fixas** (CMV, FOLHA CANOAS/POA/TELE, DESPESA ADMINISTRATIVA, DISTRIBUIÇÃO DE LUCRO, IMPOSTOS).

### Changelog técnico — sessão 21/06/2026 (parte 2)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | `CUSTOS` ganhou `CHAVE_NFE` (16ª coluna); nova aba `SUBCATEGORIA`. `initSheets` agora **sincroniza o cabeçalho (linha 1) de todas as abas** com `TABS` — assim colunas/abas novas ganham rótulo numa planilha já existente, sem tocar nos dados. |
| `src/utils/switch-categoria.js` | `categoriaDe()` consulta mapa fixo **+** `dynamicMap`. Novos: `categoriasFixas`, `setSubcategoriasDinamicas()`, `listarSubcategorias()`. |
| `src/services/subcategoria.js` | **Novo** — `carregar()` (alimenta o mapa dinâmico no boot), `listar()`, `categorias()`, `criar({SUB_CATEGORIA,CATEGORIA})` (valida e grava na aba). |
| `src/services/custos.js` | Novos `importarLoteXml(notas)` (dedup por chave, cria fornecedor/item, importa item "a classificar", 2 casas), `itensAClassificar()`, `classificarItem({ITEM_UUID,SUB_CATEGORIA})` (atualiza item + back-fill nos custos). |
| `src/routes/custos.js` | `POST /custos/import-xml`, `GET /custos/itens-a-classificar`, `POST /custos/classificar`. |
| `src/routes/itens.js` | `GET /itens/subcategorias` agora retorna fixas + dinâmicas; novos `GET /itens/categorias` e `POST /itens/subcategorias`. |
| `src/app.js` | Chama `carregarSubcategorias()` após `initSheets()` no boot. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/api/resources.js` | `custosApi.importarXml/itensAClassificar/classificar`; `itensApi.categorias/criarSubcategoria`. |
| `src/utils/importParse.js` | Novo `parseNfeXml(xml)` (DOMParser → nota normalizada com itens). |
| `src/components/ImportModalXml.jsx` | **Novo** — aceita `.zip`, descompacta com JSZip, lê XMLs, prévia + resultado. |
| `src/components/ClassificarItensModal.jsx` | **Novo** — classifica itens pendentes; cria subcategoria nova. |
| `src/components/ImportResult.jsx` | Suporta o resumo do import de NF-e (notas puladas, itens a classificar) e erros sem `linha` (com `nota`). |
| `src/pages/Custos.jsx` | Botão "Importar NF-e (.zip)", ícone ⚠ "a classificar" (contador), e os dois modais; `carregar()` busca os pendentes. |
| `package.json` (frontend) | Dep nova: **`jszip`**. |

### Validação
- Backend: `node --check` OK em todos os arquivos alterados.
- Frontend: `vite build` OK (861 módulos; único aviso é o de tamanho de chunk, pré-existente).
- Extração dos XMLs validada com script sobre o `.zip` real (374 notas / 996 itens; 0 sem emitente/data/número). Execução real do app **não** foi possível por falta do `.env` (credenciais da Service Account), como nas sessões anteriores.

### Pendências em aberto (módulo NF-e)
- A importação não casa item por NCM/cEAN — só por descrição (`xProd`). Itens com descrições diferentes para o mesmo produto geram cadastros distintos a classificar.
- A coluna `CHAVE_NFE` não é exibida na listagem/edição de Custos (proposital); se um dia quiser auditar a nota de origem, ela está gravada.

---

## Atualizações — 30/06/2026

> Sessão focada em três frentes: **exclusão em massa de Custos**, **melhorias na classificação de itens** e **centralização da gestão de itens/subcategorias na página Itens**. Inclui uma correção de modelo (itens "órfãos" persistindo na fila de classificação).

### Custos — exclusão em massa de lançamentos

Na listagem de Custos, a barra de seleção (que já tinha "Editar em massa") ganhou **"Excluir selecionados"** (botão vermelho), com `ConfirmDialog` informando a quantidade e avisando que é irreversível.

- **Backend:** `POST /custos/bulk-delete` `{ uuids }` → `custos.removerEmMassa`, que apaga todos os UUIDs **numa única chamada** à API. A primitiva `sheets.deleteRowsByUuid(tab, uuids)` lê os registros uma vez, **agrupa as linhas em intervalos contíguos** e aplica os `deleteDimension` **de baixo para cima** (índices maiores primeiro), para que cada exclusão não invalide os índices das próximas. Não apaga linha a linha (isso quebraria a reindexação da planilha).

### Correção — itens "a classificar" persistindo após excluir custos (órfãos)

**Sintoma:** após excluir custos em massa de itens que estavam na fila "a classificar", os itens **continuavam aparecendo** no contador/modal de classificação.

**Causa:** a fila "a classificar" é derivada da aba `ITENS` (itens sem subcategoria/categoria), **não** dos custos. Excluir os custos não removia o item de `ITENS` — ele virava um **órfão** (item sem nenhum custo) e seguia na fila.

**Agora:**
- **`custos.itensAClassificar`** passou a retornar também a **contagem de custos pendentes por item** (`custos`) e a **filtrar apenas itens com ≥1 custo pendente** — itens sem custo não têm o que classificar e somem da fila imediatamente.
- **Excluir custo (individual e em massa)** chama `limparItensOrfaos()`, que remove de `ITENS` os itens **sem classificação que ficaram sem nenhum custo**. Itens **já classificados nunca são tocados** (curados pelo usuário). A exclusão em massa retorna também `itensRemovidos`.

### Tela de classificar itens (`ClassificarItensModal`) — melhorada

Antes era uma lista crua, item a item. Agora:
- **Busca por descrição** no topo, com contador `X de Y`.
- **Coluna "Custos"** mostrando quantos lançamentos pendentes cada item tem (ajuda a priorizar).
- **Seleção em massa:** checkbox por linha + "marcar todos os visíveis". Com itens marcados, surge uma barra para escolher **uma subcategoria e aplicá-la a todos de uma vez** (caso típico: vários itens da mesma subcategoria), com retorno de quantos itens/custos foram atualizados.
- **Classificação individual** (select + botão por linha) continua disponível.
- Backend: `POST /custos/classificar-lote` `{ ITEM_UUIDS, SUB_CATEGORIA }` → `custos.classificarItensEmLote`, que aplica a mesma subcategoria a vários itens e faz o **back-fill** nos custos sem classificação de todos eles, reusando `updateColumnForUuids` (uma chamada por coluna; lê ITENS/CUSTOS uma vez só).

### Modais largos (`modal-lg`)

O `Modal` ganhou prop opcional `className`. Nova variante **`.modal-lg`** (`max-width: 960px`) para telas com tabela. Além disso, **todo** `.modal` agora tem `max-height: 90vh; overflow-y: auto` — modais altos rolam dentro da viewport em vez de estourar. Aplicado ao `ClassificarItensModal` e ao novo `SubcategoriasModal` (resolve a reclamação de barras de rolagem apertadas: sem rolagem horizontal e a tabela usa `55vh`).

### Itens — central de classificação e gestão de subcategorias

A página **Itens** virou o lugar central para corrigir classificação e gerir subcategorias (antes isso só existia "escondido" dentro do fluxo de Custos). Dois novos botões na toolbar:

1. **"⚠ N item(ns) a classificar"** (aparece só quando há pendências) → abre o **mesmo `ClassificarItensModal`** (reaproveitado), com back-fill nos custos.
2. **"Subcategorias"** → abre o novo **`SubcategoriasModal`** (gestão completa):
   - **Lista** todas as subcategorias com **categoria**, **tipo** (Fixa do sistema / Personalizada) e **uso** (quantos itens e custos usam cada uma), com busca.
   - **Criar** subcategoria nova (nome + categoria fixa) no topo do modal.
   - **Excluir** as **personalizadas** — o botão fica desabilitado quando há uso, e o backend **bloqueia** a exclusão de subcategoria **em uso** (`em uso: N itens, M custos — reclassifique antes`) ou **fixa**. Garante que não fiquem itens/custos órfãos.

> Regra de negócio preservada: continua **só sendo possível criar subcategorias** (apontando para uma das categorias fixas — CMV, FOLHA CANOAS/POA/TELE, DESPESA ADMINISTRATIVA, DISTRIBUIÇÃO DE LUCRO, IMPOSTOS); **categorias não são criáveis**.

### Changelog técnico — sessão 30/06/2026 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | Novo `deleteRowsByUuid(tab, uuids)` — exclusão em massa em uma chamada (agrupa linhas contíguas em intervalos e aplica `deleteDimension` de baixo para cima). |
| `src/services/custos.js` | Novos `removerEmMassa({ uuids })`, `classificarItensEmLote({ ITEM_UUIDS, SUB_CATEGORIA })` e `limparItensOrfaos()` (chamado em `remover` e `removerEmMassa`). `itensAClassificar` agora inclui a contagem `custos` e filtra itens com ≥1 custo pendente. |
| `src/services/subcategoria.js` | Novos `listarGestao()` (lista combinada + flag `fixa` + uso em itens/custos) e `remover({ SUB_CATEGORIA })` (trava em fixas e em subcategorias em uso). |
| `src/routes/custos.js` | Novas rotas `POST /custos/bulk-delete` e `POST /custos/classificar-lote`. |
| `src/routes/itens.js` | Novas rotas `GET /itens/subcategorias-gestao` e `POST /itens/subcategorias/remover`. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/api/resources.js` | `custosApi`: `removerEmMassa`, `classificarLote`. `itensApi`: `subcategoriasGestao`, `removerSubcategoria`. |
| `src/components/Modal.jsx` | Aceita prop `className` (variar tamanho). |
| `src/components/ClassificarItensModal.jsx` | Reescrito: busca, coluna de custos, seleção + classificação em massa, `modal-lg`, tabela `55vh`. |
| `src/components/SubcategoriasModal.jsx` | **Novo** — gestão de subcategorias (lista fixa/personalizada + uso, criar, excluir personalizada com trava de uso). |
| `src/pages/Custos.jsx` | Botão "Excluir selecionados" + `ConfirmDialog` + handler `excluirEmMassa`. |
| `src/pages/Itens.jsx` | Carrega a contagem de pendentes; botões "Subcategorias" e "⚠ N a classificar"; renderiza `ClassificarItensModal` e `SubcategoriasModal`. |
| `src/styles.css` | `.modal` ganhou `max-height: 90vh; overflow-y: auto`; nova variante `.modal.modal-lg { max-width: 960px; }`. |

### Validação

- Backend: `node --check` OK em todos os arquivos alterados.
- Frontend: `vite build` OK (861 módulos; único aviso é o de tamanho de chunk, pré-existente).
- **Execução real contra a planilha** (diferente das sessões anteriores, que não tinham `.env`): rodado um roteiro E2E com **dados descartáveis** contra a base real — **19/20 verificações OK** (a 1 restante foi falha de asserção do próprio script — checava status HTTP 200 numa resposta que corretamente retorna erro; a trava de "subcategoria em uso" funcionou). Cobertura: criar/gerir/excluir subcategoria, trava de uso (em uso e fixa), import NF-e fake → classificação em massa com back-fill, exclusão em massa, limpeza de órfão, e preservação de itens já classificados. Baseline 100% restaurado ao final (2695 itens / 27 pendentes).

### Pendências em aberto
- O cadastro manual de Folha ("+ Novo lançamento") continua existindo (folha é sempre custo) — remoção opcional, já anotada em sessões anteriores.
- Itens órfãos pré-existentes (sem classe e sem custo, criados antes desta correção) só são limpos quando ocorre a próxima exclusão de custo; o filtro de `itensAClassificar` já os esconde da fila enquanto isso.

---

## Atualizações — 30/06/2026 (parte 2)

> Ajustes de usabilidade: drill-down por Tag no Dash Folha, mais largura/visibilidade na listagem de Custos e campo de subcategoria pesquisável por digitação. Tudo no frontend, sem mudança de backend.

### Dash Folha — drill-down por Tag na pizza (dropdown + clique)

Antes, no Dash Folha, só a **"Evolução mensal"** tinha dropdown (e clique para filtro global de mês). Agora a pizza **"Participação por Tag"** também é interativa, espelhando a pizza de categorias do Dash Custos:

- **Dropdown "Filtrar por tag..."** no cabeçalho do card + **clique na fatia/legenda** selecionam uma tag (`selTag`).
- A tag selecionada **destaca a fatia** (borda branca; demais esmaecidas) e **recorta** os KPIs (Total no período/mês, Lançamentos), o **Subtotal por Item** e o **Cruzamento Tag × Item**.
- A **pizza e a tabela "Subtotal por Tag" continuam sobre todas as tags** (base `baseMes`), com o **%** relativo ao total de todas as tags (`totalBaseMes`) — permite trocar de tag a qualquer momento. A tabela "Subtotal por Tag" ficou **clicável** (linha destacada quando selecionada).
- **Chip removível** "Tag: … ✕" na barra de filtros ativos (junto do chip de mês). O drill se **auto-limpa** se a tag sair da base (mudança de período/mês/filtro).
- Camadas derivadas: `base → baseMes (mês) → baseTag (tag)`. Implementação 100% frontend (`DashFolha.jsx`, estado `selTag`).

### Custos — mais largura e botão "Excluir" sempre visível

- A área de conteúdo (`.main`) passou de **`max-width: 1400px` → `1760px`**, aproveitando melhor telas largas (vale para todas as páginas).
- A **coluna de ações da tabela de Custos ficou fixada à direita** (`position: sticky; right: 0`): mesmo com rolagem horizontal em telas menores, **Editar/Excluir nunca somem**. Nova classe `.sticky-actions` (com sombra de profundidade e fundo acompanhando hover/seleção), aplicada à `<table>` da listagem de Custos.

### Classificar itens — subcategoria pesquisável por digitação

Na tela de classificar itens (`ClassificarItensModal`), os `<select>` de subcategoria (na **classificação individual por linha** e na **classificação em massa**) viraram um combo **`input` + `datalist`**: dá para **escolher na lista ou digitar para filtrar** rápido.

- Resolução **case-insensitive** para o valor canônico (`resolveSub`): o texto digitado é casado contra a lista; o botão "Classificar" só habilita quando casa com uma subcategoria válida (evita gravar subcategoria inexistente). A categoria derivada é exibida ao lado, como antes.
- Um único `<datalist id="subcats-classif-dl">` compartilhado por todos os campos.

### Changelog técnico — 30/06/2026 (parte 2)

| Arquivo | O que mudou |
|---|---|
| `src/pages/dash/DashFolha.jsx` | Estado `selTag` + `toggleTag`; `baseTag` (drill de tag) alimenta KPIs/Item/Cruzamento; pizza "Participação por Tag" com dropdown + clique + destaque; tabela "Subtotal por Tag" clicável; chip de tag; `%` da tag sobre `totalBaseMes`; auto-limpa o drill fora da base. |
| `src/components/ClassificarItensModal.jsx` | `<select>` de subcategoria (linha e massa) → `input` + `datalist` (`subcats-classif-dl`); `subByName` case-insensitive + helper `resolveSub`; botões habilitam só com subcategoria válida. |
| `src/pages/Custos.jsx` | `<table>` da listagem com classe `sticky-actions`. |
| `src/styles.css` | `.main` `max-width` 1400 → 1760; nova classe `.sticky-actions` (coluna de ações fixa à direita, com hover/seleção). |

### Validação
- Frontend: `vite build` OK (861 módulos; único aviso é o de tamanho de chunk, pré-existente). Sem mudança de backend.

---

## Atualizações — 30/06/2026 (parte 3)

> Reforma do formulário de lançamento de Custo (cascata pesquisável + criação de item inline), filtro por item na listagem, e a evolução do modelo de **TAG no item de folha** (herança automática nos custos). Também: subtotal e listagem completa de tags no cruzamento do Dash Folha.

### Lançamento de Custo — cascata Categoria → Subcategoria → Item (pesquisável)

O `<select>` único de item (com ~2.700 itens) foi substituído por uma **cascata pesquisável por digitação** (combos `input` + `datalist`, resolução case-insensitive):

- **Categoria → Subcategoria → Item**, cada um filtrando o próximo. A subcategoria fica restrita à categoria; escolher a subcategoria também confirma/preenche a categoria.
- **Busca por item** funciona sempre, respeitando o filtro mais específico já escolhido: **subcategoria → categoria → todos**. Uma linha de ajuda mostra o escopo e a contagem. Ao **selecionar um item**, ele **preenche automaticamente** categoria/subcategoria (e a Tag, se o item tiver — ver abaixo).
- **Criação de item inline:** quando o texto digitado não casa com nenhum item da subcategoria, aparece **"➕ Criar item 'XYZ' em [SUBCATEGORIA]"**, que cria o item na hora (categoria derivada) e o seleciona — sem sair do formulário.
- **Fornecedor** também virou combo pesquisável. O "exige Tag" (folha) passou a derivar da **categoria escolhida**.

### Custos — filtro por item na listagem

A toolbar de filtros da listagem de Custos ganhou o campo **"Item"** (busca por trecho, case-insensitive), combinável com Mês/Ano, Categoria, Fornecedor e Nº Nota.

### TAG no item de folha (nova coluna em ITENS) + herança automática

Evolução do modelo: além de a TAG ser atributo do **lançamento**, agora o **item de folha** (FOLHA CANOAS/POA/TELE) pode ter uma **TAG própria** (opcional). A aba `ITENS` ganhou a coluna **`TAG`** (o `initSheets` sincroniza o cabeçalho na planilha existente).

**Regra central: o custo sempre respeita a TAG do item.**
- **Custo novo (form):** ao selecionar um item com tag, o custo **herda a tag** do item (o form auto-preenche; o backend também usa `item.TAG` como fallback quando o payload não traz tag).
- **Importação (planilha e NF-e):** o custo **herda `item.TAG`** quando o item já tem tag.
- **Ao salvar o item (criar/editar) com tag:** a tag é **aplicada automaticamente a todos os custos daquele item** (sobrescreve onde estiver diferente/vazia) — escopo barato (1 leitura + 1 escrita de CUSTOS). O modal informa quantos custos foram atualizados. **Trocar a tag do item** re-sincroniza os custos. (Não limpa custos ao **remover** a tag do item, para não deixar folha sem tag.)
- **Botão "↻ Reprocessar tags (geral)"** na página Itens: sincroniza **todos** os itens com tag de uma vez — caminho **mais pesado**, deixado como sincronização pontual (ex.: após carga histórica). No dia a dia não é necessário, pois salvar o item já resolve.
- Itens **não-folha ignoram** qualquer tag (fica vazia). Na página Itens: campo Tag só aparece para itens de folha; nova **coluna Tag** na tabela.

> Decisão de UX: em vez de um "flag de reprocessar" manual, o reprocessamento por item é **automático ao salvar** (o custo sempre segue o item), o que é bem mais barato que o reprocessar global.

### Dash Folha — Cruzamento Tag × Categoria

- A coluna do último relatório passou de **Item** para **Categoria** (FOLHA CANOAS/POA/TELE; lançamentos sem categoria caem em "(sem categoria)").
- **Linha de Subtotal** no rodapé: soma de cada coluna (categoria) e, no cruzamento com "Total", o **total geral**.
- **Todas as tags cadastradas sempre aparecem** como linhas (mesmo sem lançamento), com **R$ 0,00** nas células sem valor (antes mostrava "—" e omitia tags sem dados).

### Changelog técnico — 30/06/2026 (parte 3)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | `TABS.ITENS` ganhou a coluna `TAG` (5ª). |
| `src/services/itens.js` | `listar` inclui `TAG`; `resolverTagItem` (tag só p/ folha, opcional, validada); `criar`/`atualizar` gravam/validam TAG e chamam `aplicarTagAosCustosDoItem` (auto-aplica a tag aos custos do item, retorna `custosAtualizados`); novo `reprocessarTagsNosCustos` (sincronização geral). |
| `src/services/custos.js` | `montarLinha` usa `item.TAG` como fallback da tag; `importarLote` e `importarLoteXml` herdam `item.TAG` no custo. |
| `src/routes/itens.js` | Nova rota `POST /itens/reprocessar-tags`. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/pages/Custos.jsx` | Formulário em cascata Categoria→Subcategoria→Item (combos `datalist`), busca de item por escopo, criação de item inline, fornecedor pesquisável, tag herdada do item; filtro "Item" na listagem. |
| `src/pages/Itens.jsx` | Campo Tag (folha) no form + coluna Tag; auto-aplica ao salvar (mensagem de custos atualizados); botão "↻ Reprocessar tags (geral)"; carrega `tags`. |
| `src/pages/dash/DashFolha.jsx` | Cruzamento Tag × Categoria: rodapé de Subtotal + Total geral; lista **todas** as tags cadastradas com R$ 0,00 nas vazias. |
| `src/api/resources.js` | `itensApi.reprocessarTags`. |

### Validação
- Backend: `node --check` OK. Frontend: `vite build` OK.
- **E2E contra a planilha real** (dados descartáveis, baseline restaurado):
  - Bloco TAG/reprocessar (11/11): item folha com tag, listagem com TAG, item não-folha ignora tag, custo herda tag do item, import de folha em branco + reprocessar aplica a tag.
  - Bloco auto-aplicar (11/11): salvar item com tag aplica aos custos **sem** reprocessar global; import herda tag de item já tagueado; trocar a tag do item atualiza os custos.

---

## Nova Feature — Importação de Custo via NFS-e (PDF) — 30/06/2026

> Implementa o `FEATURE_IMPORT_NFSE_PDF.md`. **Terceiro caminho** de lançamento de Custo (além do form manual e do import de NF-e XML `.zip`): importação de **NFS-e de serviço** (DANFSe v1.0, PDF com texto selecionável) → **1 nota = 1 item = 1 custo, sempre `QTD = 1`**. Um PDF por vez.

### Fluxo
Página **Custos** → botão **"Importar NFS-e (PDF)"** → seleciona 1 PDF → o frontend extrai os campos (pdfjs-dist, sem OCR) e abre uma **tela de conferência editável** (Data/Competência, Nº Nota, Fornecedor, Item, Valor com Qtd=1) indicando se Fornecedor/Item são **novos ou existentes** → confirma → grava o Custo. Se a `CHAVE_NFE` já existir, mostra aviso e **bloqueia** (dedup).

### Mapeamento (PDF → CUSTOS), validado nos 2 exemplos (Canoas e Porto Alegre)
| PDF (DANFSe) | CUSTOS | Regra |
|---|---|---|
| Competência da NFS-e | `DATA_NOTA` | `DD/MM/YYYY`; deriva MES_ANO/MES_NUM/ANO/DIA_MES_ANO. |
| Número da NFS-e | `NUM_NOTA` | direto. |
| Nome/Nome Empresarial (bloco **EMITENTE**) | `FORNECEDOR` | 1ª ocorrência após "EMITENTE DA NFS-e" (a 2ª é o TOMADOR = Kampeki). Remove CPF/CNPJ colado no fim (`/\s*\d{9,}\s*$/`). Casa/cria por nome. |
| Código de Tributação Nacional | `ITEM` | junta as linhas até "Código de Tributação Municipal" e remove o prefixo `NN.NN.NN - ` (`/^\d{2}\.\d{2}\.\d{2}\s*-\s*/`). Descrição longa pode vir truncada com `...` na própria origem. |
| Valor Líquido da NFS-e | `VALOR_UNIT` = `VALOR_TOTAL` | mesmo valor (2 casas); `QTD = 1`. |
| Chave de Acesso da NFS-e | `CHAVE_NFE` | reaproveita a coluna do import de NF-e XML como chave de dedup (NFS-e tem 50 díg.; coluna é texto livre). |

`SUB_CATEGORIA`/`CATEGORIA`/`TAG` seguem a regra já existente: item novo entra **"a classificar"** (aparece no `ClassificarItensModal`/contador ⚠); item existente herda a classificação e a **TAG** do sistema.

### Arquitetura (extração no front, negócio no back — mesmo padrão do NF-e XML)

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `package.json` | Nova dependência **`pdfjs-dist`** (^4). |
| `src/utils/parseNfsePdf.js` | **Novo** — extrai o texto do PDF (`pdfjs-dist`, worker via `?url`) e localiza cada campo por âncora de rótulo; aplica as limpezas de ITEM/FORNECEDOR; retorna `{ chaveNfse, numNota, dataNota, fornecedor, item, valor, avisos[] }`. |
| `src/components/ImportNfsePdfModal.jsx` | **Novo** — upload + tela de conferência editável, indicadores "novo/existente" p/ fornecedor e item, aviso+bloqueio de chave já importada, resumo ao salvar. |
| `src/pages/Custos.jsx` | Botão "Importar NFS-e (PDF)" + render do modal (passa `fornecedores`/`itens`/`custos`). |
| `src/api/resources.js` | `custosApi.importarNfse(payload)`. |

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/services/custos.js` | Novo `importarNfse({ chaveNfse, numNota, dataNota, fornecedor, item, valor })` — dedup por `CHAVE_NFE` (erro `code: 'CHAVE_DUPLICADA'`), cria fornecedor/item (item novo "a classificar"), QTD=1, `VALOR_UNIT=VALOR_TOTAL`, herda TAG do item, grava com `CHAVE_NFE`. |
| `src/routes/custos.js` | Nova rota `POST /custos/import-nfse` (chave duplicada → **HTTP 409**). |

### Validação
- Extração validada com um script Node usando o **próprio `pdfjs-dist`** sobre os 2 PDFs reais: **12/12 campos corretos** (chave, número, data, fornecedor limpo, item sem código, valor) — Canoas e Porto Alegre.
- Backend `node --check` OK; frontend `vite build` OK (worker do pdfjs empacotado).
- **E2E do endpoint contra a planilha real** (dados de teste, baseline restaurado) — **9/9**: cria fornecedor+item("a classificar"), `QTD=1`, `VALOR_UNIT=VALOR_TOTAL`, data/mês derivados, **reimport da mesma chave → 409 bloqueado**, itens órfãos limpos ao excluir os custos.
- Pendente de teste manual: o click-through da UI no navegador (upload real do PDF pelo `<input file>` + modal). A extração `pdfjs-dist` foi validada com a mesma lib fora do browser; o build empacota o worker corretamente.

### Fora de escopo (como no doc da feature)
Importação em lote de vários PDFs, OCR (foto/print), casamento de fornecedor por CNPJ/CPF, e tabela LC 116 para descrições truncadas. O backend já nasce por-nota (`importarNfse` recebe 1 objeto), então lote depois é iterar a mesma função.

---

## Novas Features — Saída (backup mensal) e Exportar Relatório em PDF — 30/06/2026

> Duas saídas de dados, **100% frontend** (sem mudança de backend). Reaproveitam `custosApi.listar()` e os dados já computados nos dashboards.

### 1. Saída — Backup mensal (planilha .xlsx)

Nova aba no **menu lateral** (seção "Saída") → página **`/saida`**. O usuário escolhe o **Mês/Ano** e baixa uma planilha `.xlsx` com **todos os custos daquele mês** (backup fiel da aba CUSTOS).

- Geração no navegador com **SheetJS (`xlsx`)** — a dependência já existia (usada no "Baixar modelo").
- Colunas: DATA, Nº NOTA, MÊS/ANO, FORNECEDOR, ITEM, SUBCATEGORIA, CATEGORIA, TAG, QTD, VALOR UNIT, VALOR TOTAL, CHAVE NFE, UUID. Linha de **TOTAL** ao final. Arquivo: `backup-custos-MM-YYYY.xlsx`.
- A página mostra uma prévia (lançamentos + total) do mês selecionado antes de baixar. Como a folha é lançada como custo de categoria FOLHA, o backup do mês já inclui os custos de folha.
- Arquivos: `src/pages/Saida.jsx` (**novo**), rota em `App.jsx`, link em `Layout.jsx` (nova seção "Saída").

### 2. Exportar Relatório de Custos em PDF

No **Dash Custos**, botão **"⬇ Exportar PDF"** (ao lado do título) gera um PDF do relatório **conforme os filtros ativos** (período, mês selecionado e drill-down de categoria/subcategoria) — pronto para enviar a alguém.

- Geração com **`jspdf` + `jspdf-autotable`** (novas dependências). Conteúdo: cabeçalho com a marca (verde institucional) e data de geração; linha de **Período/Filtros** aplicados; **KPIs** (Total e Nº de lançamentos); **gráficos** (ver abaixo); tabelas **Total por categoria**, **Total por subcategoria** (respeitando o drill) e **Top N itens** (valor, % e variação); rodapé com paginação. Arquivo: `relatorio-custos-AAAA-MM-DD.pdf`.
- **Gráficos no PDF (desenhados para o relatório):** em vez de capturar os gráficos escuros da tela (que ficavam ruins no papel branco), o PDF **desenha os próprios gráficos em vetor** (primitivas do jsPDF), com **tema claro e cores da marca**, nítidos e alinhados ao layout do relatório:
  - **Custos por mês** — barras verticais (coral) com rótulos de mês e valores compactos (`brlCompact`); rótulos alternam quando há muitos meses.
  - **Custos por categoria** — **barras horizontais** (mais legíveis num relatório que pizza), com nome, barra proporcional (paleta da marca), valor e %.
- Recebe os dados **já computados** pelo `DashCustos` (`porMes`, `porCategoria`, ...) — o PDF reflete os filtros/drill ativos, sem recalcular e sem depender de captura de tela.
- Arquivos: `src/utils/exportPdf.js` (**novo** — `exportarRelatorioCustos(...)` com os desenhos `barrasMes`/`barrasCategoria`), botão + handler `exportarPdf()` em `src/pages/dash/DashCustos.jsx`. O Dash Folha pode ganhar o mesmo botão depois (util reutilizável).

### Validação
- Frontend: `vite build` OK (empacota `xlsx`, `jspdf`, `jspdf-autotable`; aviso de tamanho de chunk pré-existente).
- Geração de PDF validada por smoke test em Node: os dois gráficos vetoriais (barras por mês + barras horizontais por categoria) + tabelas (autoTable) → PDF válido, sem erros.
- Backend: inalterado.

### Correção — escala compacta dos gráficos (milhão/bilhão)

Os eixos/rótulos dos gráficos só formatavam até **milhar** (`R$${(v/1000).toFixed(0)}k`), então valores em **milhão** apareciam feios (ex.: `1.500.000` → "1.500k"). Novo helper **`brlCompact(value)`** em `src/utils/format.js` trata **k / mi / bi** (`R$ 12k`, `R$ 1,5mi`, `R$ 1,2bi`) e foi aplicado em **todos os gráficos**: eixos do **Dash Custos**, **Dash Folha** e **Análise por Período** (`tickFormatter`), e os rótulos de valor do **PDF** (`exportPdf.js`). `vite build` OK.

---

## Atualizações — 02/07/2026

> Duas frentes: **Exportar PDF** replicado no Dash Folha e no Dash por Período (antes só existia no Dash Custos), e uma **barra informativa de uso de células** da planilha no lançamento de Custos.

### Exportar Relatório em PDF — Dash Folha e Análise por Período

O botão **"⬇ Exportar PDF"** que existia só no **Dash Custos** foi estendido ao **Dash Folha** e à **Análise por Período** (abas Custos e Folha), reaproveitando o mesmo padrão: **gráficos vetoriais desenhados para o relatório** (tema claro, cores da marca), sem captura da tela escura, e refletindo **os filtros/drill-down ativos** no momento (exporta o que está na tela).

**`src/utils/exportPdf.js`** ganhou:
- `barrasMes(doc, ..., color = CORAL)` — o gráfico de barras por mês passou a aceitar cor (coral nos Custos, **teal** na Folha).
- Helpers compartilhados `rodape(doc, M)` (paginação em todas as páginas) e `ensureSpace(doc, y, need, M)` (quebra de página quando o próximo bloco não cabe) — extraídos do fluxo de Custos e reusados nos novos relatórios.
- `barrasAB(doc, x, y, w, rows, topN)` — **barras horizontais agrupadas Período A (teal) × B (coral)** com legenda e rótulos compactos, para a Análise por Período.
- **`exportarRelatorioFolha({...})`** — cabeçalho com a marca + data, Período/Filtros, KPIs (Total e Nº de lançamentos), gráfico **Folha por mês** (barras teal), **Participação por Tag** (barras horizontais), tabela **Subtotal por Item** (top N) e o **Cruzamento Tag × Categoria** (autoTable com linha de Subtotal/Total geral). Arquivo: `relatorio-folha-AAAA-MM-DD.pdf`.
- **`exportarRelatorioPeriodo({ tipo, periodoALabel, periodoBLabel, totalA, totalB, secoes })`** — genérico para Custos e Folha; KPIs A/B + variação e, por seção, o **gráfico A×B (top 8)** seguido da **tabela detalhada** (todas as chaves + Δ absoluto/percentual). Arquivo: `analise-periodo-{custos|folha}-AAAA-MM-DD.pdf`.

**Wiring (frontend):**
- `src/pages/dash/DashFolha.jsx` — botão no cabeçalho + handler `exportarPdf()` (usa `porMes`/`porTag`/`porItem`/`cruzamento` já computados; rótulos refletem o filtro de tag, o mês e o drill de tag ativos).
- `src/pages/dash/DashPeriodo.jsx` — botão por aba (componente `AnaliseHeader`); as comparações (`comparar(...)`) viraram `useMemo` reaproveitados por tela + PDF; novo helper `periodLabel({de, ate})` para rotular os períodos A/B.

### Custos — barra informativa de uso de células (limite de 10M do Google Sheets)

No **canto superior esquerdo** do lançamento de **Custos** (logo abaixo do título), uma **barra de progresso informativa** mostra quão perto a planilha está do **limite de 10 milhões de células** do Google Sheets. **É apenas informativo — não bloqueia nada.**

- **Cores (traffic-light):** **verde até 60%**, **laranja de 60% a 90%**, **vermelho a partir de 90%**.
- **Métrica (decisão de modelagem):** conta a **grade** de células — `Σ (rowCount × colCount)` de todas as abas — que é **exatamente o que o Google mede contra o limite de 10M** (inclui células vazias dentro da grade e o buffer de linhas do `appendRows`). Preferido a "só células com dado" de propósito: como alerta de proximidade do teto, precisa refletir o que o Google conta, senão a barra mostraria um número otimista e o limite seria atingido de surpresa. O tooltip/sublinha deixam claro que é "vs. limite do Google Sheets".

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | Novo `getCellUsage()` — 1 chamada de metadados (`fields: sheets(properties(title,gridProperties(rowCount,columnCount)))`); retorna `{ used, limit, sheets: [...] }`. Limite = `SHEETS_CELL_LIMIT` do `.env` ou `10_000_000`. |
| `src/app.js` | Nova rota `GET /api/meta/cell-usage` (protegida por JWT). |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/api/resources.js` | Novo `getCellUsage()` (`GET /meta/cell-usage`). |
| `src/components/CellUsageBar.jsx` | **Novo** — busca o uso no mount, renderiza a barra com a cor por faixa; se a chamada falhar, **some** (informativo, não atrapalha a página). |
| `src/pages/Custos.jsx` | Renderiza `<CellUsageBar />` entre o título e a toolbar. |
| `src/styles.css` | Classes `.cell-usage`, `.cell-usage-head/-track/-fill/-sub`. |

### Validação
- Backend: `node --check` OK em `sheets.js` e `app.js`.
- Frontend: `vite build` OK (1253 módulos; único aviso é o de tamanho de chunk, pré-existente).
- Execução real do app **não** foi possível nesta sessão por falta do `.env` (credenciais da Service Account). Pendente de teste manual no navegador: baixar os PDFs de Folha e de Período, e ver a barra de uso de células com os números reais da planilha.

---

## Atualizações — 02/07/2026 (parte 2) — Instalador Windows (app desktop Electron)

> Objetivo: entregar a um **usuário Beta** um instalador `.exe` que ele instala e roda na própria máquina Windows, **sem precisar instalar Node** nem configurar nada. Conexão fixa embutida, controle de versão por build, e caminho de atualização (sobrescreve e roda a versão nova). Investigação e decisões alinhadas ponto a ponto antes de implementar.

### Decisões de arquitetura (alinhadas)

- **Empacotamento: Electron + `electron-builder` (NSIS) + `electron-updater`.** O app sobe o backend Express embutido em `127.0.0.1` numa **porta livre** e abre uma janela apontando pra ele; o próprio Express serve o build do frontend + as rotas `/api` (mesma origem, então o `/api` relativo do `client.js` funciona sem mudança). Node vem dentro do Electron — o usuário não instala nada.
- **Distribuição do update: handoff manual por agora.** Você gera um `.exe` novo e envia; o instalador **sobrescreve** a versão anterior. O `electron-updater` já está **cabeado e dormente**: quando quiser auto-update, basta definir `UPDATE_FEED_URL` (provider `generic`, um host HTTP estático) no `build/.env` — sem retrabalho de código.
- **Config fixa "vai junto no build":** as credenciais (Service Account, `JWT_SECRET`, admin, `GOOGLE_SHEET_ID`) ficam em `desktop/build/.env` (não versionado), empacotado como `extraResources` → `resources/.env`. O Electron carrega esse `.env` para `process.env` antes de subir o backend.
- **⚠ Ponto sensível registrado:** o `.env` empacotado vai **plaintext** para o disco do cliente — qualquer um com o app instalado consegue extrair a chave da Service Account, o segredo JWT e a senha admin. **Aceitável para 1 Beta de confiança**, tratando a chave como **descartável** (SA com acesso só a essa planilha; rotacionar/revogar após o Beta; nunca comitar credenciais). O "conserto de verdade" ao passar de 1 usuário é **hospedar o backend central** (cliente vira thin client; nenhum segredo é distribuído) — recomendado como evolução.

### Mudanças no código

**Backend**
| Arquivo | O que mudou |
|---|---|
| `backend/src/app.js` | Refatorado para **exportar `startServer({ port, staticDir })`** (o Electron controla start/porta; `port: 0` = porta livre em `127.0.0.1`), mantendo o modo standalone (`node src/app.js` ainda sobe sozinho via checagem `invokedDirectly`). Passou a **servir `frontend/dist` estático + fallback SPA** quando há build disponível (via `FRONTEND_DIST` ou caminho relativo). Novo endpoint **público `GET /api/version`** (`{ version }`, de `APP_VERSION` injetado pelo Electron ou do `package.json`). |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/components/VersionBadge.jsx` | **Novo** — selo fixo no **canto inferior direito**, em **todas as telas (inclusive login)**, mostrando `v<versão>`. Lê `/api/version` (público). |
| `src/main.jsx` | Renderiza `<VersionBadge />` junto do `<App />`. |
| `src/styles.css` | Classe `.version-badge` (fixed, bottom-right, pill discreta). |

**Camada desktop (nova pasta `desktop/`)**
| Arquivo | O que é |
|---|---|
| `desktop/main.js` | Processo principal do Electron (CJS). Carrega o `.env` empacotado, sobe o backend (import dinâmico do ESM por caminho absoluto), abre a janela; instância única; links externos no navegador; `setupAutoUpdate()` só age se `UPDATE_FEED_URL` estiver definida. |
| `desktop/package.json` | Deps do Electron + config do `electron-builder`. **`version` = fonte única da versão.** `extraResources`: `backend` (com node_modules, menos `.env`), `frontend/dist` → `frontend-dist`, `build/.env` → `.env`. Alvo `win/nsis` (por-usuário, sem admin, atalho). Scripts `start`, `icon`, `build:frontend`, `pack`, `dist`. |
| `desktop/build/.env.example` | Modelo da config fixa (copiar p/ `build/.env` e preencher). |
| `desktop/build-icon.js` | Gera `build/icon.ico` (multi-resolução 16→256) a partir de `frontend/public/favicon.svg` usando `sharp` + `png-to-ico`. O `.ico` é versionado; regenerar só se mudar a logo (`npm i -D sharp png-to-ico && npm run icon`). |
| `desktop/build/icon.ico` | Ícone da marca (selo KMPK) usado no `.exe`/instalador/janela. |
| `desktop/.gitignore` | Ignora `node_modules/`, `dist/` e **`build/.env`** (segredo). |
| `desktop/README-INSTALADOR.md` | Passo a passo: pré-requisitos, definir versão, `npm run dist`, onde fica o `.exe`, e como ligar o auto-update depois. |

### Fluxo de build/versão/entrega

1. **Versão:** editar `desktop/package.json` → campo `version` (SemVer). É o número do rodapé do app e o que o updater compara quando ligado.
2. **Build:** dentro de `desktop/` → `npm run dist` (faz `vite build` do frontend → empacota backend+frontend+`.env` → gera o NSIS).
3. **Saída:** `desktop/dist/KampekiFinance-Setup-<versao>.exe` (entregue ao cliente), mais `latest.yml` + `.blockmap` (usados só no auto-update) e `win-unpacked/` (teste sem instalar).
4. **Atualizar cliente (manual):** subir a `version` → `npm run dist` → enviar o novo `.exe` (sobrescreve).

### Validação
- Backend: `node --check` OK (`app.js`). Frontend: `vite build` OK (1253 módulos; aviso de chunk pré-existente).
- Desktop: `node --check main.js` OK; `package.json` válido; **`build/icon.ico` gerado** (370 KB, multi-resolução) a partir do favicon.
- **1º build real gerado pelo usuário** com `electron-builder 24.13.3` / `electron 31.7.7`: `KampekiFinance-Setup-1.0.0.exe` criado com sucesso (inicialmente com o ícone padrão do Electron; **corrigido nesta sessão** apontando `win.icon` → `build/icon.ico`).
- Pendente: instalar o `.exe` numa máquina limpa e validar o app conectando à planilha (depende do `desktop/build/.env` com credenciais reais).

### Pendências em aberto (instalador)
- Ligar o **auto-update** quando houver host HTTP definido (`UPDATE_FEED_URL` no `build/.env`) e publicar `.exe` + `latest.yml` + `.blockmap` a cada release.
- Ao passar de 1 usuário, **migrar para backend hospedado** para não distribuir credenciais.
- **Rotacionar/revogar** a chave da Service Account embutida após o Beta.
- Assinatura de código (code signing) opcional — sem ela, o Windows SmartScreen exibe aviso na 1ª execução.

---

## Atualizações — 02/07/2026 (parte 3) — 1º teste em máquina do cliente + trava de credenciais

> O instalador foi levado a **outro computador** e o app abriu normalmente, mas o **login não entrava**. Diagnóstico, correção e uma trava para não repetir.

### Bug — login não autentica no app instalado

**Sintoma:** app instala e abre, mas `admin@financesheet.local` / senha real → "Credenciais inválidas".

**Causa (confirmada inspecionando `dist/win-unpacked/resources/.env`):** o instalador foi **gerado enquanto o `desktop/build/.env` ainda tinha os valores de exemplo** (`ADMIN_EMAIL=admin@kampeki.local`, `ADMIN_PASSWORD=defina_uma_senha`). As credenciais reais foram preenchidas **depois**, mas o `.exe` não foi regerado. O login compara contra o `.env` empacotado (`routes/auth.js`), então só as credenciais de exemplo "funcionariam" naquele build — não as reais.

**Correção:** com o `build/.env` já contendo as credenciais reais (admin real + `JWT_SECRET` + `GOOGLE_SHEET_ID` + `GOOGLE_CREDENTIALS_JSON` com `private_key`), **regerar o instalador** e reinstalar. Versão subida para **1.0.1** (aparece no selo do rodapé — confirma visualmente que o build novo está rodando).

### Trava nova — `check-env` (barra placeholders antes de empacotar)

Para o erro não se repetir, um **pré-build** valida o `.env` e **falha o build** se algo estiver faltando/placeholder — antes era possível empacotar silenciosamente um `.env` de exemplo.

| Arquivo | O que é |
|---|---|
| `desktop/check-env.js` | **Novo** — lê `build/.env` (via dotenv) e aborta (exit 1) se: arquivo ausente; `ADMIN_EMAIL` vazio/`admin@kampeki.local`; `ADMIN_PASSWORD` vazio/`defina_uma_senha`; `JWT_SECRET` placeholder; `GOOGLE_SHEET_ID` vazio/placeholder; `GOOGLE_CREDENTIALS_JSON` ausente/JSON inválido/sem `private_key`+`client_email`. Sucesso imprime o email de login que vai no build. |
| `desktop/package.json` | Script `dist` agora roda `node check-env.js` **antes** do `vite build`/`electron-builder`; novo script avulso `check-env`. Versão → `1.0.1`. |

### Entrega ao cliente — qual arquivo enviar

**Apenas 1 arquivo:** `desktop/dist/KampekiFinance-Setup-<versao>.exe` (autocontido — Node + backend + frontend + `.env` embutidos; ~300 MB, enviar por Drive/WeTransfer). **Não** enviar `latest.yml`, `.blockmap`, `builder-*.yml/.yaml` (só auto-update/diagnóstico) nem `win-unpacked/` (teste local). No cliente: fechar o app → rodar o Setup (sobrescreve) → login com as credenciais reais → conferir a versão no rodapé.

### Validação
- `check-env` roda OK contra o `build/.env` atual (credenciais reais; login `admin@financesheet.local`).
- Build **1.0.1** gerado com sucesso (`KampekiFinance-Setup-1.0.1.exe`). Pendente: reinstalar no PC do cliente e confirmar o login real + o `v1.0.1` no rodapé.

---

## Atualizações — 06/07/2026 — versão 1.1.0

> Sessão de ajustes pedidos pelo gestor para a **v1.1.0**: buscas na tela de Custos, correção de bug no reprocessamento de tags (com **mudança de regra**), remoção da categoria IMPOSTOS, responsividade em Full HD @125%, controle de zoom embutido e um novo gráfico de composição por grupo no Dash Custos. Versão do `desktop/package.json` subida para **1.1.0**.

### Custos — coluna e busca de Subcategoria + busca por Tag
Na **listagem de Custos**:
- Nova **coluna "Subcategoria"** (entre Categoria e Tag).
- Novo filtro **Subcategoria** (combo `input` + `datalist`, **busca por trecho** case-insensitive; as opções se restringem à categoria escolhida).
- Novo filtro **Tag** (select das tags presentes nos custos).
- Ambos combinam com os filtros já existentes (Mês/Ano, Categoria, Fornecedor, Nº Nota, Item). Ao trocar a Categoria, a Subcategoria selecionada é resetada.

### Categoria IMPOSTOS removida
Removido o mapeamento `'IMPOSTOS': 'IMPOSTOS'` de `switch-categoria.js`. A categoria deixa de ser oferecida em qualquer classificação (não entra mais em `categoriasFixas`, nem nos selects de subcategoria/gestão). Dados históricos que já tenham `CATEGORIA = IMPOSTOS` **continuam sendo exibidos** (a leitura não altera o gravado) e caem no grupo **"Outros"** do novo gráfico do dashboard. As frases que listavam as categorias nos manuais HTML foram atualizadas.

### Reprocessamento de tags — bug corrigido + regra revista (o item manda)
**Antes:** `reprocessarTagsNosCustos` (e o salvar do item) **só aplicavam** tag; **nunca removiam**. Ao tirar a tag de um item, os custos ficavam com a tag antiga — foi o bug reportado.

**Agora (decisão alinhada com o gestor — "a tag é do item e o custo segue o item"):** o **item é a fonte da verdade** e o custo **sempre** espelha a tag do item, incluindo a **remoção**:
- **Salvar item** (`itens.criar`/`atualizar`): `aplicarTagAosCustosDoItem` sincroniza os custos daquele item para a tag atual — aplica quando há tag e **limpa** quando a tag foi removida. Retorna `tagRemovida` para a UI (mensagem "Tag removida de N custo(s)…" vs. "Tag X aplicada…").
- **"↻ Reprocessar tags (geral)"** (`reprocessarTagsNosCustos`): para cada custo cujo ITEM existe no cadastro, a tag alvo é a TAG do item (folha com tag) **ou vazia** (folha sem tag / item não-folha); custos que divergem são atualizados (aplicando **ou** limpando). Custos de itens **desconhecidos** (sem correspondência em ITENS) não são tocados. Retorna `custosAplicados`/`custosLimpos`.
- **Consequência (registrada de propósito):** tags gravadas **direto no custo** por *edição em massa*, quando o item **não tem tag própria**, são **limpas** no reprocesso global — comportamento desejado sob a nova regra. A edição em massa de Tag continua existindo como atalho, mas o item prevalece no reprocesso.

### Itens — filtro por Tag
A página **Itens** ganhou o filtro **Tag** (select), combinável com Nome/Categoria/Subcategoria; "Limpar filtros" também zera a tag.

### Responsividade — Full HD (1920×1080) com escala 125%
Em ~1536px de viewport a tela de Custos ficava espremida (muitos filtros). Novo breakpoint `@media (max-width: 1400px)`: a toolbar deixa de empurrar os campos para a direita (`.spacer` some) e distribui os filtros em grade uniforme (`flex: 1 1 160px`, `max-width: 220px`), com padding do `.main` levemente reduzido.

### Zoom embutido na ferramenta
Novo controle de **zoom** na sidebar (−/%/+, clique no % restaura 100%), aplicado via **CSS `zoom` no elemento raiz** (Chromium/Electron) e **persistido em `localStorage`** (`kampeki_zoom`, faixa 60–150%). Disponível em todas as telas; aplicado cedo no `main.jsx` (`aplicarZoomSalvo`) para não dar "flash" no login. Permite compensar a escala do sistema sem depender do zoom do SO.

### Dash Custos — gráfico "Composição por grupo" (abaixo do Comparativo mês a mês)
Novo card com **barras empilhadas por mês** em 3 grupos de gestão + **resumo lateral** (valor por grupo e **Total**):
- **CMV** = CMV
- **Despesas** = DESPESA ADMINISTRATIVA + DISTRIBUIÇÃO DE LUCRO
- **Folha** = FOLHA CANOAS + FOLHA POA + FOLHA TELE
- **Outros** (só aparece se houver valor fora dos 3 grupos, ex.: dados antigos de IMPOSTOS) — mantém o Total honesto.
- **Respeita o drill-down**: usa a mesma base `baseDrill` do comparativo (período + categoria + subcategoria); o **resumo lateral** respeita também o **mês selecionado** (como os KPIs). 100% frontend, sem mudança de backend.

### Changelog técnico — 06/07/2026 (por arquivo)

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/utils/switch-categoria.js` | Removido `'IMPOSTOS': 'IMPOSTOS'` do `categoriaMap`. |
| `src/services/itens.js` | `aplicarTagAosCustosDoItem` agora **sincroniza** (aplica **e limpa**) e retorna `{ atualizados, limpou }`; `criar`/`atualizar` propagam `tagRemovida`. `reprocessarTagsNosCustos` reescrito: item = fonte da verdade (aplica/limpa por item, ignora itens desconhecidos), retorna `custosAplicados`/`custosLimpos`. |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/pages/Custos.jsx` | Filtros Subcategoria (datalist, busca por trecho, restrita à categoria) e Tag (select); reset de subcategoria ao trocar categoria; nova coluna Subcategoria na tabela (colSpan 11→12). |
| `src/pages/Itens.jsx` | Filtro por Tag (`fTag`); mensagens de reprocessar/salvar diferenciam "tag aplicada" × "tag removida". |
| `src/pages/dash/DashCustos.jsx` | `GRUPOS`/`grupoDe`; memos `porGrupoMes` (empilhado por mês) e `resumoGrupos` (respeita `selMes`); novo card "Composição por grupo" com barras empilhadas + resumo lateral. |
| `src/components/ZoomControl.jsx` | **Novo** — controle de zoom (CSS `zoom` no root, persistido em `localStorage`); exporta `aplicarZoomSalvo`. |
| `src/components/Layout.jsx` | Renderiza `<ZoomControl />` na sidebar (acima de "Sair"). |
| `src/main.jsx` | Chama `aplicarZoomSalvo()` antes de renderizar. |
| `src/styles.css` | Estilos `.grupo-*` (composição por grupo), `.zoom-*` (controle de zoom) e breakpoint `@media (max-width:1400px)` para a toolbar de filtros em Full HD @125%. |
| `desktop/package.json` | `version` 1.0.1 → **1.1.0**. |
| `Guia_Interativo_*.html`, `Manual_do_Usuario_*.html` | Frase das categorias sem IMPOSTOS. |

### Validação
- Backend: `node --check` OK (`switch-categoria.js`, `itens.js`, `custos.js`).
- Frontend: `vite build` OK (1255 módulos; único aviso é o de tamanho de chunk, pré-existente).
- **Não** foi feita execução com escrita contra a planilha real nesta sessão (evitar tocar dados de produção). **Pendente de teste manual**, com atenção especial:
  - **Reprocessar tags** agora **remove** tag de custos quando o item não tem tag — validar num item de teste antes de rodar o "geral" na base real (pode limpar tags aplicadas por edição em massa de itens sem tag própria).
  - Conferir escrita: tirar a tag de um item de folha → salvar → os custos daquele item devem ficar sem tag na planilha; e o inverso (aplicar) deve gravar a tag.
  - Ver o novo gráfico e o resumo batendo com os KPIs sob drill-down/mês.

### Pendências em aberto
- Gerar o instalador **1.1.0** (`npm run dist` em `desktop/`) e validar no PC do cliente (login + `v1.1.0` no rodapé) — herda a pendência da v1.0.1.
- Migração de dados históricos de `IMPOSTOS` (se o gestor quiser reclassificá-los) — hoje aparecem em "Outros".

### Refinamentos do Dash Custos (mesma sessão, após feedback)
Ajustes no card "Composição por grupo" e no "Comparativo mês a mês":
- **"Outros" transparente:** o resumo lateral agora **lista as categorias** que compõem o "Outros" ("Inclui: …"), para o gestor validar na tela. "Outros" = custos **sem categoria** (itens **"a classificar"**, categoria em branco) + categorias fora dos 3 grupos (ex.: `IMPOSTOS` histórico). Confirmado: **não** é um item específico, é a soma do não-classificado/fora-dos-grupos.
- **Composição por grupo segue o mês:** ao filtrar um mês no Comparativo (`selMes`), o gráfico de grupo **recorta naquele mês** (mostra só a barra do mês) além do drill de categoria/subcategoria — base única `baseGrupo` (= `baseDrill` + mês). O resumo lateral usa a mesma base.
- **Clique no mês em qualquer ponto da coluna:** o "Comparativo mês a mês" passou a usar o `onClick` do `BarChart` (`activePayload`), então clicar em **qualquer ponto da coluna do mês** seleciona/filtra — não precisa acertar a barra (resolvia o aperto em meses com pouco valor). Removido o `onClick` da `<Bar>` para não disparar o toggle duas vezes.
- Arquivos: `src/pages/dash/DashCustos.jsx` (memos `baseGrupo`/`porGrupoMes`/`resumoGrupos`/`outrosCategorias`; `BarChart onClick`), `src/styles.css` (`.grupo-resumo-nota`). `vite build` OK.

### Composição por grupo — drill-down por mês + PDF adaptável (2ª rodada de feedback)

Segunda leva de ajustes no Dash Custos, pedida logo em seguida:

1. **Gráfico "Composição por grupo" com drill-down igual ao Comparativo mês a mês:** revertido o recorte para um único mês; o gráfico volta a mostrar **todos os meses** do período (empilhado por grupo), com o mês selecionado **destacado** (demais esmaecidos via `fillOpacity` por `<Cell>`) e **clicável em qualquer ponto da coluna** (`BarChart onClick` → `toggleMes`) — filtra todo o dashboard. Passou a haver duas bases: `porGrupoMes` (gráfico, todos os meses, de `baseDrill`) e `baseGrupo`/`resumoGrupos` (resumo lateral, recorte de mês ativo). `temOutrosChart` (qualquer mês) controla a série "Outros" no gráfico; `temOutros` (recorte) controla a linha no resumo.

2. **PDF ganhou a seção "Composição por grupo":** nova `barrasGrupo(doc, …)` em `exportPdf.js` — barras horizontais com **ordem e cores fixas** por grupo (CMV coral, Despesas teal, Folha oliva, Outros areia), valor + % e **linha de Total**. `exportarRelatorioCustos` recebe `porGrupo` e desenha a seção logo após "Custos por mês".

3. **PDF adaptável ao filtro/drill (regra confirmada):** ao exportar, o PDF reflete **exatamente o recorte ativo**; sem filtro, sai o dashboard inteiro como na tela. Implementado em `DashCustos.exportarPdf()`:
   - **Mês selecionado** → `porMes`/composição saem só daquele mês (`porMesExport = porMes.filter(key === selMes)`);
   - **Categoria drillada** → "Custos por categoria" sai só dela (`porCategoriaExport = porCategoria.filter(key === selCategoria)`);
   - `porGrupo` vem de `resumoGrupos` (já respeita mês + drill); subcategoria/itens/KPIs já vinham de `baseCat`/`filtrado` (drillados). O rótulo "Filtros:" no cabeçalho do PDF já lista Mês/Categoria/Subcategoria ativos.

- Arquivos: `src/pages/dash/DashCustos.jsx` (`porGrupoMes` all-months + `Cell` opacity + `BarChart onClick`; `exportarPdf` adaptável + `porGrupo`), `src/utils/exportPdf.js` (`barrasGrupo` + `porGrupo` em `exportarRelatorioCustos`). `vite build` OK.

---

## Registro da conversa — sessão 06/07/2026 (v1.1.0)

> A pedido do gestor, o log da sessão que originou a v1.1.0, para não se perder o raciocínio e as decisões.

**1. Pedido inicial (8 frentes para viabilizar a v1.1.0):**
1. Custos: coluna de subcategoria + poder pesquisar por ela;
2. Custos: poder pesquisar por tag;
3. Remover a categoria "Imposto" do código-fonte;
4. Corrigir tela de lançamento de custo espremida em monitor Full HD (1920×1080) com escala 125%;
5. Zoom de aumento/diminuição da tela como padrão da ferramenta;
6. Pesquisar por tag dentro dos Itens;
7. Bug: ao reprocessar tags, itens dos quais a tag foi removida continuaram com a tag no custo — validar se a ferramenta funciona;
8. Dash Custos: abaixo do "Comparativo mês a mês", um gráfico com CMV (sozinho), Despesas (Adm + Distribuição de Lucro) e Folha (POA + Canoas + Tele), funcionando com drill-down e com um resumo no canto (CMV/Despesas/Folha + Total).
   - Ênfase: "Faça tudo com bastante cuidado e cuide sempre a performance e a garantia que o dado está sendo escrito na planilha."

**2. Pergunta de esclarecimento (risco de perda de dado) e resposta:** sobre o item 7, como existe o fluxo de "editar em massa → tag" que grava a tag direto no custo (item pode ficar sem tag), perguntei o que os custos devem fazer quando um item de folha fica sem tag. **Resposta do gestor: Opção 1 — "o item manda em tudo"** ("a tag tem que ser aplicada sobre o item e o custo deve seguir como a tag está"). Ou seja, o custo **sempre** espelha a tag do item, inclusive limpando quando a tag é removida — aceitando que tags aplicadas por edição em massa a itens sem tag própria sejam limpas no reprocesso global.

**3. Entrega da 1ª leva:** implementados os 8 itens (detalhes na seção "Atualizações — 06/07/2026 — versão 1.1.0"). Reforço da política de dado: **não** foi feita escrita contra a planilha de produção; validação por `node --check` + `vite build` + revisão. Recomendado testar o "Reprocessar tags (geral)" num item de teste antes de rodar na base real (agora ele remove tags).

**4. Dúvidas do gestor sobre o Dash (e respostas):**
- *O que é "Outros" e qual item é?* → Não é um item específico: é a soma do que não é CMV/Despesas/Folha — principalmente **custos sem categoria (itens "a classificar")** e categorias antigas (ex.: IMPOSTOS). Para validar, o resumo passou a **listar** as categorias que compõem o "Outros" ("Inclui: …").
- *Os "Outros" são itens não categorizados?* → Sim, majoritariamente (categoria/subcategoria em branco).
- *Quando eu clicar no drill-down do "Comparativo mês a mês", quero que o "Composição por grupo" também filtre.* → Feito (o gráfico de grupo passou a seguir o mês/drill).
- *No "Comparativo mês a mês", ter que clicar exatamente no pilar é ruim em meses com pouco dado; o clique deveria ser no espaço do mês.* → Feito: clique em qualquer ponto da coluna do mês (via `BarChart onClick`).

**5. Ajustes finais pedidos (2ª leva):**
1. "Composição por grupo" com drill-down igual ao "Comparativo mês a mês" (sempre com o mês para filtrar);
2. Corrigir o relatório exportado para ter a visão de "Composição por grupo";
3. **PDF adaptável:** com filtro/drill aplicado, gráficos e listas do PDF saem só como filtrado; sem filtro, saem como estão na tela;
4. Registrar toda a conversa neste `KAMPEKI_APP_BRIEF.md` (esta seção).
   - Tudo implementado (ver "Composição por grupo — drill-down por mês + PDF adaptável"). `vite build` OK.

**Estado ao fim da sessão:** v1.1.0 no `desktop/package.json`; frontend compila; backend `node --check` OK. Pendente de teste manual no app real (com atenção ao reprocessamento de tags que agora remove) e geração/validação do instalador 1.1.0.

### Correção — sidebar sumindo + rolagem horizontal no app empacotado (escala 125%)

**Sintoma (relatado após a v1.1.0, no app do build):** ao usar o monitor a **125%**, a **sidebar sumia** e a tela ficava **só com barras de rolagem**.

**Causa:** overflow horizontal da página. A área principal (`.main`, um flex item) estava **sem `min-width: 0`**, então um filho largo — a tabela de Custos, que passou a ter mais colunas (Subcategoria) — impedia o flex de encolher e **estourava a largura da janela**. Como a **sidebar é `position: sticky`**, ao rolar horizontalmente ela **escorregava para fora** da tela. A 125% a janela tem menos largura em CSS px (1920/1.25 = 1536, ou menos se não maximizada), então o estouro passou a acontecer com facilidade.

**Correção:**
- **`.main { min-width: 0 }`** (CSS) — o flex volta a respeitar a largura da janela; a tabela larga rola **dentro do próprio `.table-wrap`** (que já tem `overflow-x: auto`) em vez de estourar a página. A sidebar fica fixa. Vale para dev e build. (Descartada uma trava `overflow-x: hidden` no `.app-shell` porque forçaria `overflow-y: auto` e poderia quebrar o `position: sticky` da sidebar.)
- **`desktop/main.js`** — a janela abre **maximizada** (`show:false` → `maximize()` → `show()`), dando a largura máxima útil sob a escala 125% (sidebar visível, menos aperto). `opts.width/height` seguem valendo ao restaurar a janela.

Validação: `vite build` OK; `node --check desktop/main.js` OK. **Precisa gerar o instalador novo** (`npm run dist` em `desktop/`) para a correção chegar no app do cliente.

---

## Atualizações — 07/07/2026 — combobox de busca (`SearchableSelect`) nos filtros/campos de Custos

> Sessão focada em **usabilidade de busca**: substituir os `<select>`/`<datalist>` nativos por um combobox de busca próprio, consistente visualmente com a marca e que filtra bem mesmo com listas grandes. Sem mudança de backend. Versão do `desktop/package.json` **não** foi alterada (segue **1.1.1**).

### Contexto / problema
No formulário e nos filtros de Custos, os campos usavam duas coisas: `<select>` nativo (não dá pra digitar/filtrar) e `<input list>` + `<datalist>` nativo (dá pra digitar, mas com **duas limitações**): (1) com **listas grandes** — o caso de **Fornecedor** (centenas/milhares) — o `<datalist>` do Chromium **trunca e para de filtrar de forma útil**; e (2) o **popup do datalist é renderizado pelo SO/Chromium** (fundo azulado, setinha ▼), **ignorando o CSS do projeto** — destoava do tema verde. A Subcategoria "parecia" funcionar só porque tem poucas dezenas de opções.

### Solução — componente `SearchableSelect`
Novo `frontend/src/components/SearchableSelect.jsx`: um combobox que **renderiza a própria lista filtrada** (não depende do `<datalist>`), então filtra igual com qualquer tamanho de lista e segue o CSS do app.

- **Filtra ao digitar**, ignorando **acento e maiúscula/minúscula** (`normalize('NFD')` + strip de diacríticos).
- **Abre com a lista inteira** (flag `touched`): enquanto o usuário não digita, mostra todas as opções mantendo o valor atual visível no campo — a abertura fica **igual** esteja o campo vazio (Fornecedor) ou já preenchido (Subcategoria). Antes, campos com valor pré-filtravam a lista pelo próprio valor e abriam mostrando **só o item selecionado** (em coral), o que dava a impressão de "cores/comportamento diferentes".
- **Mostra todas as opções** que casam com a busca (a lista rola dentro do dropdown — `max-height: 260px` + `overflow-y: auto`). *(Nasceu com cap de 50 itens + aviso "+N resultado(s) — refine a busca"; o cap foi removido a pedido do gestor — ver nota abaixo.)*
- **Navegação por teclado** (↑ ↓ Enter Esc), clique para selecionar, fecha ao clicar fora. **Aceita texto livre** (o `onChange` devolve o que foi digitado/selecionado — fornecedor novo continua podendo ser criado no backend).
- Estilo `.ss-*` no `styles.css` usando as variáveis da marca (`--surface`, `--surface-2`, `--border`, `--primary`); o item que corresponde ao valor atual fica em coral (`.ss-opt-sel`), o item sob o cursor em `--surface-2` (`.ss-opt-hl`).

### Onde foi aplicado
**Toolbar de filtros de Custos (todos uniformes agora):** Mês/Ano, Categoria, Subcategoria, Fornecedor e Tag viraram `SearchableSelect`. **Nº Nota** e **Item** seguem como `<input>` de texto livre (já eram busca por digitação, sem lista de opções). Os **predicados de filtro** desses campos passaram a casar **por trecho** (`includes`, case-insensitive) em vez de igualdade exata — digitar parcial já filtra a listagem sem precisar selecionar o valor exato. A lista de opções de **Subcategoria** acompanha a **Categoria** digitada (também por `includes`).

**Formulário de lançamento de Custo:** **Fornecedor** e **Subcategoria** viraram `SearchableSelect` (a Subcategoria mantém a cascata — reusa a função `setSubcategoria`, que resolve a subcategoria, preenche a categoria e zera o item). O campo **Tag** (que só aparece para categorias de folha) foi de `<select>` para `<input>` + `<datalist>` com **resolução case-insensitive** (`tagResolvida`): a validação bloqueia salvar tag inexistente e grava a tag na **grafia canônica** cadastrada.

### Estado atual dos campos (para referência)
| Local | Campo | Componente |
|---|---|---|
| Toolbar (filtro) | Mês/Ano, Categoria, Subcategoria, Fornecedor, Tag | `SearchableSelect` |
| Toolbar (filtro) | Nº Nota, Item | `<input>` texto livre |
| Formulário | Fornecedor, Subcategoria | `SearchableSelect` |
| Formulário | Categoria, Item | `<input list>` + `<datalist>` nativo (ainda **não** migrados) |
| Formulário | Tag (folha) | `<input list>` + `<datalist>` + `tagResolvida` |

> Pendência (opcional, alinhar com o gestor): migrar **Categoria** e **Item** do formulário para o `SearchableSelect` também, deixando 100% uniforme. O Item tem ~2.700 opções e hoje depende do `<datalist>` nativo (mesma limitação de lista grande do Fornecedor), então é o principal candidato.

### Changelog técnico — 07/07/2026 (por arquivo, tudo frontend)
| Arquivo | O que mudou |
|---|---|
| `src/components/SearchableSelect.jsx` | **Novo** — combobox de busca (input + lista filtrada própria); busca sem acento/caixa; abre com lista cheia (flag `touched`); cap de 50 + "+N"; teclado; texto livre. |
| `src/pages/Custos.jsx` | Toolbar: Mês/Ano, Categoria, Subcategoria, Fornecedor e Tag → `SearchableSelect`; predicados desses filtros por `includes` (case-insensitive); memo `subcategorias` segue a categoria por `includes`; novos memos `fornecedorNomes`/`subcatNomes`. Formulário: Fornecedor e Subcategoria → `SearchableSelect`; Tag → `<datalist>` + `tagResolvida` (validação + grafia canônica). |
| `src/styles.css` | Novas classes `.ss-wrap`/`.ss-list`/`.ss-opt`/`.ss-opt-hl`/`.ss-opt-sel`/`.ss-empty`/`.ss-more` (dropdown no tema da marca). |

### Validação
- Frontend: `vite build` OK a cada etapa (última: ~10–16s; único aviso é o de tamanho de chunk, pré-existente).
- Lógica de filtragem do `SearchableSelect` testada em Node com lista de 2.003 opções: busca por trecho sem acento/caixa correta (`peix`→Peixaria, `acou`→Açougue, `pao`→PÃO) e cap de 50 com contador de excedentes.
- Backend inalterado. **Pendente de teste manual no navegador** (`npm run dev` em `frontend/`) e de gerar o build/instalador para chegar ao app do cliente.

### Ajuste (mesma sessão) — remover o limite de 50 itens da lista
Feedback do gestor: em listas grandes (Fornecedor, Subcategoria) aparecia "+11 resultado(s) — refine a busca" e ele queria **ver todos os itens** de uma vez. Ajuste: o `maxVisible` do `SearchableSelect` passou de **50** para **`Infinity`** (valor padrão) — a lista agora mostra **todas** as opções que casam com a busca e **rola** dentro do dropdown; o aviso "+N resultado(s)" deixou de aparecer (não há mais corte). Vale para todos os campos que usam o combo. `vite build` OK.

> Nota de performance: para uma lista muito grande (ex.: se o **Item**, ~2.700 opções, for migrado para o combo no futuro), renderizar tudo ao abrir pode gerar leve lentidão — candidato a virar lista **virtualizada** sem mudar a aparência. Fornecedor/Subcategoria/Categoria/Tag são tranquilos.

---

## Atualizações — 09/07/2026 — Importação de NFS-e (PDF) em lote (vários PDFs)

> A pedido da cliente/gestor, o import de **NFS-e (PDF)** deixou de ser "um PDF por vez" e passou a aceitar **vários PDFs de uma vez**, com tela de conferência em lista (aceitar todas de uma vez **ou** ajustar item a item), link para abrir cada PDF em outra aba e a tabela compactada para caber sem rolagem horizontal. Sem alteração de versão do `desktop/package.json`.

### Seleção múltipla + tela de conferência em lista
O modal **"Importar NFS-e (PDF)"** (`ImportNfsePdfModal.jsx`, reescrito) agora:
- Aceita **`multiple`** no seletor de arquivo; lê os PDFs **um a um** no navegador (mesmo `parseNfsePdf`, pdfjs-dist) com **indicador de progresso** ("Lendo PDF 3 de 10…"). Arquivos que falham na leitura são reportados sem derrubar o lote.
- A conferência virou uma **lista compacta** (uma linha por PDF): Data · Nº · Fornecedor · Item · Valor · **Situação** · **Arquivo** · remover (✕).
  - **Clicar na linha expande** um formulário editável daquela nota (mesmos campos de antes: Data/competência, Nº, Fornecedor, Item, Valor com Qtd=1) — permite **ajustar item a item**.
  - **Situação** por linha via badges: `✓ pronta`, `⚠ Data/Valor inválido`, `⛔ já importada` (chave já em CUSTOS) ou `⛔ repetida no lote` (mesma chave em dois PDFs do próprio lote); indicadores `➕ novo` de fornecedor/item e `a classificar`.
  - Rodapé com contador **"X de Y válida(s)"** + botão **"Importar todas (N)"** — a cliente pode **aceitar todos os prévios sem ajustar** ou revisar antes.
- Tela final reaproveita o **`ImportResult`** (importadas, puladas, fornecedores/itens criados, a classificar, erros).

### Backend em lote (uma passada só)
- **`src/services/custos.js`** → novo **`importarNfseLote(notas)`**: mesma regra de negócio do unitário (`importarNfse` — QTD=1, `VALOR_UNIT=VALOR_TOTAL`, dedup por `CHAVE_NFE`, herda TAG do item, 2 casas), porém processando o lote **numa passada**: lê FORNECEDOR/ITENS/CUSTOS **uma vez** e faz **um append por aba** (padrão do `importarLoteXml`, bom p/ performance e orçamento de células). **Diferença vs. unitário:** nota com chave já existente — ou **repetida no próprio lote** — é **pulada e reportada** (`notasPuladasLista`), **não** bloqueia o restante (o 409 do unitário não se aplica ao lote). Linhas inválidas (sem item, valor/data inválidos) vão para `errosLista`.
- **`src/routes/custos.js`** → nova rota **`POST /custos/import-nfse-lote`** `{ notas: [...] }`.
- O envio unitário (`importarNfse` / `POST /custos/import-nfse`) **continua existindo** intacto.

### "Abrir o PDF em outra aba" (conferência/validação)
- Cada nota guarda o PDF original como **`blob:` URL** (`URL.createObjectURL`, revogada ao fechar o modal). A coluna **"📄 Arquivo"** (e um link na área expandida) **abre o PDF em outra aba** para conferir a origem em caso de erro/dúvida.
- **`desktop/main.js` (Electron):** o `setWindowOpenHandler` mandava **todo** `target="_blank"` para o navegador externo (`shell.openExternal`) — e um `blob:` **não existe fora do renderer**, então o link quebraria no app empacotado. Agora URLs **`blob:`/`data:`** abrem numa **janela interna** do app com o **visualizador de PDF do Chromium ligado** (`webPreferences.plugins: true`); http(s) segue indo para o navegador externo como antes. Funciona tanto no dev (navegador) quanto no `.exe`.

### Tabela de conferência compacta (sem rolagem horizontal)
- Nova classe **`.nfse-conf`** em `styles.css` (aplicada ao `.table-wrap`): fonte 13→**12px**, cabeçalho 12→**11px**, padding das células 9×12→**4×6px**, inputs/labels/`kpi-value` da linha expandida menores.
- Larguras de coluna apertadas no JSX (Fornecedor 180→130, Item 220→160, Arquivo 160→110, com reticências) para caber nos ~900px úteis do `modal-lg` sem barra horizontal. A **rolagem vertical** com muitos PDFs segue proposital (`.modal` tem `max-height: 90vh; overflow-y: auto`).

### Changelog técnico — 09/07/2026 (por arquivo)

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/services/custos.js` | Novo `importarNfseLote(notas)` — import de vários PDFs numa passada (dedup por chave inclusive dentro do lote, cria fornecedor/item, item novo "a classificar", QTD=1, herda TAG, 2 casas; retorna `importados`/`notasPuladas`/`aClassificar`/`errosLista`). |
| `src/routes/custos.js` | Nova rota `POST /custos/import-nfse-lote`. |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/components/ImportNfsePdfModal.jsx` | Reescrito: `multiple` + leitura em loop com progresso; conferência em **lista compacta** com expandir/editar por nota, badges de situação, coluna **Arquivo** (abre PDF em outra aba via `blob:` URL revogada no unmount), remover linha, "Importar todas (N)"; resultado via `ImportResult`. |
| `src/api/resources.js` | Novo `custosApi.importarNfseLote(notas)` (`POST /custos/import-nfse-lote`). |
| `src/styles.css` | Nova classe `.nfse-conf` (tabela de conferência compacta). |

**Desktop**
| Arquivo | O que mudou |
|---|---|
| `desktop/main.js` | `setWindowOpenHandler`: URLs `blob:`/`data:` abrem em janela interna (PDF viewer do Chromium, `plugins: true`); http(s) segue para o navegador externo. |

### Validação
- Backend: `node --check` OK (`custos.js`, `routes/custos.js`); `node --check desktop/main.js` OK.
- Frontend: `vite build` OK (1256 módulos; único aviso é o de tamanho de chunk, pré-existente).
- **Pendente de teste manual** (não rodado por falta do `.env` com credenciais da Service Account, como nas sessões anteriores):
  - No **navegador** (`npm run dev`): selecionar vários PDFs, conferir a lista/edição, abrir um PDF em outra aba, "Importar todas" e ver o resumo (importadas/puladas/erros).
  - No **app empacotado** (`npm run dist` → instalar): confirmar que o link do PDF abre na **janela interna** do Electron (não é jogado para o navegador externo).

---

## Atualizações — 10/07/2026 — versão 1.3.1

> Sessão de melhorias pedidas pelo gestor para a **v1.3.1** (build anterior entregue foi a 1.2.1): filtros mais ricos no lançamento de Custos e de Itens, tag de folha deixando de ser obrigatória, e edição em massa na página Itens. Versão do `desktop/package.json` subida para **1.3.1**.

### Custos — filtro por Dia (aparece ao escolher Mês/Ano)
Ao aplicar o filtro **Mês/Ano** na listagem de Custos, surge ao lado um filtro **Dia** (`SearchableSelect`) populado **apenas com os dias (DD) que têm custo lançado** naquele mês/ano. Trocar ou limpar o Mês/Ano reseta o dia automaticamente. Implementação 100% frontend (estado `fDia`, memo `diasDisponiveis`, predicado por `DATA_NOTA.split('/')[0]`).

### Custos — opção "(sem tag)" no filtro de Tag
O filtro de **Tag** ganhou a opção especial **"(sem tag)"** no topo (constante `SEM_TAG`), que filtra os custos **sem nenhuma tag** (`!c.TAG`). As demais opções continuam casando por trecho.

### Custos — filtro de Subcategoria multi-seleção (chips)
O filtro de **Subcategoria** passou de seleção única para **multi-seleção**: o `SearchableSelect` vira um "adicionador" (nova prop **`onPick`**, que dispara só na escolha — não a cada tecla) e as subcategorias escolhidas viram **chips removíveis**. O filtro passa a considerar **qualquer uma** das subcategorias marcadas (restritas à categoria escolhida). Estado `fSubcategoria` (string) → `fSubcats` (array); trocar a categoria zera a seleção.

### Custos — Tag deixou de ser obrigatória na folha (frontend + backend)
A tag na folha passou a ser **opcional** (antes era obrigatória e travava o salvamento). A tag continua disponível no formulário (e herda a do item), mas pode ficar em branco; só bloqueia se o usuário **digitar uma tag inexistente**.
- **Backend (`custos.js` `montarLinha`):** removido o `throw 'TAG é obrigatória para categorias de folha'`; mantida a validação de que, **se informada**, a tag precisa existir na aba TAG.
- **Frontend (`Custos.jsx`):** `validarLocal` só bloqueia tag digitada e não-resolvida; label "Tag (obrigatória para folha)" → **"Tag (opcional — folha)"**; payload envia a grafia canônica quando resolve, senão vazio.

### Itens — edição em massa (igual à de Custos)
A página **Itens** ganhou seleção por linha + "selecionar todos os filtrados" + barra **"Editar em massa"**, espelhando a de Custos. Campos editáveis em massa: **Subcategoria** e **Tag (folha)**.
- **Backend:** novo **`itens.atualizarEmMassa({ ITEM_UUIDS, campo, valor })`** (lista branca `CAMPOS_MASSA = { SUB_CATEGORIA, TAG }`). Como **o item é a fonte da verdade**, a mudança **re-sincroniza os custos** dos itens afetados numa passada (lê ITENS/CUSTOS uma vez, `updateColumnForUuids` por coluna):
  - `SUB_CATEGORIA`: valida a subcategoria (deriva a categoria), grava sub/cat nos itens **e em todos os custos** desses itens; se a nova categoria **não for de folha**, limpa a TAG (itens + custos).
  - `TAG`: só vale para itens de **folha** (os não-folha são ignorados e reportados em `itensIgnorados`); grava a tag (ou vazio p/ limpar) nos itens de folha e sincroniza os custos.
  - Rota `POST /itens/bulk`.
- **Frontend (`Itens.jsx`):** checkbox por linha, barra de ações, modal de edição em massa (campo + valor), com mensagem de resultado (itens/custos sincronizados).

### Itens — filtros de Subcategoria (multi) e "(sem tag)" — ajuste seguinte
Logo em seguida, os mesmos dois filtros do Custos foram replicados na página **Itens**:
- **Subcategoria multi-seleção** com chips (reusa `SearchableSelect` + `onPick`; estado `fSub` string → `fSubs` array; restrita à categoria; "Limpar filtros" e troca de categoria zeram).
- Opção **"(sem tag)"** no filtro de Tag (mostra itens com `TAG` vazia — combinável com categoria/subcategoria para achar itens de folha a tagear).

### Changelog técnico — 10/07/2026 (por arquivo)

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/services/custos.js` | `montarLinha`: tag de folha **opcional** (removido o throw de obrigatoriedade; mantida a checagem de tag existente quando informada). |
| `src/services/itens.js` | Novo `atualizarEmMassa({ ITEM_UUIDS, campo, valor })` (SUB_CATEGORIA/TAG; re-sincroniza os custos dos itens; limpa tag ao virar não-folha) + `CAMPOS_MASSA`. |
| `src/routes/itens.js` | Nova rota `POST /itens/bulk`. |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/components/SearchableSelect.jsx` | Nova prop `onPick(opt)` — dispara só na escolha (clique/Enter), permitindo usar o combo como "adicionador" de multi-seleção. |
| `src/pages/Custos.jsx` | Filtro **Dia** (aparece com Mês/Ano; `diasDisponiveis`); Tag com opção **"(sem tag)"** (`SEM_TAG`/`tagOptions`); **Subcategoria multi** (`fSubcats` + chips, `addSubFiltro`/`removeSubFiltro`); tag de folha **opcional** (validação/label/payload). |
| `src/pages/Itens.jsx` | **Edição em massa** (seleção, barra, modal, `atualizarEmMassa`); filtro **Subcategoria multi** (`fSubs` + chips) e opção **"(sem tag)"** na Tag. |
| `src/api/resources.js` | Novo `itensApi.atualizarEmMassa(body)` (`POST /itens/bulk`). |
| `src/styles.css` | Novas classes `.filtro-chips` / `.filtro-chip` (chips dos filtros multi-seleção). |
| `desktop/package.json` | `version` 1.2.1 → **1.3.1**. |

### Validação
- Backend: `node --check` OK (`custos.js`, `itens.js`, `routes/itens.js`).
- Frontend: `vite build` OK (1256 módulos; único aviso é o de tamanho de chunk, pré-existente).
- **Não** houve escrita contra a planilha real (sem `.env`). **Pendente de teste manual**, com atenção especial à **edição em massa de Itens** (re-sincroniza custos) — testar num item de teste antes de aplicar em massa na base real.

### Pendências em aberto
- Gerar o instalador **1.3.1** (`npm run dist` em `desktop/`, roda `check-env` antes) e validar no PC do cliente (login + `v1.3.1` no rodapé). Herda o fix pendente da sidebar/rolagem @125% e o import de NFS-e em lote, ainda não empacotados num build entregue.

---

## Atualizações — 13/07/2026 — versão 1.3.3

> Sessão de melhorias no fluxo de **classificação de itens** (itens importados sem categoria/subcategoria), pedidas pelo cliente: (1) poder classificar vários itens com subcategorias **diferentes** e confirmar tudo de uma vez, e (2) padronizar o **visual** do campo de subcategoria com o da tela de Custos. Versão do `desktop/package.json` subida para **1.3.3** (build anterior era 1.3.1).

### Classificar itens — "Classificar tudo" (subcategorias variadas por item)

**Antes:** o modal "Classificar itens" tinha dois caminhos — **individual** (botão "Classificar" por linha) e **em massa com a MESMA subcategoria** (marca vários itens e aplica uma subcategoria a todos). Faltava o caso do cliente: ir preenchendo item a item com subcategorias **diferentes** e confirmar tudo no fim — ele era obrigado a clicar "Classificar" linha a linha, o que atrasava o cadastro em massa.

**Agora** (mantendo os dois caminhos anteriores intactos): o cliente preenche o campo de subcategoria de várias linhas — **cada uma podendo ser diferente** — e um botão novo no rodapé **"Classificar tudo (N)"** comita todas de uma vez. O estado por linha (`sel`, ITEM_UUID → subcategoria) **persiste por UUID** enquanto ele busca/filtra, então dá para acumular ao longo de várias buscas. Cada linha com subcategoria válida ganha um indicador **✓ + categoria derivada** (verde) e entra na contagem `N` do botão.

**Backend — performance (foco reforçado pelo gestor):** a classificação variada inteira roda em **2 leituras + 2 escritas**, independente de quantas subcategorias distintas — nada de uma chamada por item. Para isso, nova primitiva genérica `sheets.updateCellsByUuid(tab, updates)` grava várias células (campo/valor por UUID, variando por registro) num **único** `values.batchUpdate`. O serviço `custos.classificarItensLoteVariado({ classificacoes })` valida cada entrada (deriva a categoria da subcategoria pelo mapa fixo + dinâmico), grava os itens e faz o **back-fill** nos custos ainda sem classificação de cada item, com a sub/cat própria daquele item.

### Classificar itens — visual do campo de subcategoria padronizado

**Antes:** os campos de subcategoria do modal usavam `<input list>` + `<datalist>` **nativo** (popup renderizado pelo SO/Chromium — fundo azulado, destoando do tema verde da marca), diferente do filtro de subcategoria da tela de **Lançamento de Custo**, que usa o componente próprio `SearchableSelect`.

**Agora:** os **dois** campos de subcategoria do modal (o de cada **linha** e o da **barra de massa**) usam o mesmo `SearchableSelect` — dropdown no tema da marca, busca sem acento/caixa, idêntico ao de Custos.

**Detalhe técnico (evita corte do dropdown):** o `SearchableSelect` posiciona a lista de forma `absolute`, e dentro da **tabela rolável** do modal (`.table-wrap`/`.modal` com `overflow`) ela seria **cortada**. Foi adicionado um prop **opt-in `fixedMenu`** ao componente: quando ligado, a lista abre com `position: fixed` ancorada ao input (recalculando ao rolar/redimensionar, inclusive rolagem de contêineres internos via listener em modo *capture*), escapando do overflow sem cortar. Como é opt-in, os usos existentes na tela de Custos ficam **inalterados**.

### Changelog técnico — 13/07/2026 (por arquivo)

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | Nova primitiva `updateCellsByUuid(tab, updates)` — grava várias células (campo/valor por UUID, variando por registro) numa única chamada `values.batchUpdate` (1 leitura p/ mapear UUID→linha + 1 escrita). |
| `src/services/custos.js` | Novo `classificarItensLoteVariado({ classificacoes })` — classifica vários itens com subcategorias diferentes numa passada (valida/deriva categoria, grava itens e back-fill nos custos, tudo em 2 leituras + 2 escritas via `updateCellsByUuid`). Importa a nova primitiva. |
| `src/routes/custos.js` | Nova rota `POST /custos/classificar-lote-variado` `{ classificacoes: [{ ITEM_UUID, SUB_CATEGORIA }] }`. |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/api/resources.js` | Novo `custosApi.classificarLoteVariado(body)` (`POST /custos/classificar-lote-variado`). |
| `src/components/SearchableSelect.jsx` | Novo prop opt-in `fixedMenu` — lista ancorada ao input via `position: fixed`, reposicionando no scroll (capture) e resize; escapa de contêineres com overflow (tabela dentro de modal). Usos existentes inalterados. |
| `src/components/ClassificarItensModal.jsx` | Botão de rodapé **"Classificar tudo (N)"** (memo `preenchidos` + handler `classificarTudo`); indicador ✓/categoria por linha; texto de ajuda com os 3 fluxos. Os dois campos de subcategoria (linha e massa) trocaram `<input list>`+`<datalist>` por `SearchableSelect` com `fixedMenu`; `datalist` antigo removido. |
| `desktop/package.json` | `version` 1.3.1 → **1.3.3**. |

### Validação
- Backend: `node --check` OK (`sheets.js`, `custos.js`, `routes/custos.js`).
- Frontend: `vite build` OK (único aviso é o de tamanho de chunk, pré-existente).
- **Não** houve escrita contra a planilha real (sem `.env`, como nas sessões anteriores). **Pendente de teste manual** no navegador (`npm run dev` em `frontend/`):
  - Preencher subcategorias **diferentes** em 2–3 itens → "Classificar tudo" → conferir a escrita na planilha (itens + back-fill nos custos).
  - Abrir o dropdown de subcategoria numa linha do **meio/fim** da lista e confirmar que aparece por cima da tabela **sem cortar**.

### Pendências em aberto
- Gerar o instalador **1.3.3** (`npm run dist` em `desktop/`, roda `check-env` antes) e validar no PC do cliente (login + `v1.3.3` no rodapé). Continua herdando o fix da sidebar/rolagem @125% e o import de NFS-e em lote, ainda não empacotados num build entregue ao cliente.

---

## Atualizações — 13/07/2026 — versão 1.4.1

> Cinco frentes pedidas pelo cliente, com destaque para a subcategoria virar **editável/excluível de verdade** (a aba `SUBCATEGORIA` passou a ser a fonte da verdade). Versão do `desktop/package.json` subida para **1.4.1**.

### 1 + 2 — Propagação da classificação / criação de subcategoria (refresh)
Diagnóstico confirmado com o gestor: o item importado sem classe **já é** uma linha em `ITENS` (criado vazio na importação) e a fila "a classificar" é derivada de `ITENS`; classificar apenas **atualiza** essa linha. Então "entrar na tabela de item" já ocorre — faltava a **tela refletir**.
- **Item classificado**: as telas Custos/Itens já recarregam ao **fechar** o modal (aparece na listagem com a classificação).
- **Subcategoria criada dentro do "corrigir item"**: era o gap real — o `ClassificarItensModal` gravava no backend mas **não avisava a página-pai**. Novo callback **`onSubcategoriasChanged`** (disparado ao criar subcategoria no modal) faz Custos e Itens recarregarem na hora, então a subcategoria nova passa a aparecer imediatamente no **form de lançamento de item** e na tela **Subcategorias**.

### 3 — Gestão de subcategorias: editar (nome/categoria) + excluir com cascata (inclusive as fixas)
A aba **`SUBCATEGORIA` passou a ser a fonte da verdade** das subcategorias. No 1º boot após esta versão, uma **migração única** semeia na aba todas as subcategorias que antes viviam só no código (`categoriaMap`), controlada por um **marcador** em `SUBCATEGORIA!A2` (linha de notas) — assim a semeadura **não repete** em boots seguintes e **exclusões/renomeações persistem** (sem o marcador, uma fixa excluída ressuscitaria, pois ainda existe no código). `categoriaDe()`/`listarSubcategorias()` passaram a consultar o **dinâmico (aba) primeiro** e o código só como **fallback**.

Na tela **Subcategorias** (página Itens), agora é possível para **qualquer** subcategoria (fixa do sistema ou personalizada):
- **Editar** nome e/ou categoria (edição inline na linha). Ao salvar, o backend **reprocessa em cascata** todos os **itens** e **custos** daquela subcategoria para o novo nome/categoria; se a nova categoria não for de folha, **limpa a TAG** dos afetados. Colisão de nome é bloqueada.
- **Excluir** — em vez de travar quando em uso, **desclassifica**: os itens e custos daquela subcategoria voltam a ficar **sem sub/categoria** (e sem tag) → reaparecem em "a classificar". O `ConfirmDialog` mostra quantos itens/custos serão afetados.
- **Criar** — como antes (aponta para uma categoria fixa; categorias continuam **não** criáveis).

> Nota: a flag "Sistema/Personalizada" ficou apenas **informativa** (não bloqueia mais nada).

### 4 — Editar custo reclassifica o item inteiro (com aviso)
No form de **edição** de um custo, trocar a **categoria/subcategoria** deixou de "resetar o item": agora **mantém o item** e vira uma **reclassificação**. Um aviso aparece no form — *"⚠ Reclassificação: mudar para SUB (CAT) vai alterar o item X e todos os N lançamento(s) dele — não só este"*. Ao salvar, a mudança é aplicada ao **item e a todos os custos dele** (reaproveitando `itens.atualizarEmMassa`, que já sincroniza sub/cat e trata a tag), e só então o custo é gravado — coerente com "o item é a fonte da verdade".

### 5 — Filtro de Mês/Ano multi-seleção (chips)
O filtro **Mês/Ano** da listagem de Custos virou **multi-seleção com chips** (igual ao de Subcategoria): `SearchableSelect` como adicionador (`onPick`) + chips removíveis; o custo entra se o `MES_ANO` estiver **entre** os meses escolhidos — permite avaliar vários meses juntos. O filtro **Dia** só aparece quando há **exatamente 1** mês selecionado (dia entre meses diferentes seria ambíguo).

### 6 — Performance dos campos de busca (virtualização) — trava ao escolher o Item
**Sintoma reportado:** no app desktop, o lançamento manual de custo **travava bastante** ao chegar no campo **Item**.

**Causa:** o campo Item usava `<datalist>` **nativo** renderizando **todas** as opções (podem ser **10 mil+** itens) como `<option>` no DOM — o Chromium/Electron engasga ao montar/filtrar esse popup gigante. O `SearchableSelect` também renderizava **todas** as opções filtradas (sem virtualização) e, se o array de opções fosse recriado a cada tecla, **re-normalizava** dezenas de milhares de strings por keystroke.

**Correção:**
- **`SearchableSelect` virtualizado:** só as ~15–24 linhas visíveis (± overscan) vão ao DOM, com spacers no topo/base preservando a altura total (rolagem coerente) — mantém o "ver todos" que o gestor pediu, sem montar milhares de nós. As opções são **normalizadas uma única vez** (memo por identidade de `options`); filtrar reusa as strings normalizadas (busca por trecho, sem acento/caixa). Navegação por teclado com **scroll-into-view**. Validado em Node com **12k opções**: normalizar 21ms (uma vez), filtrar ~1,2ms/tecla, ~24 nós no DOM (0,2%).
- **Campo Item e Categoria do form** migrados do `<datalist>` nativo para o `SearchableSelect` (com `fixedMenu`, pois o form é um modal). O array de nomes de item (`itemNomes`) é **memoizado** para ter identidade estável entre teclas (senão a normalização de milhares refaria a cada dígito).

**Ajuste seguinte (feedback do cliente — a digitação ainda "engasgava" até achar o item):** a causa remanescente era que **cada tecla** disparava o `onChange` → o `onItemText` do pai roda `resolveItem` (normaliza ~10k itens) e a página Custos inteira re-renderiza e **re-filtra a lista de custos** (`filtrados`), por keystroke. Solução pedida pelo próprio cliente e implementada: **debounce** no `SearchableSelect` — o campo mostra o texto **na hora** (digitação fluida), mas o **filtro e o `onChange`** só disparam quando a pessoa **para de digitar** (prop `debounceMs`, padrão **500ms**). O trabalho pesado passa a rodar **uma vez na pausa**, não a cada tecla. Detalhes: `Enter` com filtro pendente **aplica o filtro na hora** (não seleciona sobre lista desatualizada); escolher/abrir/desmontar cancelam o timer pendente; todos os campos que usam `SearchableSelect` herdam o comportamento.

**Correção — a lista não fechava ao clicar fora (só com Esc):** dentro do form de Custos (um `Modal`), a lista do `SearchableSelect` continuava aberta ao clicar em outro campo/fora, fechando só no `Esc` — dava para ver várias listas abertas ao mesmo tempo. Causa: o fechamento por clique-fora ouvia `mousedown` no `document` em fase de bolha, mas o `Modal` faz `onMouseDown` com **`stopPropagation`** no seu conteúdo, então o evento nunca chegava ao listener. Correção: registrar o listener na **fase de captura** (`addEventListener('mousedown', …, true)`), que roda antes do `stopPropagation` — a lista volta a fechar normalmente ao clicar em qualquer lugar fora dela (só uma aberta por vez), sem afetar a rolagem/seleção dentro da própria lista.

> Recomendação de uso (registrada no próprio componente): sempre passar `options` com **identidade estável** (memoizado no pai). Os demais campos que já usam `SearchableSelect` (Fornecedor, Subcategoria, Tag, Mês) herdam o ganho automaticamente.

### Changelog técnico — 13/07/2026 (por arquivo)

**Backend**
| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | Novos `getCellValue(a1)` / `setCellValue(a1, v)` — leitura/escrita de célula única (marcador de migração fora da área de dados). |
| `src/utils/switch-categoria.js` | `categoriaDe()` e `listarSubcategorias()` passam a usar o mapa **dinâmico (aba) primeiro**, com o `categoriaMap` do código apenas como semente + fallback. |
| `src/services/subcategoria.js` | `carregar()` faz a **migração única** (semeia as fixas na aba, marcador em `A2`). Novo `editar({SUB_CATEGORIA,NOVO_NOME,NOVA_CATEGORIA})` + helper `aplicarCascata()` (rename/move ou desclassificação em ITENS+CUSTOS via `updateCellsByUuid`, limpando TAG quando não-folha). `remover()` reescrito: **desclassifica** itens/custos em vez de bloquear. `criar()` sem o bloqueio de "fixa". `listarGestao()` mantém a flag `fixa` só como informação. |
| `src/routes/itens.js` | Nova rota `POST /itens/subcategorias/editar`. |

**Frontend**
| Arquivo | O que mudou |
|---|---|
| `src/api/resources.js` | Novo `itensApi.editarSubcategoria(body)`. |
| `src/components/SearchableSelect.jsx` | **Virtualização** da lista (só linhas visíveis + spacers), normalização das opções memoizada (uma vez), scroll-into-view no teclado — suporta 10k+ opções sem travar. **Debounce** (`debounceMs`, padrão **500ms**): digitação fluida; filtro/`onChange` só na pausa; `Enter` aplica o filtro pendente. **Fecha ao clicar fora** mesmo dentro de `Modal`: listener de `mousedown` em fase de **captura** (contorna o `stopPropagation` do modal). |
| `src/components/SubcategoriasModal.jsx` | Edição inline (nome + categoria) para qualquer subcategoria; exclusão agora avisa quantos itens/custos voltam para "a classificar"; textos atualizados. |
| `src/components/ClassificarItensModal.jsx` | Novo prop `onSubcategoriasChanged`, disparado ao criar subcategoria (propaga para a página-pai). |
| `src/pages/Itens.jsx` | `onSubcategoriasChanged={carregar}` no `ClassificarItensModal`. |
| `src/pages/Custos.jsx` | **Item 4**: `setCategoria`/`setSubcategoria` cientes de edição (mantêm o item), `reclassificando`/`lancamentosDoItem`, aviso no form e reclassificação (`itens.atualizarEmMassa`) no `confirmarSalvar`. **Item 5**: filtro de Mês multi (`fMesAnos` + chips + `addMesFiltro`/`removeMesFiltro`; `mesUnico`); Dia só com 1 mês. **Item 6 (perf)**: campos **Item** e **Categoria** do form migrados de `<datalist>` para `SearchableSelect` (`fixedMenu`); `itemNomes` memoizado. `onSubcategoriasChanged={carregar}` no modal. |
| `desktop/package.json` | `version` 1.3.3 → **1.4.1**. |

### Validação
- Backend: `node --check` OK (`sheets.js`, `switch-categoria.js`, `subcategoria.js`, `routes/itens.js`).
- Frontend: `vite build` OK (único aviso é o de tamanho de chunk, pré-existente).
- **Performance** (item 6): lógica de filtro + janela virtual do `SearchableSelect` testada em Node com **12k opções** — normalizar 21ms (uma vez), filtrar ~1,2ms/tecla (busca sem acento OK), ~24 nós no DOM por vez (0,2%), altura total preservada.
- **Não** houve execução contra a planilha real (sem `.env`). **Pendente de teste manual**, com atenção especial (mexem em dados em cascata):
  - **Migração**: no 1º boot, conferir que a aba `SUBCATEGORIA` recebe as fixas e o marcador em `A2`; nos boots seguintes não re-semeia.
  - **Editar subcategoria**: renomear/mover e conferir que itens+custos foram reprocessados (e tag limpa quando vira não-folha).
  - **Excluir subcategoria**: itens/custos voltam para "a classificar" (sem sub/cat) e a subcategoria **não** ressuscita ao reiniciar.
  - **Editar custo** com troca de subcategoria: confirmar o aviso e que o item + todos os lançamentos dele foram reclassificados.
  - **Filtro multi-mês**: somar/avaliar vários meses; Dia aparece só com 1 mês.
  - **Performance (item 6)**: no app desktop empacotado, abrir o combo de **Item** no lançamento manual com a base real (~10k) e confirmar que **não trava** ao abrir/digitar/rolar/selecionar.

### Pendências em aberto
- Gerar o instalador **1.4.1** (`npm run dist` em `desktop/`) e validar no PC do cliente (login + `v1.4.1` no rodapé). Segue herdando o fix da sidebar/rolagem @125% e o import de NFS-e em lote, ainda não empacotados num build entregue.
- (Opcional) A flag "Sistema/Personalizada" na gestão de subcategorias ficou só informativa — avaliar se ainda faz sentido exibir agora que tudo é editável.

---

## Atualizações — 14/07/2026 — versão 1.5.1 (em preparação)

> Sessão focada em **dashboards e exportação de relatórios**, mais um ajuste de **login** no app desktop. Trabalho pedido "aos poucos", dash a dash. **Sem mudança de backend** em nenhum ponto (tudo frontend). A versão do `desktop/package.json` **ainda não foi subida** para `1.5.1` — só ao gerar o build.

### Abertura do app (desktop) — login persistente
**Problema:** o token JWT expira em 7 dias e não havia credencial salva, então o gestor redigitava usuário/senha a cada tanto. **Solução:** login persistente com auto-login opcional.
- **`client.js`:** novos `saveCredentials` / `getCredentials` / `clearCredentials` (guardadas neste computador em base64 — **não é criptografia**; coerente com o modelo do app, que já leva o `.env` em texto puro no disco).
- **`Login.jsx`:** checkbox **"Manter-me conectado neste computador"** (marcado por padrão). Ao abrir, se há credencial salva faz **auto-login silencioso** (mostra "Entrando…" e vai direto ao dashboard). Se a senha salva estiver errada (mudou no `.env`), limpa e volta ao form — sem loop.
- **`Layout.jsx`:** o **"Sair"** agora limpa também a credencial salva (logout de verdade).

### Dash Custos — relatório com quebra por mês
Na exportação PDF, **"Composição por grupo"** e **"Custos por categoria"** saíam como um total único do período. Agora, quando o período tem **2+ meses e nenhum mês está selecionado**, ambos saem **separados mês a mês** (tabelas: mês nas linhas; grupos/categorias nas colunas; Subtotal + Total). Com 1 mês (ou mês clicado), mantém o formato de barras do total. Respeita o drill ativo.

### Dash Custos — ver notas de um item
Nova coluna **"Notas"** na tabela "Top N itens" com botão **📄 ver** → abre o **`NotasItemModal`**, listando **todas as notas em que o item aparece** (data, nº, fornecedor, total, chave NF-e) e **todos os itens de cada nota** (item, subcategoria, qtd, V. unit, V. total), com a linha do item destacada. Identidade da nota: `CHAVE_NFE` quando existe; senão fornecedor + nº + data.

### Dash Custos — PDF: alinhamento + "Período anterior"
- **Alinhamento:** o cabeçalho das colunas numéricas do `autoTable` ficava à esquerda enquanto os valores iam à direita. Novo hook **`rightAlignNumCols` (didParseCell)** força alinhamento à direita em **cabeçalho + corpo + rodapé** de todas as tabelas dos relatórios (Custos, Folha e Período). Nos gráficos de barras vetoriais (categoria/grupo), os valores passaram a ser **right-align** numa coluna fixa.
- **Período anterior:** a tabela "Top N itens" no PDF ganhou a coluna **Período anterior** (faltava) + rótulo **`Coluna "Período anterior" refere-se a: MM/YYYY – MM/YYYY`** (a janela anterior de mesmo tamanho).

### Visões avançadas — nova página na sidebar
A análise **"Evolução de preço médio × quantidade"** nasceu como uma seção experimental no Dash Custos (junto de rascunhos de fornecedor/ABC/variações, depois descartados) e, por decisão de estrutura, virou uma **página própria**: **`/dash/avancado` (`DashAvancado.jsx`)**, na seção Dashboards da sidebar, como **hub** que pode crescer (e abraçar Folha no futuro) sem inchar os dashboards operacionais.
- **A visão:** escolhe **Categoria → Subcategoria** (cascata; subcategoria opcional) e vê, mês a mês, o **preço médio ponderado** (Σ valor ÷ Σ quantidade, eixo esquerdo/coral) e a **quantidade pedida** (eixo direito/teal). Usa `QTD`/`VALOR_UNIT`, antes ignorados. Autocontida (seus próprios selects), respeitando só o filtro de período.
- **Caveat na tela:** itens de unidades diferentes dentro do recorte são somados → leia como "preço médio por unidade pedida". O Dash Custos voltou a ficar enxuto (a seção experimental foi removida).

### Dash Folha — 4 ajustes + flag
1. **Tooltip branco:** os tooltips da pizza "Participação por Tag" **e** do gráfico "Evolução mensal" tinham texto escuro sobre fundo escuro (ilegível). Ajustados para **texto branco** (`#f1f3f5`) mantendo o fundo verde.
2. **Cruzamento Tag × Categoria por mês:** botão **👁 Ver por mês** abre o **`CruzamentoMesModal`** (mesma tabela, **uma por mês** do período, cada uma com Subtotal + Total) com **exportação própria em PDF** (`exportarCruzamentoMensalFolha` → `cruzamento-folha-mensal-*.pdf`). Respeita os filtros ativos.
3. **Multi-tag (filtro real):** o filtro de Tag virou **multi-seleção** (adicionador + chips). Deixou de ser um "drill que mantinha tudo visível" e passou a **filtrar na base** — agora **todas** as visões (pizza, Subtotal por Tag/Item, cruzamento, KPIs e **PDF**) refletem só as tags escolhidas. Clicar na fatia/linha adiciona/remove a tag. (Corrige o problema de o PDF/tabela mostrarem todas as tags mesmo com filtro.)
4. **Flag "Ocultar folha sem tag":** checkbox no topo (padrão desligado). Ligado, descarta os lançamentos **sem tag** de **todas** as visões (filtra na base), unificando o comportamento (antes a pizza já ignorava, mas KPIs/cruzamento incluíam).
5. **Correção — linha "(sem tag)" no cruzamento:** o refactor de multi-tag introduziu um `.filter(Boolean)` que removia a folha **sem tag** do cruzamento (subtotal ficava menor que o total real). Restaurada como linha **"(sem tag)"** (no dashboard, no modal por mês e no PDF).

### Dash Análise por Período — filtros + análises novas + relatório
1. **Filtros que afetam gráficos, itens e PDF:** **Custos** ganhou **Categoria (single) + Subcategoria (multi, chips)**; **Folha** ganhou **Categoria/unidade (single) + Tag (multi, chips)**. *(Folha não tem subcategoria nem QTD nos dados — o mapa `custoParaFolha` só carrega TAG/ITEM_FOLHA/VALOR/CATEGORIA.)* Aplicados aos **dois períodos** antes de comparar.
2. **"Quantidade de itens":** **Nº de lançamentos A/B** nos KPIs (`TotaisAB`) e no cabeçalho do PDF.
3. **Limitador Top N itens:** campo na barra de filtros (padrão 15) que limita a tabela do "Comparativo por Item" na tela (nota "Mostrando os N maiores de M") **e no PDF** (título "…(top N)") — resolvendo a tabela gigante/feia de item no relatório.
4. **Contribuição para a variação (bridge):** gráfico em **cascata** (Total A → contribuições ↑ oliva / ↓ vinho → Total B) por **Categoria** (Custos) e **Tag** (Folha). **Só na tela** (removido do PDF a pedido).
5. **Preço médio × quantidade A×B (Custos):** tabela por subcategoria com **Qtd A/B (+Δ)** e **Preço médio A/B (+Δ)** — separa se o gasto mudou por preço ou por volume. Vai ao PDF **com as colunas de Δ** (Δ Qtd e Δ Preço).
6. **Composição por grupo A×B:** Custos = CMV/Despesas/Folha; Folha = unidades (Canoas/POA/Tele) — reusa o gráfico A×B + tabela e entra no PDF como mais uma seção.
7. **PDF do período:** ganhou linha de **Filtros** e de **Lançamentos A/B** no cabeçalho.

### Changelog técnico — 14/07/2026 (por arquivo, tudo frontend)

| Arquivo | O que mudou |
|---|---|
| `src/api/client.js` | Novos `saveCredentials`/`getCredentials`/`clearCredentials` (login salvo em base64 no `localStorage`, chave `kampeki_login`). |
| `src/pages/Login.jsx` | Prefill + checkbox "Manter-me conectado" + auto-login com credenciais salvas (uma vez; limpa se inválidas). |
| `src/components/Layout.jsx` | `sair()` limpa também a credencial salva; novo link **"Visões avançadas"** (`/dash/avancado`) na sidebar. |
| `src/App.jsx` | Rota `/dash/avancado` → `DashAvancado`. |
| `src/pages/dash/DashAvancado.jsx` | **Novo** — página "Visões avançadas": evolução de preço médio ponderado × quantidade por categoria/subcategoria. |
| `src/components/NotasItemModal.jsx` | **Novo** — notas em que um item aparece + itens de cada nota. |
| `src/components/CruzamentoMesModal.jsx` | **Novo** — cruzamento Tag × Categoria quebrado por mês (Folha) + export PDF próprio. |
| `src/pages/dash/DashCustos.jsx` | Export por mês (composição/categoria); coluna/botão "Notas"; `periodoAnteriorLabel`; (seção avançada adicionada e depois removida ao migrar para `DashAvancado`). |
| `src/pages/dash/DashFolha.jsx` | Tooltip branco (pizza + evolução); multi-tag como filtro de base; flag "Ocultar folha sem tag"; botão 👁 "Ver por mês" + modal; cruzamento com "(sem tag)". |
| `src/pages/dash/DashPeriodo.jsx` | Filtros Categoria/Subcategoria(multi)/Tag(multi) + Top N itens; `TotaisAB` com nº de lançamentos; `BridgeChart` (cascata); `precoQtdPorSub` + tabela preço×qtd; composição por grupo/unidade; `ComparativoSecao` com `maxRows`. |
| `src/utils/exportPdf.js` | `rightAlignNumCols` (didParseCell) em todas as tabelas; right-align nos valores de `barrasCategoria`/`barrasGrupo`; `tabelaGrupoMes`/`tabelaCategoriaMes` (custos por mês); coluna "Período anterior"; `exportarCruzamentoMensalFolha` (**novo**); `exportarRelatorioPeriodo` com filtros/contagens/preço×qtd (Δ) e item limitado ao top N (bridge **não** vai ao PDF). |
| `src/styles.css` | `.login-remember` (checkbox do login). |

### Validação
- Frontend: `vite build` OK a cada etapa (1256+ módulos; único aviso é o de tamanho de chunk, pré-existente). Sem referências órfãs (grep após cada refactor).
- Backend: **inalterado** nesta sessão.
- **Pendente de teste manual no navegador** (`npm run dev`), com atenção a: auto-login (marcar/fechar/reabrir); PDFs de Custos (quebra por mês, alinhamento, período anterior), Folha (👁 por mês, multi-tag, flag sem-tag) e Período (filtros multi, Top N, preço×qtd com Δ, bridge só na tela).

### Pendências em aberto
- **Subir `desktop/package.json` → `1.5.1`** e gerar/validar o instalador (herda o fix da sidebar/rolagem @125% e o NFS-e em lote, ainda não empacotados num build entregue).
- Rascunhos descartados nesta sessão (ranking por fornecedor, curva ABC, maiores variações, KPIs de comparação) — podem voltar como "Visões avançadas" se o gestor quiser.
- Reflexo no PDF de análises da página "Visões avançadas" (hoje ela não exporta) — avaliar quando o layout estabilizar.

---

## Atualizações — 16/07/2026 — versão 1.5.2 (em preparação)

> Sessão de **correção de bug**: o "Manter-me conectado" (entregue na 1.5.1) não funcionava no app instalado. A causa não era o login — era a **porta sorteada** a cada abertura. Diagnóstico com evidência, correção validada rodando o app real, e o registro de uma pendência de segurança que a correção expõe. Versão do `desktop/package.json` **ainda não foi subida** para `1.5.2` — só ao gerar o build (mesmo procedimento da 1.5.1).

> **Atualização de estado (fecha pendência anterior):** a v1.5.1 foi **commitada** (`b0405eb`, 15/07), **empacotada** (`KampekiFinance-Setup-1.5.1.exe`, 16/07) e **instalada no cliente** — o que a seção anterior ainda listava como pendente.

### Bug — "Manter-me conectado" não persistia no app instalado

**Sintoma:** cliente instalou a 1.5.1 e relatou que o login salvo não funciona — redigita usuário/senha a cada abertura.

**Causa:** o Electron subia o backend com `startServer({ port: 0 })` → **porta sorteada pelo SO a cada abertura** → a janela carregava `http://127.0.0.1:<porta>`. O `localStorage` do Chromium é **isolado por origem, e a origem inclui a porta** — então cada abertura era uma origem **nova e vazia**. As credenciais (`kampeki_login`), o token (`kampeki_token`) e o **zoom** (`kampeki_zoom`) eram gravados numa origem que nunca mais seria aberta. Nada estava errado no `Login.jsx`/`client.js`.

**Evidência:** o `Local Storage` do app instalado (`%APPDATA%\kampeki-desktop\Local Storage\leveldb`) tinha **16 origens acumuladas**, uma por execução (`127.0.0.1:50578`, `:53325`, `:59939`, … — todas na faixa 49152–65535).

**Por que passou na validação da 1.5.1:** no dev (`npm run dev`) o Vite usa a porta fixa 5173 — origem estável, auto-login funciona. O defeito só existe no app empacotado.

**Correção — porta fixa com fallback:**
- **`desktop/main.js`:** porta escolhida de `[43117, 43118, 43119]`, testada com um probe (`net.createServer`) **antes** de subir o backend — assim uma porta ocupada não custa um `initSheets` (lento) por tentativa; `0` (sorteio do SO) só como último recurso. **43117 fica fora da faixa dinâmica do Windows (49152–65535)** — confirmada com `netsh int ipv4 show dynamicport tcp` —, que é de onde o SO tira portas para outros programas: colisão é improvável **por construção**.
- **`backend/src/app.js`:** `startServer` ganhou `server.once('error', reject)`. Sem isso, um `EADDRINUSE` seria um evento `'error'` **sem ouvinte** = exceção não tratada derrubando o app — ou seja, **o fallback não existiria**. O standalone segue em `PORT || 3001`.

**Degradação suave (importante):** se a 43117 estiver ocupada, o app abre na 43118 e perde o login salvo **apenas daquela sessão** — nunca fica pior que o comportamento atual. Quando a porta libera, volta sozinho para a origem onde o login está.

### Decisão registrada — por que **não** guardar as credenciais num arquivo local

Alternativa levantada pelo gestor: gravar usuário/senha num arquivo e procurá-lo no boot. **Descartada por custar mais e resolver menos:**

- **Custa mais:** a janela roda com `contextIsolation: true` / `nodeIntegration: false` e **não existe preload** — o React não tem acesso a `fs`. Exigiria um `preload.js` novo + `contextBridge` + 3 `ipcMain.handle`, tornar `getCredentials`/`saveCredentials` **assíncronas** no `client.js` (com fallback para `localStorage`, senão quebra o dev no navegador) e refazer o prefill **síncrono** do `Login.jsx` (`useRef(getCredentials()).current` → efeito + estado + loading). ~4 arquivos e um caminho duplo (Electron × navegador) para manter vivo. A porta fixa foram **2 arquivos**.
- **Resolve menos:** o arquivo cobre **só as credenciais**; **token e zoom continuariam zerando** a cada abertura, e qualquer novo uso de `localStorage` quebraria silenciosamente. A porta é a **doença**; o arquivo é curativo num sintoma.
- **Armadilha evitada:** fazer o **backend** guardar o arquivo (fugindo do preload) exigiria um endpoint **público** devolvendo usuário/senha em texto na porta fixa — trocaria um bug de usabilidade por um buraco de segurança.
- **Onde a ideia está certa:** é imune à porta. Fica como **plano B**, aplicável **em cima** do que já foi feito (sem retrabalho), se o cliente relatar que o login sumiu de novo — o que indicaria colisão na 43117.

### Pendência de segurança — CORS aberto + porta previsível (decisão pendente)

Com a porta fixa, o endereço do app vira **previsível**, e o backend está com **`app.use(cors())` liberado com wildcard** (`backend/src/app.js:35`). Na prática, uma página maliciosa aberta no navegador do cliente poderia bater no `POST /api/auth/login` (rota **pública**, sem rate-limit) **e ler a resposta** — tentativa de senha contra o app local. O risco é baixo (exige atacar este alvo específico) e o delta é pequeno (a porta aleatória era obscuridade fraca — dá para varrer 16 mil portas em segundos), **mas é real e fica registrado**.

Correção proposta (1 linha, **não aplicada — aguardando aval do gestor**): restringir/remover o `cors()`. Verificado que é seguro: o front **sempre** chama `/api` na **mesma origem** — no app empacotado o Express serve o build; no dev o proxy do Vite é server-side (`frontend/vite.config.js`). Nenhum dos dois depende de CORS.

### Changelog técnico — 16/07/2026 (por arquivo)

| Arquivo | O que mudou |
|---|---|
| `desktop/main.js` | Novos `PORTAS_PREFERIDAS = [43117, 43118, 43119]`, `portaLivre(porta)` (probe com `net`) e `escolherPorta()` (testa antes de subir o backend; `0` como último recurso). `startBackend` usa a porta escolhida e cai para `0` na corrida rara de a porta ser tomada entre o probe e o listen. Comentário explicando por que a porta precisa ser estável (origem do `localStorage`). |
| `backend/src/app.js` | `startServer` agora **rejeita** em falha de bind (`server.once('error', reject)`, removido no listen bem-sucedido) — sem isso o `EADDRINUSE` era exceção não tratada. Docstring atualizada (o Electron não passa mais `port: 0`). |

### Validação (desta vez rodando o app real — `desktop/build/.env` presente na máquina de dev)

- **Mecanismo** (harness Electron com perfil descartável, mesmo Electron do projeto): mesma porta → credencial volta ✓; **porta diferente → vem vazia** (bug do cliente reproduzido) ✗; voltando à porta original → credencial **ainda lá** ✓. Prova que o dado nunca foi apagado, só ficava inalcançável.
- **App real, 2 aberturas seguidas:** ambas em **43117**, com a planilha carregando (`[initSheets] Todas as abas já existem`).
- **Fallback:** com a 43117 ocupada por outro processo, o app subiu na **43118 sem crash**; liberada a porta, voltou sozinho para a **43117**.
- **Sem regressão no dev:** backend standalone sobe em **3001**; com a 3001 ocupada, a mensagem segue clara (`Error: listen EADDRINUSE: address already in use 127.0.0.1:3001`) e o processo encerra como antes. `npm run dev` (5173 + proxy) inalterado. O **frontend não foi tocado**.
- `node --check` OK em `backend/src/app.js` e `desktop/main.js`.
- Nota de campo: conexões em `TIME_WAIT` na 43117 **não** impedem o bind — reabrir o app em sequência funciona.

### Efeito para o cliente

- Precisa instalar o `.exe` novo (a correção está no build).
- **Digita o login uma vez:** o que estava salvo ficou órfão numa origem antiga e **não é resgatável**. Daí em diante persiste (fechar/abrir → entra sozinho).
- **Zoom** também volta ao padrão uma vez; reajusta e passa a persistir (hoje reseta a cada abertura — ele talvez não tenha reparado).
- **Nada mais muda:** mesma tela, mesmos dados, **nenhuma escrita no Sheets**. Sem aviso de firewall (segue em loopback `127.0.0.1`, como já era).
- As origens antigas acumuladas ficam como lixo inofensivo (alguns KB) no `%APPDATA%`.

### Pendências em aberto
- **Decidir o aperto do CORS** (recomendado) — ver seção acima.
- **Subir `desktop/package.json` → `1.5.2`** e gerar/validar o instalador (hoje ainda em **1.5.1**); confirmar no cliente: login persiste ao fechar/reabrir e **`v1.5.2`** no rodapé.
- Plano B do arquivo de credenciais (preload/IPC) — só se a 43117 colidir na máquina do cliente.

---

## Atualizações — 16/07/2026 — versão 1.5.3 (em preparação)

> Melhorias de **drill-down nas dialogs de detalhe**, pedidas pelo cliente ainda para a linha 1.5: a dialog de item do Dash Custos passa a respeitar os filtros da tela e a mostrar o Fornecedor, e a **Análise por Período** ganha dialogs de detalhe A×B encadeadas, todas exportáveis em PDF. **Sem mudança de backend** (tudo frontend). Versão do `desktop/package.json` **ainda não subida** para `1.5.3` — só ao gerar o build.

### 1. Dash Custos — a dialog de notas do item não respeitava os filtros

**Sintoma:** a dialog aberta pelo "📄 ver" (coluna Notas do "Top N itens") mostrava notas de **qualquer data**, ignorando o filtro de período/mês da tela.

**Causa:** `DashCustos.jsx` passava `custos={custos}` — a **lista completa vinda da API**, sem período, mês nem drill. As demais visões do dashboard usam a base recortada (`filtrado`); só a dialog escapava.

**Correção:** a dialog passou a receber **`custos={filtrado}`** — a mesma base que alimenta a tabela "Top N itens" de onde o botão sai (período → mês → categoria → subcategoria). Ou seja, a dialog reflete exatamente o recorte da tela. Recebe também `periodoLabel`/`filtrosLabel` para exibir (e imprimir no PDF) qual recorte está em vista.

### 2. Dash Custos — Fornecedor na dialog (e a virada de formato)

**Decisão de modelagem (alinhada):** perguntado se a nota deveria aparecer **inteira** (todos os seus itens, como era) ou **só as linhas do filtro**, o gestor escolheu **só as linhas do filtro** — a visão é sobre o **item**, não sobre a nota.

**Consequência (proposital):** o card por nota deixou de fazer sentido (quase sempre teria 1 linha), então a dialog virou uma **tabela plana de lançamentos do item**: `Data · Nº Nota · Fornecedor · Subcategoria · Qtd · V. Unit · V. Total` + linha de **TOTAL**. É nesse formato que o **Fornecedor** (item 2 do pedido) entra como coluna, e cada linha passa a ser autossuficiente — o que também vale para o PDF.

- O **total exibido é o do ITEM no recorte** (não o total das notas) — coerente com a escolha acima; os itens vizinhos da mesma nota não entram.
- A **chave NF-e** (44+ díg.) estouraria a coluna: fica no **tooltip** do Nº da nota, sinalizada por um 🔑.

### 3. Análise por Período — dialogs de detalhe A×B (drill encadeado)

Clicar numa linha das seções **"Composição por grupo"**, **"Comparativo por Categoria"**, **"Comparativo por Subcategoria"** e **"Comparativo por Item"** (aba **Custos**) abre o novo **`DrillPeriodoModal`**, que **desce de nível** a cada clique, com **breadcrumb** para voltar:

```
Grupo ─┐
       ├─→ Subcategorias ─→ Itens ─→ Notas (A e B separados)
Categoria ─┘
```

- **Decisão (alinhada):** drill **encadeado com breadcrumb**, em vez de uma dialog por seção que para no primeiro nível. Atende o "ver as notas de cada um" pedido na subcategoria e, de brinde, dá o mesmo caminho a partir de grupo/categoria.
- **Navegação de volta (ajuste pedido logo em seguida):** o breadcrumb já permitia voltar clicando num nível anterior, mas era discreto demais — parecia só o texto do caminho. Ganhou um botão explícito **"← Voltar"** (volta **um** nível; some no primeiro, onde só resta Fechar), com o breadcrumb ao lado para **pular direto** para qualquer nível do caminho (com `title` "Voltar para …"). Como o CSS do breadcrumb estilizava *todos* os botões filhos (o que achataria o botão novo), a regra foi escopada para `.crumb`.
- **Nível de notas:** para o item em foco, uma tabela **por período** (Período A e Período B, um abaixo do outro), cada uma com `Data · Nº · Fornecedor · Subcategoria · Qtd · V. Unit · V. Total` + TOTAL. Mesmo formato e mesma regra ("só as linhas do item") da dialog do Dash Custos.
- **Respeita sempre os Períodos A e B** (e os filtros de Categoria/Subcategoria da tela): as bases `a`/`b` chegam prontas do dashboard e **todo** nível do caminho é aplicado às duas.
- Cada nível mostra **Total A · Total B · variação** no topo, e a tabela tem **rodapé de TOTAL** — dá para conferir na hora que o detalhamento **fecha** com a linha que foi clicada.
- **Aba Folha:** ficou **fora** (decisão alinhada). A folha não tem nota — `custoParaFolha` carrega só `TAG`/`ITEM_FOLHA`/`VALOR`/`CATEGORIA`, sem `NUM_NOTA`/`FORNECEDOR`/`DATA_NOTA`.

**Detalhe que evitou um bug de reconciliação:** o `groupSum` **descarta chave vazia**, e o grupo **"Outros"** é justamente onde caem os custos **sem categoria/subcategoria** (itens "a classificar"). Um drill ingênuo em "Outros" mostraria uma tabela **que não fecharia** com o valor da linha clicada. Por isso o detalhamento usa o rótulo **`(sem subcategoria)`** (mesma solução que o `precoQtdPorSub` já adotava), e o total bate. *Nota: a tabela "Comparativo por Subcategoria" da página continua omitindo os sem-subcategoria (comportamento do `groupSum`); dentro da dialog eles aparecem, porque ali o total precisa fechar com o pai.*

### 4. PDF de todas as dialogs (botão no topo)

Toda dialog tem **"⬇ Exportar PDF"** no topo, exportando **exatamente o que está na tela** dela:
- **`exportarNotasItem`** (Dash Custos): cabeçalho com item, **período e filtros ativos**, contagem e total; tabela dos lançamentos + TOTAL.
- **`exportarDrillPeriodo`** (Análise por Período), dois modos:
  - **detalhamento** → gráfico **A×B** (reusa `barrasAB`) + tabela com Δ absoluto/percentual e **rodapé de TOTAL**;
  - **notas** → uma tabela de lançamentos **por período** (A e B), cada uma com seu total.
  - Cabeçalho traz o **caminho do breadcrumb** (`CMV › SALMÃO › SALMÃO FRESCO 5KG`), os rótulos de A e B, os filtros e os KPIs A/B/variação.

### Changelog técnico — 16/07/2026 (por arquivo, tudo frontend)

| Arquivo | O que mudou |
|---|---|
| `src/utils/agg.js` | Ganhou `GRUPOS`/`grupoDe` e `comparar` (vindos do `DashPeriodo`, que tinha cópia local) — agora compartilhados com a dialog. *(O `DashCustos` mantém a cópia própria de `GRUPOS`, que carrega as cores dos gráficos.)* |
| `src/utils/notas.js` | **Novo** — `dataOrdenavel`, `linhasDoItem(rows, item)` (normaliza + ordena por data desc; **só as linhas do item**), `somaLinhas`, `qtdFmt`. |
| `src/utils/drillPeriodo.js` | **Novo** — lógica pura do drill fora do componente (para ser testável): `NIVEIS` (predicado + próximo nível + título), `KEY_FN`, `LABEL_COL`, `SEM_SUB`, `valCusto`, `aplicarCaminho(rows, stack)`. |
| `src/components/NotasItemModal.jsx` | Reescrito: tabela plana do item (**com Fornecedor**), TOTAL, chave NF-e no tooltip, cabeçalho com período/filtros e botão **⬇ Exportar PDF** no topo. Base já filtrada via prop. |
| `src/components/DrillPeriodoModal.jsx` | **Novo** — dialog encadeada (breadcrumb, Total A/B/variação, tabela com Δ e rodapé de TOTAL; nível de notas com A e B separados) + PDF no topo. |
| `src/utils/exportPdf.js` | Novos `exportarNotasItem` e `exportarDrillPeriodo` (+ helpers `cabecalhoDialog`, `tabelaNotas`, `tituloSecao`, `semDados`, `slug`, `hoje`). Reusa `rodape`/`ensureSpace`/`barrasAB`/`rightAlignNumCols`. |
| `src/pages/dash/DashCustos.jsx` | Dialog recebe **`filtrado`** (era `custos`) + `periodoLabel`/`filtrosLabel`; novos memos `periodoLabelAtual`/`drillLabel` (o `exportarPdf` passou a reusá-los em vez de recalcular). |
| `src/pages/dash/DashPeriodo.jsx` | Importa `comparar`/`grupoDe` do `agg.js` (cópias locais removidas); `ComparativoSecao` ganhou `onRowClick` (linhas clicáveis + dica no título); estado `drill` e render do `DrillPeriodoModal` nas 4 seções da aba Custos. |
| `src/styles.css` | Novas classes `.drill-crumbs` (breadcrumb da dialog). |

### Validação

- Frontend: `vite build` OK (único aviso é o de tamanho de chunk, pré-existente).
- **Lógica do drill exercitada em Node contra os módulos reais** (`agg.js`/`notas.js`/`drillPeriodo.js`), com base sintética de 2 meses incluindo um custo **sem categoria** — **17/17**:
  - detalhamento de **CMV fecha** com a linha clicada (A e B);
  - detalhamento de **"Outros"** rotula `(sem subcategoria)` e **fecha** (o caso que quebraria);
  - caminho encadeado **grupo → subcategoria → itens** correto, com `novo`/queda no Δ%;
  - nível de notas: A e B separados, totais batendo com a linha do item e **sem vazar o item vizinho da mesma nota**;
  - drill direto por categoria.
- **PDFs gerados e conferidos por extração de texto** (pdfjs-dist sobre os arquivos reais) — **26/26**: os 5 cenários (notas do item, notas vazio, detalhamento A×B, notas A×B, sem dados) geram PDF válido; conferidos coluna **Fornecedor**, período/filtros no cabeçalho, caminho do breadcrumb, KPIs A/B/variação, linha de TOTAL, `novo`, seções Período A/B e o rodapé paginado. Casos vazios **não quebram**.
- Backend: **inalterado**.
- **Pendente de teste manual no navegador** (`npm run dev`): clicar nas linhas das 4 seções, navegar pelo breadcrumb e baixar os PDFs de cada nível.

### Pendências em aberto
- **Subir `desktop/package.json` → `1.5.3`** e gerar/validar o instalador (herda a correção do login persistente da 1.5.2 e o aperto de CORS, se aprovado).
- Aba **Folha** da Análise por Período segue sem drill (sem dados de nota) — se o gestor quiser, dá para fazer Unidade → Tag → Item, parando no item.

---

## Atualizações — 20/07/2026 — versão 1.5.4 (em preparação)

> Sessão de **melhoria das dialogs de notas do Dash Custos**, pedida pelo gestor: uma faixa de resumo no topo e a mesma análise estendida do item único para **todos os itens do recorte**. **Sem mudança de backend** (tudo frontend).

> **Atualização de estado (fecha pendências anteriores):** a v1.5.3 foi **commitada** (`6f23c1f`, 16/07 18:08), teve o `desktop/package.json` **subido para 1.5.3** e foi **empacotada** (`KampekiFinance-Setup-1.5.3.exe`, 16/07 16:54) — o que a seção da 1.5.3 ainda listava como pendente. Segue pendente apenas a **decisão do aperto do CORS**.

### 1. Faixa de resumo nas dialogs de notas

A dialog de notas mostrava só "N lançamento(s) · Total". Ganhou uma **faixa de KPIs** no topo (componente novo `ResumoNotas.jsx`, compartilhado pelas duas dialogs):

| Notas | Subcategoria(s) | Qtd | V. Unit médio | V. Total |
|---|---|---|---|---|

- **Notas × lançamentos:** são números diferentes e **ambos aparecem** (o de notas em destaque, o de lançamentos abaixo). Uma nota que traz 3 itens conta **1 nota / 3 lançamentos**; o mesmo item lançado 2x na mesma nota conta **1 nota / 2 lançamentos**. Identidade da nota: `CHAVE_NFE` quando existe, senão `fornecedor + nº + data` (o mesmo critério desde a 1.5.1).
- **Subcategorias:** com uma, mostra o **nome**; com várias, mostra **quantas** e lista todas no tooltip (o "pode ser N aqui" do pedido — os nomes de todas estourariam a faixa).
- **V. Unit médio é PONDERADO** (`Σ V.Total ÷ Σ QTD`), não a média simples dos `VALOR_UNIT`: é o único que **fecha com o total** (`preço médio × qtd = total`). Mesmo critério do "preço médio ponderado" da página Visões avançadas. Fica `—` quando não há quantidade (sem QTD não existe preço unitário representável, e evita divisão por zero).

### 2. Nova dialog — notas de **todos** os itens do recorte

A análise existia só item a item (botão "📄 ver" da linha). Agora o card **"Top N itens"** tem no cabeçalho **"📄 ver notas de todos os itens"**, que abre a `NotasFiltroModal` com a **mesma faixa de resumo**, agora sobre **todo o recorte ativo** (período → mês → drill de categoria/subcategoria — a mesma base `filtrado` das demais visões).

- **Tabela agrupada por item** (maior total primeiro): `Item · Notas · Qtd · V. Unit médio · V. Total · % do total`, com **TOTAL** no rodapé. Clicar na linha **expande** os lançamentos daquele item (`Data · Nº · Fornecedor · Subcategoria · Qtd · V. Unit · V. Total`), mais "Expandir/Recolher todos".
- **Por que agrupado e não plano:** um recorte amplo tem milhares de linhas; a lista plana seria ilegível. O agrupamento dá o panorama e o detalhe sob demanda.
- **"Notas" do TOTAL é a contagem DISTINTA do recorte, não a soma da coluna** — uma nota com 3 itens conta 1 no total e 1 em cada item, então a soma da coluna é naturalmente maior. Coberto por teste.
- **Caveat na tela:** com 2+ itens, `Qtd` e `V. Unit médio` somam **unidades diferentes** (kg + un + cx) — a dialog exibe o aviso "leia como *por unidade pedida*" (mesmo caveat da Visões avançadas). Na dialog de item único o aviso não aparece (um item, uma unidade).

### 3. Itens "a classificar" não inflam mais a contagem de subcategorias

**Achado durante os testes** (não era do pedido): a normalização das linhas troca `SUB_CATEGORIA` vazia pelo placeholder de exibição `—`, e o resumo contava esse `—` **como se fosse uma subcategoria**. Num recorte com itens a classificar, a faixa diria "3 subcategorias" havendo 2 reais.

**Correção:** o resumo rotula essas linhas como **`(sem subcategoria)`** — a **mesma convenção** que o drill da Análise por Período já adotava (`SEM_SUB` em `drillPeriodo.js`), agora reusada em vez de duplicada. O usuário vê que parte do recorte está a classificar, em vez de um número inflado.

### 4. PDF das duas dialogs

- **`exportarNotasItem`** ganhou a faixa de resumo (mesmos KPIs da tela).
- **`exportarNotasFiltro`** (novo): resumo + tabela por item com TOTAL e, abaixo, os lançamentos **apenas dos itens expandidos** na dialog — mantém a regra "o PDF sai exatamente como a tela" e evita um PDF gigante. Com várias subcategorias, os nomes vão numa linha abaixo da faixa (na tela isso é o tooltip).

### Changelog técnico — 20/07/2026 (por arquivo, tudo frontend)

| Arquivo | O que mudou |
|---|---|
| `src/utils/notas.js` | `normalizarLinhas` extraída (mapeia todas as linhas, com `item`); `linhasDoItem` agora é filtro + normalização. Novos `chaveNota` (identidade da nota), `resumoNotas` (KPIs, preço médio ponderado, `(sem subcategoria)` via `SEM_SUB`) e `agruparPorItem`. |
| `src/components/ResumoNotas.jsx` | **Novo** — faixa de KPIs compartilhada pelas duas dialogs (+ aviso opcional de unidades misturadas). |
| `src/components/NotasFiltroModal.jsx` | **Novo** — notas de todos os itens do recorte: tabela agrupada por item, expansível, com TOTAL e PDF. |
| `src/components/NotasItemModal.jsx` | Faixa de resumo no topo (substitui a linha "N lançamento(s) · Total"); passa `resumo` ao PDF. |
| `src/utils/exportPdf.js` | Novo `tabelaResumoNotas` (faixa no PDF), `exportarNotasItem` com resumo, e **`exportarNotasFiltro`** (novo). |
| `src/pages/dash/DashCustos.jsx` | Botão "📄 ver notas de todos os itens" no cabeçalho do card Top N + estado `verNotasFiltro` + render da dialog nova (base `filtrado`, como a de item). |
| `src/styles.css` | Novas `.resumo-notas`/`.resumo-kpi` (faixa, responsiva em 900px) e `.grp-row`/`.grp-detalhe`/`.grp-inner` (tabela agrupada). |

### Validação

- Frontend: `vite build` OK (único aviso é o de tamanho de chunk, pré-existente).
- **Lógica exercitada em Node contra o módulo real** (`notas.js`), com base sintética que inclui uma nota com 2 itens, o mesmo item 2x na mesma nota, uma nota sem chave NF-e, um item sem quantidade e um item sem subcategoria — **27/27**: contagem notas × lançamentos, identidade da nota (chave e fallback), preço médio ponderado **reconciliando com o total**, `null` em qtd 0, `(sem subcategoria)`, agrupamento ordenado e **fechando** com o total do recorte, soma das notas por item > distintas, e recorte vazio sem quebrar.
- **PDFs gerados de verdade e conferidos por extração de texto** (pdfjs) — **28/28**: faixa de resumo nos dois relatórios, coluna Fornecedor, período/filtros, aviso de unidades, rótulo `(sem subcategoria)`, total geral, e a garantia de que **só o item expandido** é detalhado (o não expandido não vaza). Caso vazio não quebra.
- Backend: **inalterado**.
- **Pendente de teste manual no navegador** (`npm run dev`): abrir as duas dialogs, expandir/recolher itens e baixar os PDFs.

### Pendências em aberto

- **Decidir o aperto do CORS** (herdada da 1.5.2, recomendado) — ver a seção da 1.5.2.
- **Subir `desktop/package.json` → `1.5.4`** e gerar/validar o instalador.
- Avaliar a mesma faixa de resumo nas dialogs de notas da **Análise por Período** (`DrillPeriodoModal`), que hoje mostram só Total A/B — ficaria consistente, mas exige decidir como exibir os KPIs em dois períodos.

---

## Registro da conversa — sessão 16/07/2026 (v1.5.2 + v1.5.3)

> A pedido do gestor, o log da sessão, para não se perder o raciocínio e as decisões (mesmo padrão do registro da v1.1.0). As duas versões nasceram na mesma sessão: a **1.5.2** de um bug reportado pelo cliente, a **1.5.3** de melhorias pedidas em seguida.

**1. Ponto de partida — "veja onde eu parei":** o brief estava **desatualizado em relação ao repositório**. A seção da 1.5.1 ainda listava "subir a versão e gerar o instalador" como pendente, mas a v1.5.1 já estava **commitada** (`b0405eb`, 15/07), **empacotada** (`KampekiFinance-Setup-1.5.1.exe`, gerado 16/07 às 10:37 — minutos após o último save do brief) e **instalada no cliente**. Registrado no topo da seção da 1.5.2.

**2. Bug reportado:** cliente instalou a 1.5.1 e o **"Manter-me conectado" não funcionava** — redigitava a senha a cada abertura. Pedido: "pode validar o porquê".

**3. Diagnóstico (com evidência, não dedução):** o Electron subia o backend com `port: 0` → **porta sorteada a cada abertura** → como o `localStorage` do Chromium é isolado **por origem, e a origem inclui a porta**, cada abertura era uma origem nova e vazia. Confirmado inspecionando o `Local Storage` do app instalado: **16 origens acumuladas**, uma por execução. O `Login.jsx`/`client.js` estavam corretos — por isso passou na validação da 1.5.1, feita no navegador (Vite = porta fixa 5173).

**4. "Valide se fica bom e não afeta mais nada":** implementada a **porta fixa 43117 com fallback** e validada **rodando o app real** (o `desktop/build/.env` existe na máquina de dev):
- Harness Electron com perfil descartável **reproduziu o bug** (porta diferente → credencial some) e provou a correção (mesma porta → volta; voltando à porta original → o dado **nunca tinha sido apagado**).
- App real: **43117 nas duas aberturas**; com a porta ocupada → **43118 sem crash**; liberada → volta sozinho à 43117.
- **Dois achados fora do pedido:** (a) o `startServer` **não tratava o evento `error`** — sem isso um `EADDRINUSE` derrubaria o app e **o fallback não existiria** (corrigido); (b) `app.use(cors())` **com wildcard** — com a porta previsível, uma página maliciosa poderia bater no `POST /api/auth/login` (público, sem rate-limit) **e ler a resposta**. Aperto do CORS **proposto e não aplicado — aguardando aval**; verificado que é seguro (front sempre chama `/api` na mesma origem; no dev o proxy do Vite é server-side).

**5. Dúvida do gestor — "não seria mais simples guardar usuário/senha num arquivo local?"** Resposta: **não neste app**, e o motivo é concreto:
- **Custa mais:** a janela roda com `contextIsolation: true`/`nodeIntegration: false` e **não há preload** — o React não tem `fs`. Exigiria preload + `contextBridge` + 3 `ipcMain.handle`, funções **assíncronas** no `client.js` (com fallback p/ o navegador) e refazer o prefill **síncrono** do `Login.jsx`. ~4 arquivos vs. 2 da porta fixa.
- **Resolve menos:** cobre só as credenciais — **token e zoom continuariam zerando**. A porta é a doença; o arquivo é curativo num sintoma.
- **Armadilha evitada:** fazer via **backend** (fugindo do preload) exigiria endpoint **público** devolvendo usuário/senha em texto na porta fixa.
- **Onde a ideia está certa:** é imune à porta → fica como **plano B**, aplicável em cima do que já existe.

**6. "Impacta o dev? E o cliente?"** — respondido **testando**: backend standalone sobe em **3001** (a porta fixa vive só no Electron); com a 3001 ocupada a mensagem de `EADDRINUSE` segue idêntica à de antes (sem regressão); `npm run dev` intacto. Ganho colateral: o `npm start` do desktop também fixa a porta, então **dá para testar o login persistente no dev** (antes era impossível). Para o cliente: instala o `.exe` novo, **digita o login uma vez** (o salvo antigo ficou órfão numa origem antiga, irrecuperável), reajusta o **zoom** uma vez, e nada mais muda — nenhuma escrita no Sheets, sem aviso de firewall.

**7. Pedido da 1.5.3 (4 frentes):** (1) a dialog de item do Dash Custos não respeitava o filtro de data; (2) faltava o **Fornecedor** nas informações; (3) mesmas dialogs de detalhe na **Análise por Período** (Composição por grupo, Comparativo por Categoria/Subcategoria/Item), com A e B separados e "ver as notas de cada um"; (4) **exportar PDF** nessas dialogs, com o botão **no topo**.

**8. Três decisões perguntadas antes de implementar (e as respostas do gestor):**
- **Conteúdo da nota** — nota inteira × só as linhas do filtro → **"só as linhas do filtro"** (contra a recomendação inicial, que era manter a nota inteira). Consequência aceita: o total exibido é o **do item no recorte**, não o da nota. Isso **mudou o formato** da dialog (card por nota → **tabela plana**) e foi o que fez o **Fornecedor** encaixar naturalmente como coluna.
- **Profundidade do drill** — **encadeado com breadcrumb** (Grupo/Categoria → Subcategoria → Item → Notas), em vez de parar no nível pedido.
- **Aba Folha** — **só Custos**, porque a folha **não tem nota** (`custoParaFolha` carrega só Tag/Item/Valor/Categoria).

**9. Bug de reconciliação evitado na implementação:** o `groupSum` **descarta chave vazia** e o grupo **"Outros"** é onde caem os custos **sem categoria** (itens "a classificar") — um drill ingênuo em "Outros" abriria uma tabela que **não fecharia** com a linha clicada. Resolvido com o rótulo `(sem subcategoria)` e coberto por teste.

**10. Ajuste seguinte (feedback do gestor):** *"clico no item, vejo a separação por período, e não tenho um botão de voltar à dialog que iniciou"*. O breadcrumb **já** permitia voltar, mas estava discreto demais (lia como texto de caminho). Adicionado o **"← Voltar"** explícito (um nível por clique), mantendo o breadcrumb para **pular direto** a qualquer nível.

**11. Validação da sessão:** `vite build` OK; **17/17** na lógica do drill exercitada em Node **contra os módulos reais** (incluindo o caso "Outros" e a garantia de que o item vizinho da mesma nota **não vaza**); **26/26** nos PDFs, gerados de verdade e conferidos por **extração de texto** (pdfjs) — coluna Fornecedor, breadcrumb, KPIs A/B, TOTAL e casos vazios. Backend inalterado na 1.5.3.

**Estado ao fim da sessão:** `desktop/package.json` **ainda em 1.5.1** (a versão sobe ao gerar o build, como na 1.5.1). Pendentes: **decidir o aperto do CORS**, **subir para 1.5.3 + gerar/validar o instalador** (que leva junto a correção do login da 1.5.2) e o **teste manual no navegador** das dialogs novas.

---

## Atualizações — 21/07/2026 — Builder e teste multiplataforma (Windows + macOS)

> Sessão de **empacotamento**: o app desktop passou a poder ser **gerado e testado também no macOS** (`.dmg`), além do Windows (`.exe`), e os comandos `dist`/`start` ganharam um **argumento de sistema** (`Apple` | `Windows`). Gestor tem um **Mac físico** e roda o gerador de instalador nele. **Sem mudança no app** (backend/frontend intactos) — só na camada `desktop/` e na documentação. A `version` do `desktop/package.json` **não** foi subida (continua **1.5.4**).

### Comandos com sistema no próprio comando

Antes: `npm run dist` e `npm start` (`electron .`) eram fixos em Windows. Agora ambos aceitam o sistema como argumento posicional:

```bash
npm run dist Apple      # gera o .dmg  (rodar num Mac)
npm run dist Windows    # gera o .exe  (rodar no Windows)
npm run dist            # usa o sistema deste computador

npm start Apple         # testa no Mac
npm start Windows       # testa no Windows
npm start               # usa o sistema deste computador
```

- Confirmado que o npm (11.3.0) **repassa o argumento posicional sem precisar de `--`** (`npm run dist Apple` → `process.argv[2] === 'Apple'`). Os wrappers leem esse argumento.
- Aceita apelidos amigáveis (`Apple`/`Windows`) e técnicos (`mac`/`win`/`darwin`/`win32`), **case-insensitive**. Valor inválido é recusado com mensagem de uso; sem argumento, assume o SO do host.

### Não há cross-build (por construção)
Gerar `.dmg` exige macOS; NSIS `.exe` exige Windows. O `dist` **avisa** se você pedir um alvo diferente do computador atual (e o electron-builder falharia mesmo), mas não tenta emular. Cada instalador sai na sua própria máquina — o `.dmg` no Mac, o `.exe` no Windows. O `start` idem: o Electron sempre roda no binário do host; o argumento é simetria + aviso.

### Ícone do macOS (`.icns`)
O macOS não usa `.ico`. Gerado `desktop/build/icon.icns` (e um `build/icon.png` 1024 master/fallback) a partir do mesmo `frontend/public/favicon.svg`, **nativamente** no Mac (`rsvg-convert` → `sips` → `iconutil`). Versionados junto do `icon.ico` — só regerar se a logo mudar. O `build-icon.js` foi estendido para, ao rodar `npm run icon`, emitir `.ico` + `.png` (qualquer SO) e `.icns` (só no macOS, via `iconutil` nativo).

### Correção — `npm start` mostrava "Cannot GET /"
**Sintoma:** ao rodar `npm start` (Mac), a janela do Electron abria com **"Cannot GET /"** em vez do login.

**Causa:** o app desktop serve o React pelo **próprio Express** (lendo `frontend/dist`); esse diretório **não existia** (o front nunca fora buildado), então o Express não tinha `index.html` para servir. Não era específico do Mac nem do novo wrapper — o antigo `electron .` no Windows daria o mesmo. **O builder nunca teve esse problema** porque o `dist` já builda o frontend antes de empacotar.

**Correção:** o `scripts/start.js` passou a **buildar o frontend (vite) antes de abrir o Electron** — o mesmo passo do `dist`. Assim `npm start` reflete fielmente o que vai no instalador e "só funciona".

### macOS — app não assinado (Gatekeeper)
O `.dmg` sai **sem assinatura de código** (mesma escolha do Windows), via `mac.identity: null` no electron-builder — evita falha de build por falta de certificado Apple. Na 1ª abertura o cliente usa **botão direito → Abrir → Abrir** (ou `xattr -cr` uma vez). A arquitetura acompanha o Mac de build (Apple Silicon → `arm64`; Intel → `x64`): gerar no mesmo tipo de Mac do cliente.

### Changelog técnico — 21/07/2026 (por arquivo, tudo em `desktop/`)

| Arquivo | O que mudou |
|---|---|
| `scripts/platform.js` | **Novo** — resolve o argumento de sistema (`Apple`/`Windows` + apelidos, case-insensitive) → `{ key, label, ebFlag, isHost }`; sem argumento assume o host; valor inválido encerra com uso. |
| `scripts/dist.js` | **Novo** — orquestra o build: `check-env` → `vite build` do frontend → `electron-builder --mac`/`--win` conforme o alvo. Aborta em qualquer passo com erro; avisa em cross-build; valida a presença do bin local (senão pede `npm install`). |
| `scripts/start.js` | **Novo** — **builda o frontend** e abre o app (`electron .`); avisa se o alvo diferir do host. (Corrige o "Cannot GET /".) |
| `package.json` | `start` → `node scripts/start.js`; `dist` → `node scripts/dist.js`; novos `pack:mac`/`pack:win`. Novo bloco **`build.mac`** (target `dmg`, `icon.icns`, `category`, `identity: null`, `artifactName`) e **`build.dmg`** (title). Descrição atualizada (Windows e macOS). |
| `main.js` | Ícone da janela/dock por plataforma: `.png` + `app.dock.setIcon` no macOS (dev), `.ico` no Windows. Ciclo de vida já era mac-friendly (`window-all-closed` não sai no darwin). |
| `build-icon.js` | Reescrito: gera `.ico` + `.png` (1024) em qualquer SO e `.icns` no macOS (iconset via `sips` implícito no fluxo + `iconutil`). Documentado que o `.icns` só é gerado no Mac. |
| `build/icon.icns`, `build/icon.png` | **Novos** — ícones do Mac versionados (gerados do `favicon.svg`). |
| `README-INSTALADOR.md`, `../README.md` | Documentam os dois sistemas, os comandos com argumento, os artefatos (`.exe`/`.dmg`), a nota do Gatekeeper e a regeração de ícones. |

### Validação
- `node --check` OK em `main.js`, `build-icon.js`, `scripts/platform.js`, `scripts/dist.js`, `scripts/start.js`.
- **Resolução de plataforma** exercitada via arquivo real (como o npm invoca): `Apple`→mac/`--mac`, `Windows`/`win32`→win/`--win`, vazio→host, `Banana`→erro (exit 1).
- **Encadeamento npm→wrapper** provado com `npm run dist Banana` e `npm start Banana` (argumento chega e é recusado).
- **`.icns`** gerado e validado (`file` → "Mac OS X icon"); **frontend** builda OK (`vite build`, `dist/index.html` presente) — comprovando o fim do "Cannot GET /".
- **Pendente (só o gestor consegue, no Mac dele):** rodar `npm install` em `desktop/` e `npm run dist Apple` de fato para gerar/abrir o `.dmg`; conferir login e `v<versão>` no rodapé; abrir com o contorno do Gatekeeper.

### Pendências em aberto
- **Gerar o `.dmg` real** no Mac (`npm install` + `npm run dist Apple`) e validar a instalação/execução.
- Herdadas: **decidir o aperto do CORS** (desde a 1.5.2) e **subir `desktop/package.json` → versão do próximo build** ao empacotar (Windows e/ou macOS).
- Assinatura/notarização Apple (opcional) — hoje o `.dmg` é não assinado (Gatekeeper avisa na 1ª abertura), espelhando o Windows sem code signing.

### Correção — `npm run dist Windows` / `npm start Windows` falhavam de volta no Windows (`EINVAL`)

**Sintoma:** feita a alteração de multiplataforma no Mac (onde `npm run dist Apple` / `npm start Apple` funcionam), ao trazer o projeto de volta ao **Windows** os comandos `npm run dist Windows` e `npm start Windows` **pararam de funcionar**. O erro:

```
[dist] Falha ao executar "Build do frontend (vite)": spawnSync npm.cmd EINVAL
```

**Causa (com evidência, não dedução):** confirmado que **não** era o repasse do argumento — um probe provou que o npm 11 no Windows entrega `ARGV: ["Windows"]` tanto em `npm run dist Windows` quanto em `npm start Windows` (sem precisar de `--`). O problema é uma **mudança de segurança do Node** (CVE-2024-27980, a partir do Node 18.20 / 20.12 / 21; a máquina está no **Node 24**): no Windows, `spawnSync` de arquivos **`.cmd`/`.bat`** agora **falha com `EINVAL`** a menos que se passe `shell: true`.
- No **macOS** os binários locais são `npm`, `electron`, `electron-builder` (sem extensão) → `spawnSync` roda direto. Por isso **sempre funcionou no Apple**.
- No **Windows** os `scripts/` chamam `npm.cmd`, `electron-builder.cmd` e `electron.cmd` (arquivos batch) → **EINVAL**. Atingia as **3** chamadas: build do frontend e empacotamento (`dist.js`) e build + abertura do app (`start.js`).

**Correção (só na camada `desktop/`, app intacto):** em `scripts/dist.js` e `scripts/start.js`, quando `process.platform === 'win32'` (`IS_WIN`), os `spawnSync` passam `shell: true` e citam com aspas os tokens que contêm espaço (helper `q()` — necessário porque o caminho do `.bin` fica sob `…\Renan Milech Pereira\…`). Com o `/s /c` do `cmd.exe`, as aspas internas no executável convivem com o wrapper do Node.

> **Apple inalterado (por construção):** todo o ajuste é condicionado a `IS_WIN`. No macOS `IS_WIN` é `false` → `shell: false` (o default de antes), sem aspas e sem alteração de comando/args; a `q()` devolve a string intacta fora do Windows. O caminho de código no Mac é **idêntico** ao anterior — `.dmg` e `npm start Apple` seguem iguais.

**Validação:**
- **Windows:** `npm run dist Windows` roda de ponta a ponta (check-env → `vite build` → `electron-builder --win`) e **gera o `KampekiFinance-Setup-1.5.4.exe`** (87,4 MB, 21/07 12:09). `node --check` OK nos dois scripts.
- **Ressalva benigna:** aparece um aviso `DEP0190` ("passing args … with shell option true") — inofensivo aqui, pois os argumentos são **constantes internas** (`--win`, `--prefix ../frontend run build`), não entrada de usuário; não afeta o build.
- `npm start Windows` **não** foi exercitado no ambiente headless (abre a janela do Electron), mas recebe a mesma correção do `dist` e o frontend é buildado no fluxo.

**Changelog técnico — correção Windows (por arquivo, tudo em `desktop/`)**

| Arquivo | O que mudou |
|---|---|
| `scripts/dist.js` | `IS_WIN` + helper `q()` (cita tokens com espaço no Windows); `run()` passa `shell: IS_WIN` e cita `cmd`/`args`. |
| `scripts/start.js` | Mesmo `IS_WIN`/`q()` no `run()`; a abertura direta do Electron (`spawnSync`) também passa `shell: IS_WIN` e cita o binário. |

---

## Atualizações — 25/07/2026 — versão 1.6.0 (em preparação) — Auto-update + build na nuvem (CI/CD)

> Virada de **entrega**: o app deixa de ser gerado e instalado à mão a cada versão. Agora os instaladores (Windows **e** macOS) são **buildados na nuvem** (GitHub Actions) e **publicados no GitHub Releases**, de onde os clientes se **atualizam sozinhos**. Objetivo do gestor: melhorar a entrega ao cliente e poder gerar os executáveis **sem depender de máquina local** (em especial, sem possuir um Mac). **Sem mudança no app** (backend/frontend intactos) — tudo na camada `desktop/` + CI + modelo de distribuição de segredos.

### Contexto e as três verdades que guiaram o desenho
1. **Windows atualiza sozinho, mesmo sem assinatura** — auto-update via `electron-updater` (que já era dependência e estava **dormente** no `main.js`) funciona sem certificado.
2. **macOS só auto-atualiza se for assinado** (certificado Apple pago). Como a decisão foi **custo zero**, no Mac a atualização vira **semiautomática**: o app **detecta** a versão nova e mostra um aviso com link para baixar o `.dmg` (instala por cima). O `.dmg` **continua sendo gerado na nuvem**, de graça.
3. **`.dmg` só se builda em macOS** — logo, gerar Mac sem ter um Mac exige um **runner `macos-latest`** na nuvem. O `.exe` pode ser buildado em qualquer lugar.

### Modelo de segredos — o `.env` sai do instalador (Nível 2)
Antes, o `build/.env` (chave da Service Account + senha admin + JWT) era **empacotado em texto puro** no instalador (`extraResources`). Isso impedia distribuir o instalador abertamente (auto-update num feed público vazaria os segredos) e obrigava o CI a ter os segredos.

**Agora:** o instalador **não empacota mais o `.env`**. O cliente recebe o `.env` **uma vez** e o deposita na pasta de configuração do app (`userData`), que **sobrevive às atualizações** (a pasta de instalação é substituída a cada update; `userData` não). Consequências:
- O instalador vira **seguro para distribuir publicamente** → GitHub Releases + auto-update ficam triviais.
- O **CI não precisa de nenhum segredo** — o único token é o `GITHUB_TOKEN` que o Actions fornece sozinho.
- `main.js`: novo `clientEnvFile()` (`userData/.env`, com override `KAMPEKI_ENV_FILE`); no app empacotado, se o `.env` faltar, um **diálogo** mostra o caminho exato e abre a pasta ("Abrir a pasta"), encerrando em vez de subir pela metade.

### 🔴 Achado de segurança crítico — chave real versionada em `backend/.env.example`
Durante o estudo, descobriu-se que **`KampekiDash/backend/.env.example` estava versionado com credenciais REAIS** (não placeholders): a `private_key` completa da Service Account, o `GOOGLE_SHEET_ID` real e a senha admin — presente no histórico desde o `first commit` (`844b883`) e no `c9db1d4`. Com o repositório **tornado público** (decisão desta sessão), a chave ficou **exposta publicamente**.
- **Correção de código (feita):** `backend/.env.example` reescrito **só com placeholders**.
- **Ação obrigatória do gestor (fora do código):** **rotacionar a chave** no Google Cloud (excluir a `private_key_id` `806c084d…`, gerar nova), **trocar `ADMIN_PASSWORD` e `JWT_SECRET`**. Como os valores já estão no histórico público, rotacionar é o que de fato neutraliza o vazamento (a faxina de histórico é opcional/bônus). **Enquanto não rotacionar, a chave antiga segue válida e exposta.**

### CI/CD — GitHub Actions (`.github/workflows/release.yml`)
- Dispara em **tag `v*`** (push) ou pelo botão **"Run workflow"**.
- **Matriz** `windows-latest` + `macos-latest`: em cada um, instala deps (frontend/backend/desktop), builda o frontend (vite), e roda `electron-builder --win`/`--mac --publish always`.
- **Guard de versão:** em release por tag, um passo confere que a tag (`vX.Y.Z`) bate com a `version` do `desktop/package.json` (o electron-builder nomeia o Release por essa versão) — aborta se divergirem.
- `permissions: contents: write` + `GH_TOKEN: secrets.GITHUB_TOKEN` (automático) para publicar. `CSC_IDENTITY_AUTO_DISCOVERY: false` no Mac (app não assinado, sem procurar certificado).

### `build.publish` = GitHub Releases
`desktop/package.json` ganhou `build.publish: [{ provider: github, owner: Renanmp14, repo: _KampekiDev }]`. Isso faz o electron-builder gerar o `app-update.yml` (embutido no app, lido pelo `electron-updater` no Windows) e o `latest.yml` (manifesto), e publicar os artefatos no Release da versão.

### Changelog técnico — 25/07/2026 (por arquivo)
| Arquivo | O que mudou |
|---|---|
| `desktop/package.json` | `version` → **1.6.0**; novo `build.publish` (github); **removido** o `build/.env` do `extraResources` (segredo sai do pacote); `files` exclui `GUIA-CLIENTE.md`. |
| `desktop/main.js` | Novo `clientEnvFile()` (`.env` em `userData`, override `KAMPEKI_ENV_FILE`); `resourcePaths()` empacotado lê o `.env` do cliente, não do pacote; diálogo "configuração ausente" (abre a pasta); `setupAutoUpdate()` reescrito — Windows via `electron-updater` (app-update.yml), macOS via `checkMacUpdate()` (checa GitHub API + aviso com link); helper `versaoMaisNova()`. |
| `desktop/scripts/dist.js` | Removido o passo `check-env` do pipeline (o instalador não empacota mais segredos). |
| `desktop/check-env.js` | Mantido; deixou de ser gate do build — agora só um validador manual do `build/.env` em dev (`npm run check-env`). |
| `backend/.env.example` | Reescrito **só com placeholders** (removidas as credenciais reais que estavam versionadas). |
| `desktop/build/.env.example` | **Novo** — modelo do `.env` (dev e cliente), com os caminhos de `userData` por SO. |
| `desktop/GUIA-CLIENTE.md` | **Novo** — guia de instalação e atualização para o cliente (Windows automático; macOS por 1 clique; onde colocar o `.env`). |
| `.github/workflows/release.yml` | **Novo** — build+publish na nuvem (Windows + macOS) no GitHub Releases. |

### Validação
- `node --check` OK em `main.js`, `scripts/dist.js`, `check-env.js`.
- **Build real do Windows** (`electron-builder --win --publish never`) gerou `KampekiFinance-Setup-1.6.0.exe` + `latest.yml` + `app-update.yml` (owner/repo corretos).
- **Conferido que nenhum segredo real vazou** para o pacote: `.env` ausente em `resources/`; busca pelo fragmento único da chave privada, pelo e-mail da Service Account e pelo `GOOGLE_SHEET_ID` real em `dist/win-unpacked` — **tudo vazio**.
- **Não exercitado localmente:** o build do **macOS** (exige runner mac — será validado no primeiro run do Actions) e o ciclo de auto-update ponta a ponta (exige um Release publicado).

### Transição (primeira vez) e pendências
- **Primeira troca é manual:** o app instalado hoje tem o updater dormente e lê o `.env` embutido; ele **não** se auto-atualiza para a 1.6.0. O cliente instala a **1.6.0 manualmente uma vez** e, **antes**, deposita o `.env` na pasta de `userData` (o app mostra o caminho). Do 1.6.0 em diante, o Windows atualiza sozinho.
- **Pendências:** (1) **rotacionar a chave/senha/JWT** (crítico, ver acima); (2) primeiro release de fato (`git push` da tag `v1.6.0`) e validação do build macOS no Actions; (3) enviar ao cliente o instalador + `.env` da 1.6.0. Herdada: aperto do CORS (desde a 1.5.2).

### Guia operacional — como publicar uma versão (release)

> Também disponível como arquivo próprio: `GUIA-PUBLICACAO.md` (raiz do repo). O guia do **cliente** (instalar/atualizar) é `KampekiDash/desktop/GUIA-CLIENTE.md`.

**Pré-requisitos (uma vez):** repo público; chave da Service Account rotacionada + senha admin/`JWT_SECRET` trocados; `desktop/build/.env` local preenchido com as credenciais atuais. **Nenhum segredo é necessário no GitHub** — o instalador não empacota o `.env` e o upload usa o `GITHUB_TOKEN` automático do Actions.

**Regra de ouro:** a `version` do `desktop/package.json` e a tag têm de ser iguais (versão `1.6.1` → tag `v1.6.1`). O workflow aborta de propósito se divergirem.

**Passo a passo:**
1. **Suba a versão** em `KampekiDash/desktop/package.json` (campo `version`). Semver: correção → `1.6.1`; recurso → `1.7.0`; mudança grande → `2.0.0`.
2. **Commit:** `git add KampekiDash/desktop/package.json && git commit -m "desktop 1.6.1"`.
3. **Push do código:** `git push origin main`.
4. **Crie a tag:** `git tag -a v1.6.1 -m "Kampeki Finance 1.6.1"` (`-a` = tag anotada).
5. **Publique a tag (DISPARA o build):** `git push origin v1.6.1`. Saída esperada: `* [new tag] v1.6.1 -> v1.6.1`.
6. **Acompanhe:** GitHub → **Actions** → workflow "Release Kampeki Finance" → esperar os jobs `windows-latest` e `macos-latest` ficarem verdes (~5–10 min).
7. **Publique o Release:** o build cria um **rascunho (draft)**. Em **Releases**, conferir os arquivos (`.exe`, `.dmg`, `latest.yml`, `latest-mac.yml`) e clicar **"Publish release"**. ⚠️ Só um Release **publicado** faz os clientes atualizarem (o updater ignora rascunhos); **não apagar** os `latest*.yml`.

**Atalho sem terminal:** Actions → Release Kampeki Finance → **Run workflow** (usa a versão do `package.json`).

**Desfazer uma tag errada (antes de publicar):** `git tag -d v1.6.1` (local) + `git push origin :v1.6.1` (remoto).

**Bloco copiar/colar** (trocando `X.Y.Z`):
```bash
# editar KampekiDash/desktop/package.json -> "version": "X.Y.Z"
git add KampekiDash/desktop/package.json
git commit -m "desktop X.Y.Z"
git push origin main
git tag -a vX.Y.Z -m "Kampeki Finance X.Y.Z"
git push origin vX.Y.Z
```

### Mapa do projeto — onde fica cada informação

Raiz do repositório: `_KampekiDev/` (público no GitHub: `Renanmp14/_KampekiDev`).

| Local | O que guarda |
|---|---|
| `KAMPEKI_APP_BRIEF.md` | **Documento mestre** — histórico de decisões, regras de negócio, changelog de cada versão (este arquivo). |
| `GUIA-PUBLICACAO.md` | Guia de publicação (release). |
| `.github/workflows/release.yml` | Pipeline de build na nuvem (GitHub Actions) — builda e publica os instaladores. |
| `README.md`, `docs/`, PDFs, `.xlsx`, manuais | Documentação, guias e planilhas-modelo de importação. |
| `KampekiDash/backend/` | **API** (Node + Express): lógica de negócio, rotas, integração com o Google Sheets. |
| `KampekiDash/backend/.env` | Credenciais **reais** para dev (ignorado pelo git). |
| `KampekiDash/backend/.env.example` | Modelo do `.env` (placeholders — versionado). |
| `KampekiDash/frontend/` | **Interface** (React + Vite): telas, dashboards, componentes. |
| `KampekiDash/desktop/` | Empacotamento **Electron** (app de mesa). |
| `KampekiDash/desktop/package.json` | **A VERSÃO do app** (campo `version` — a tag espelha isto) + config do electron-builder e do `publish` (GitHub Releases). |
| `KampekiDash/desktop/main.js` | Processo principal do Electron: sobe o backend, abre a janela, faz o **auto-update**. |
| `KampekiDash/desktop/build/` | Ícones (`.ico`/`.icns`/`.png`) e o `.env` de **dev** (`build/.env`, ignorado). |
| `KampekiDash/desktop/build/.env.example` | Modelo do `.env` (placeholders — versionado). |
| `KampekiDash/desktop/GUIA-CLIENTE.md` | Guia de instalação/atualização **para o cliente**. |
| `KampekiDash/desktop/dist/` | Saída dos builds locais (ignorado). |
| **GitHub Releases** (fora do repo) | Instaladores publicados (`.exe`, `.dmg`) + manifestos de update (`latest.yml`, `latest-mac.yml`). De onde os clientes baixam/atualizam. |
| **Máquina do cliente** — `userData/.env` | O `.env` depositado uma vez. Windows: `%APPDATA%\Kampeki Finance\.env`; macOS: `~/Library/Application Support/Kampeki Finance/.env`. Sobrevive às atualizações. |
| `GUIA-SERVIDOR-WEB.html` | *(add. 26/07)* **Manual do servidor web** — ficha técnica, etapas do deploy, rotina de atualização, comandos e troubleshooting. |
| `GUIA-DEPLOY-ORACLE.md` | *(add. 26/07)* Roteiro passo a passo do deploy na Oracle Cloud (14 fases). |
| **VM Oracle** (fora do repo) | *(add. 26/07)* A **versão web** em produção — `https://kampeki.duckdns.org`. Node+pm2 e Caddy; `backend/.env` e `frontend/dist` vivem só nela (fora do git). |
| **Google Sheets** | O **banco de dados** do app (Fornecedor, Tag, Itens, Custos, Folha). |
| **Google Cloud** (IAM / Service Account) | A chave que autentica o app no Sheets — onde a chave é **rotacionada**. |

---

## Atualizações — 25/07/2026 — versão 1.6.1 (em preparação) — Configurações + verificação manual de update; e o muro do macOS não assinado

> Sessão que estende a 1.6.0: nasce a aba **Configurações** com verificação manual de atualização, e prepara-se a **notarização do macOS** (dormente). Mas o assunto que **não fechou** foi o **bloqueio do macOS em app não assinado** — documentado abaixo em detalhe para retomar. **Nada foi commitado nem a versão subida** (o gestor faz o release); as mudanças estão no working tree.

### Aba Configurações + botão "Verificar atualizações" (com o app aberto)
Nova seção **Sistema → Configurações** na sidebar. Botão **"🔄 Verificar atualizações"** que procura versão nova na hora (a checagem automática só roda na abertura):
- **Windows:** acha → baixa → oferece **"Reiniciar e atualizar agora"** (cancelável; se cancelar, instala ao fechar o app).
- **macOS:** acha → mostra a versão e botão **Baixar** (link do `.dmg`).
- Sem update: **"Você já está na versão mais recente"**. Em dev: desativado.
- **Arquitetura:** como o front (React/renderer) não tinha ponte com o processo principal (decisão de 16/07 de não usar preload), criou-se um **`preload.js` mínimo** que expõe só `window.kampekiUpdater` (`verificar`/`aplicar`) via `contextBridge` — sem `fs`/rede. `main.js` ganhou os handlers IPC `updates:check`/`updates:apply` (Windows via `electron-updater`; macOS via GitHub API), reusando a lógica da 1.6.0.

### Notarização do macOS — PREPARADA e DORMENTE
Tudo pronto para assinar/notarizar quando o gestor quiser; **enquanto não houver secrets, sai ad-hoc como hoje** (nenhuma mudança de comportamento):
- `desktop/package.json`: **removido `identity: null`** (agora a assinatura é decidida por secret).
- `.github/workflows/release.yml`: passo condicional — **Windows** normal; **macOS sem `MAC_CSC_LINK` → ad-hoc** (`--config.mac.identity=null`); **macOS com certificado → assina + notariza** (usa `entitlements` + `hardenedRuntime`). Secrets wireados e inertes.
- `desktop/build/entitlements.mac.plist` (**novo**) — usado só no build assinado.
- `desktop/scripts/dist.js`: mantém o build **local** do Mac ad-hoc quando não há `CSC_LINK` (senão sairia sem assinatura, que não abre no Apple Silicon).
- **`desktop/NOTARIZACAO.md`** (**novo**) — passo a passo: conta Apple Developer (US$ 99/ano), certificado Developer ID → `.p12` → base64, senha de app, Team ID, e os **5 secrets** do GitHub (`MAC_CSC_LINK`, `MAC_CSC_KEY_PASSWORD`, `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID`). Cadastrou os 5 → próximo build sai notarizado, sem tocar em código.

### 🔴 O muro do macOS não assinado — status (ONDE PARAMOS)

**Sintoma:** ao instalar o `.dmg` no Mac, o macOS mostra **"Malware Bloqueado e Movido para o Lixo — O app Kampeki Finance.app não foi aberto porque contém malware."** e joga o app no Lixo. **Não** é a tela do Gatekeeper "desenvolvedor não identificado" (essa teria "Abrir Mesmo Assim") — é o **XProtect**, o antivírus do próprio macOS. É **falso positivo** (app Electron não assinado), mas o macOS não deixa abrir.

**O que foi tentado (em ordem):**
1. `xattr -cr` / `sudo xattr -rd com.apple.quarantine` — remover a quarentena. Sozinho **não** resolve.
2. `sudo codesign --force --deep --sign -` — re-assinatura **ad-hoc** local. `spctl` segue `rejected` (não notarizado).
3. Empacotado no helper **`ReleaseNotes/Liberar-Kampeki-Mac.command`** (dequarantine + re-sign + open).
4. **"Abrir Mesmo Assim"** em Ajustes → Privacidade e Segurança: **não aparece** (XProtect não oferece essa opção).
5. `spctl --master-disable`: **não** ajuda (controla o Gatekeeper, não o XProtect).

**Resultado (o dado decisivo):**
- **No Mac do desenvolvedor** (`renanpereira@PC-MAC-RENAN`): o ad-hoc re-sign + dequarantine **FUNCIONOU** — o app abriu e rodou.
- **No Mac do cliente** (`nataliavolpato`, macOS Sequoia, FileVault on): **FALHOU** — mesmo com o `.command` rodando com **sucesso** (logs OK), o XProtect re-escaneou na abertura, re-flagou como malware e **jogou no Lixo de novo**.
- **Conclusão:** a re-assinatura ad-hoc **não vence o XProtect** (veredito por **conteúdo**, não por assinatura). O contorno grátis é **não confiável entre máquinas** — funciona em umas, não em outras, e piora a cada macOS mais novo.
- **Atrito extra do helper:** o `.command` **perde o bit de executável** ao passar por Windows/download → precisa `chmod +x` (ou ser zipado num Mac para preservar o bit). Mais um passo de Terminal, o que anula o "1 clique" para um cliente não técnico.

**Última tentativa grátis pendente (não confirmada):** rodar o binário direto (`"/Applications/Kampeki Finance.app/Contents/MacOS/Kampeki Finance"`), que às vezes escapa da checagem de abertura. Se falhar, o caminho grátis está **esgotado** nessa máquina.

### DECISÃO EM ABERTO (o que falta o gestor escolher)
Sem notarização, **não roda** num Mac que o XProtect bloqueia — comprovado num Mac de cliente real. Dois caminhos:
- **A) Notarização Apple (US$ 99/ano)** — fim definitivo; instala/atualiza limpo em qualquer Mac. **Tudo pronto** (`NOTARIZACAO.md` + workflow dormente); falta só o gestor abrir a conta e plugar os 5 secrets. **Recomendado** (há cliente no Mac).
- **B) Versão web para o Mac** — o app já é web por dentro; hospedar e o cliente do Mac abre um **link no navegador** (sem instalar, sem Gatekeeper/XProtect). Windows segue com o desktop. Elimina o problema de raiz; custo = montar a **hospedagem** (backend na nuvem com as credenciais — reabre a discussão de segredos do "Nível 3").

> **Estado:** aguardando o gestor decidir A ou B. O Windows **não** é afetado por nada disso (auto-update funciona; SmartScreen só avisa na 1ª instalação).

### Changelog técnico — 25/07/2026 (1.6.1, por arquivo)
| Arquivo | O que mudou |
|---|---|
| `desktop/preload.js` | **Novo** — ponte `window.kampekiUpdater` (`verificar`/`aplicar`) via contextBridge. |
| `desktop/main.js` | Preload na janela; handlers IPC `updates:check`/`updates:apply`; `fetchLatestRelease`, `verificarWindows`, `verificarMac`; `checkMacUpdate` refatorado. |
| `desktop/package.json` | Removido `mac.identity: null` (assinatura por secret); `!NOTARIZACAO.md` no `files`. |
| `.github/workflows/release.yml` | Passo de empacotamento **condicional** (win / mac ad-hoc / mac assinado+notarizado); 5 secrets de assinatura wireados (inertes). |
| `desktop/scripts/dist.js` | Build local do Mac força ad-hoc quando não há `CSC_LINK`. |
| `desktop/build/entitlements.mac.plist` | **Novo** — entitlements p/ hardened runtime (build assinado). |
| `desktop/NOTARIZACAO.md` | **Novo** — como ativar assinatura+notarização (5 secrets). |
| `frontend/src/pages/Configuracoes.jsx` | **Novo** — aba Configurações com "Verificar atualizações". |
| `frontend/src/App.jsx`, `components/Layout.jsx` | Rota `/configuracoes` + seção "Sistema" na sidebar. |
| `ReleaseNotes/Liberar-Kampeki-Mac.command` | **Novo** — helper de liberação do Mac (paliativo; ver limites acima). |
| `ReleaseNotes/ReleaseNotes_1.6.1_Kampeki_Finance.html` | **Novo** — notas da 1.6.1 (modelo de update, passo a passo Win/Mac, onde fica o `.env`). |

### Validação
- `node --check` (main.js, preload.js, dist.js), `vite build` (1265 módulos), workflow **YAML válido** (js-yaml), `package.json` válido. Build **Windows** da 1.6.0 conferido (sem segredos no pacote, `latest.yml`/`app-update.yml` corretos).
- **Não testável aqui:** build do **macOS** (exige Mac/CI) — validar o ad-hoc local com `npm run dist Apple`; o assinado só com a conta Apple.

### Pendências
- **Decidir A (notarizar) ou B (web) para o Mac** — bloqueador do cliente do Mac.
- Subir `desktop/package.json` → **1.6.1**, commit e release (gestor).
- Reorganização feita pelo gestor: docs/PDFs/manuais movidos para `KampekiDash/ReleaseNotes/` — **atenção:** repo é público, então o **PDF da marca (24 MB)** e manuais ali ficam visíveis; tirar da pasta o que não deve ser público antes do commit.
- Herdadas: rotação da chave (crítico), aperto do CORS.

---

## Atualizações — 25/07/2026 — DECISÃO do Mac: partir para a versão web (Opção B) via Oracle Cloud

> Registro do ponto em que paramos: a 1.6.1 saiu, o **auto-update do Windows foi validado ponta a ponta** (release publicado → cliente atualizou sozinho ✓). O que resta é **só o Mac**, e a decisão sobre ele foi tomada: **seguir com a Opção B (versão web)**, em vez de notarizar.

### A escolha
- **Contexto:** no Mac do cliente (`nataliavolpato`, Sequoia), o XProtect bloqueia o app não assinado como "malware" e o contorno ad-hoc **não vence** (comprovado). Sem notarização (US$ 99/ano) não roda. As saídas eram **A) notarizar** ou **B) web**.
- **Decisão:** testar a **Opção B — versão web** (o app já é web por dentro; o cliente do Mac abriria uma **URL no navegador**, sem instalar nada, sem Gatekeeper/XProtect). O Windows **continua** no app desktop (auto-update funcionando).
- **Onde hospedar — avaliado:**
  - *Google Cloud Run* (grátis na escala do app, mesmo ecossistema do Google, aguenta importações longas) — porém tem **cold start** (~15–30s na 1ª abertura ociosa).
  - *Render free* (simples, mas hiberna/cold start).
  - **Oracle Cloud "Always Free" — ESCOLHIDO:** VM real 24/7, **grátis para sempre e sem cold start**. Custo: setup mais técnico. O gestor topou o setup em troca do "sempre ligado + grátis".

### O que temos que fazer (roteiro do deploy na Oracle)
Divisão: **gestor** faz a conta/VM/SSH; **assistente** prepara código, scripts e configs e guia comando a comando.

1. **Gestor:** criar conta Oracle Cloud (cartão só p/ verificação; Always Free não cobra) → provisionar a **VM Always Free** → anotar o **IP público**.
   - VM: tentar **ARM Ampere** (4 núcleos/24GB, mais forte); se der "out of capacity", cair p/ **AMD micro** (1GB, sempre disponível — suficiente p/ este app).
2. **Endereço/HTTPS:** apontar um domínio pro IP (HTTPS não sai em IP puro). Opções: **domínio próprio** (~US$10/ano) **ou** subdomínio grátis **DuckDNS** (ex.: `kampeki.duckdns.org`).
3. **Assistente prepara / gestor roda (via SSH):**
   - Mudança de código: backend passar a escutar em **`0.0.0.0:$PORT`** (hoje é `127.0.0.1`, que o host não alcança).
   - Instalar **Node + pm2** (mantém o app vivo e no boot) + **Caddy** (proxy reverso com **HTTPS automático grátis**).
   - Subir os segredos como `.env` na VM (usar a **chave rotacionada**).
4. **Testar:** abrir a URL no navegador do Mac.

### Pega-ratão da Oracle (já mapeados)
- **Firewall duplo:** liberar 80/443 **no painel da Oracle E no firewall do SO** da VM (erro nº 1 de quem começa).
- **Capacidade ARM** pode faltar → plano B AMD micro.
- **HTTPS exige domínio** → DuckDNS grátis se não houver domínio.

### Perguntas em aberto (aguardando o gestor, para retomar)
1. **Domínio próprio ou DuckDNS grátis?**
2. **VM ARM (tento primeiro) com AMD micro de plano B?** (recomendado)
3. O assistente pode **adiantar o código** (bind `0.0.0.0` + configs de Caddy/pm2) enquanto a VM não existe — **pendente de OK**.

### Segurança (obrigatório quando a web for definitiva)
Na web o **login fica público** na internet → endurecer: **limite de tentativas no login**, **apertar o CORS**, **senha admin forte**, e HTTPS (o Caddy resolve). Usar sempre a **chave rotacionada** no `.env`.

> **Retomar daqui:** o gestor saiu para criar a conta/VM. Próximo passo ao voltar: responder as 3 perguntas acima; então o assistente adianta o código e guia o deploy na VM.

---

## Atualizações — 26/07/2026 — **A VERSÃO WEB ESTÁ NO AR** (deploy na Oracle Cloud)

> A Opção B saiu do papel na mesma sessão em que foi retomada. O app está acessível em
> **<https://kampeki.duckdns.org>** com HTTPS válido, dados reais do Google Sheets, e o **muro do macOS
> deixou de existir**: a cliente do Mac abre uma URL no navegador, sem instalador, sem Gatekeeper, sem
> XProtect. O **Windows continua no app desktop** com auto-update — os dois caminhos coexistem sobre o
> mesmo código e a mesma planilha.
>
> **Documentação operacional completa:** `GUIA-SERVIDOR-WEB.html` (novo, na raiz) — manual do servidor com
> ficha técnica, as 13 etapas de construção, rotina de atualização, comandos do dia a dia e catálogo de
> problemas. Esta seção do brief registra as **decisões e os achados**; o *como fazer* está lá.

### As 3 perguntas em aberto de 25/07 — respondidas

| Pergunta | Resposta |
|---|---|
| Domínio próprio ou DuckDNS grátis? | **DuckDNS** — `kampeki.duckdns.org`. Grátis, 2 minutos, sem cartão. Migrar para domínio próprio depois é **uma linha** no `Caddyfile` (o Caddy reemite o certificado sozinho); não valia travar o deploy numa compra. |
| VM ARM com AMD micro de plano B? | **Caiu no plano B.** O ARM `A1.Flex` foi recusado com *"Out of capacity… in availability domain AD-1"*. Detalhe que fecha a porta da sugestão da Oracle: **São Paulo tem um único Availability Domain**, então "tente outro AD" não se aplica. Ficou o **AMD `VM.Standard.E2.1.Micro`** (1 OCPU, 1 GB), que praticamente nunca falta. |
| Adiantar o código antes da VM existir? | **Não foi necessário** — ver a correção de plano abaixo. |

### Correção de plano — o bind `0.0.0.0` **não** era necessário (e seria pior)

**Antes (plano de 25/07):** listava como mudança de código obrigatória "backend passar a escutar em
`0.0.0.0:$PORT` (hoje é `127.0.0.1`, que o host não alcança)".

**Agora:** **mantido `127.0.0.1`.** O Caddy roda **na mesma VM**, então alcança o Node em `127.0.0.1:3001`
sem qualquer mudança. Manter o bind local é **melhor**: a porta 3001 fica inacessível da internet, e o único
ponto de entrada é o Caddy (com HTTPS). Expor `0.0.0.0` teria aberto o Express cru ao mundo sem ganho algum.

**Consequência:** o deploy da web exigiu **zero mudança de código de aplicação**. O backend já servia o
`frontend/dist` na mesma origem (`app.js`, bloco "Frontend estático") e o front já chamava `/api` em URL
relativa — o app **já estava pronto para web** desde antes.

### O que subiu (produção)

| Camada | Decisão |
|---|---|
| **VM** | Oracle Always Free, AMD `E2.1.Micro` (1 OCPU / 1 GB), Ubuntu 24.04.4, Brazil East (São Paulo), IP `163.176.35.169` |
| **Swap** | 2 GB em `/swapfile` — **obrigatório** com 1 GB de RAM (sem isso, `npm install`/build morrem por falta de memória) |
| **Runtime** | Node 22.23.1 (NodeSource), pm2 7.0.3, git 2.43.0 |
| **Processo** | pm2 `kampeki`, habilitado no systemd → volta sozinho após reboot |
| **Proxy/HTTPS** | Caddy 2.11.4 — certificado Let's Encrypt automático, renovação automática, redirect 308 de `http://`. Caddyfile de **3 linhas** |
| **DNS** | DuckDNS |
| **Frontend** | Buildado **no Windows** e enviado por `scp` — o `vite build` (1265 módulos) não cabe confortavelmente em 1 GB |
| **Segredos** | `.env` em `backend/.env` (permissão `600`), enviado por **pipe direto** para a VM — nunca gravado em disco na máquina de dev |
| **Firewall** | Portas 80/443 liberadas **nos dois** (Security List da Oracle **e** iptables do Ubuntu) |

### 🔴 Achado — o pm2 **não** sobe este app com `pm2 start src/app.js`

**Sintoma:** `pm2 status` mostrava `online` consumindo 123 MB, **sem uma única linha de log** e com a porta
3001 **fechada**. Nada de erro, nada de restart. Rodar `node src/app.js` na mão funcionava perfeitamente.

**Causa (comprovada rodando em primeiro plano, não deduzida):** o guarda no fim de `backend/src/app.js`:

```js
const invokedDirectly = process.argv[1]
  && pathToFileURL(process.argv[1]).href === import.meta.url;
if (invokedDirectly) startServer();
```

Esse guarda existe para o **Electron** poder `import`ar o `startServer` sem subir um servidor duplicado. Mas
o pm2, em modo *fork*, **importa** o script a partir do wrapper dele (`ProcessContainerFork.js`) — então
`process.argv[1]` aponta para o wrapper, a comparação dá `false` e **`startServer()` nunca é chamado**. O
módulo carrega, o container do pm2 mantém o processo vivo, e o servidor simplesmente não existe.

**Correção (sem tocar no código):** fazer o pm2 executar o `npm start`, aí quem roda o script é o `node` de
verdade e `process.argv[1]` volta a ser o `app.js`:

```bash
cd ~/_KampekiDev/KampekiDash/backend
pm2 start npm --name kampeki -- start
```

> **Vale para qualquer gerenciador de processos que importe o módulo em vez de executá-lo** (não é uma
> peculiaridade do pm2). Registrado aqui porque o sintoma — "online, sem log, porta fechada" — não sugere
> a causa de forma alguma.

### Versão exibida no app — a web mostrava `1.0.0`

**Antes:** `resolveVersion()` em `app.js` usava `APP_VERSION` (injetada pelo Electron em
`desktop/main.js:87`) e, na falta dela, caía no `backend/package.json` — que está em **`1.0.0` desde o
primeiro commit** e nunca foi versionado junto do app. Resultado: desktop mostrava `1.6.1`, web mostrava
`1.0.0`.

**Agora:** a cadeia de resolução passou a ser **`APP_VERSION` → `desktop/package.json` →
`backend/package.json` → `'dev'`**. O `desktop/package.json` já era a fonte única da versão do app (é o que
a tag do release espelha), então a **web passa a acompanhar o desktop automaticamente** a cada `git pull` —
sem passo manual por release. O caminho do Electron fica **idêntico** (o `APP_VERSION` tem precedência;
verificado com `APP_VERSION=9.9.9-teste`).

> **Nota:** rebuildar o frontend **não** resolveria — a versão nunca esteve no bundle do React. O
> `VersionBadge.jsx` sempre consultou `GET /api/version`.

### 🟢 Segurança — a chave vazada foi **confirmada revogada**

A pendência crítica aberta em 25/07 (chave real da Service Account versionada em `backend/.env.example`, com
o repo tornado público) está **resolvida**, e com **evidência**, não com suposição:

- A chave em produção é a **rotacionada** (`private_key_id 416a93e9…`), conferida antes de subir — o script
  que monta o `.env` **aborta** se detectar a `806c084d…`.
- Ao testar o backend na máquina de dev, o Google respondeu **`invalid_grant: Invalid JWT Signature`** para
  a chave do `.env` **local** — ou seja, a `806c084d…` foi de fato **apagada no Google Cloud**. É o que
  neutraliza o vazamento (o histórico público do repo agora carrega uma chave morta).
- `ADMIN_PASSWORD` e `JWT_SECRET` também foram trocados (senha aleatória de 24 caracteres, JWT de 96).

> **Efeito colateral a corrigir:** o `KampekiDash/backend/.env` **local (dev)** continua com a chave morta —
> `npm run dev` sobe mas não lê a planilha. Basta substituir o `GOOGLE_CREDENTIALS_JSON` pelo JSON novo.

### Rotina de atualização da web — **dois destinos independentes**

O ponto que mais gera erro operacional daqui em diante: **publicar um release não atualiza o servidor web**,
e **atualizar o servidor não atualiza o desktop**. São dois destinos a partir do mesmo commit.

```
CÓDIGO ALTERADO
   ├── tag vX.Y.Z → GitHub Actions → Releases → desktop se auto-atualiza (Windows)
   └── git push → na VM: git pull + pm2 restart      (backend)
       npm run build (no Windows) + scp dist/        (frontend)
```

- **Mexeu no backend:** `git push` → na VM `git pull` + `pm2 restart kampeki`.
- **Mexeu no frontend:** `npm run build` no Windows + `scp -r dist` para
  `…/KampekiDash/frontend/` (o destino termina em `/frontend/`, **não** em `/frontend/dist`).
- `git pull` **não** atropela o `dist` enviado nem o `.env`: ambos estão no `.gitignore`.

### Documentação nova

| Arquivo | O que é |
|---|---|
| `GUIA-SERVIDOR-WEB.html` | **Manual do servidor** — ficha técnica completa, as 13 etapas do deploy, acesso SSH, `.env`, DNS, Caddy, rotina de atualização, comandos do dia a dia, 8 problemas com sintoma → causa → solução, e anexo com todos os comandos na ordem. Autocontido (abre offline), com botão de copiar em cada comando. |
| `GUIA-DEPLOY-ORACLE.md` | O roteiro passo a passo usado **durante** o deploy (14 fases), preservado com as notas de campo (capacidade do ARM, atalho de build local). |

### Changelog técnico — 26/07/2026 (por arquivo)

| Arquivo | O que mudou |
|---|---|
| `backend/src/app.js` | `resolveVersion()` reescrita: cadeia `APP_VERSION` → `desktop/package.json` → `backend/package.json` → `'dev'`; novo helper `lerVersaoDe(...partes)`. Unifica a versão exibida na web com a do desktop. **Única mudança de código do deploy.** |
| `frontend/package.json` | `version` `1.0.0` → `1.6.1` (cosmético — nada no app lê este campo; alinha por consistência). |
| `GUIA-SERVIDOR-WEB.html` | **Novo** — manual do servidor web (ver acima). |
| `GUIA-DEPLOY-ORACLE.md` | **Novo** — roteiro do deploy na Oracle. |
| *(servidor, fora do repo)* | `backend/.env` na VM (`600`); `/etc/caddy/Caddyfile`; `/swapfile` + entrada no `/etc/fstab`; regras iptables + `netfilter-persistent`; serviços `pm2-ubuntu` e `caddy` habilitados no systemd. |

### Validação

- **Ponta a ponta pela URL pública**, de fora da VM: `/` → **HTTP 200**; `/api/health` → `{"ok":true}`;
  `/api/version` → **`{"version":"1.6.1"}`**; `http://` → **308** para `https://`; certificado
  **Let's Encrypt válido** (`ssl_verify_result 0`), emitido 26/07, expira 24/10/2026.
- **Login real** pela URL pública: token JWT de 195 caracteres devolvido.
- **Dados reais atravessando a web** (com o token, contra o Sheets):
  **7.675 custos · 3.420 itens · 773 fornecedores · 540 folhas · 22 tags**.
- **Resolução de versão** exercitada nos dois modos: sem `APP_VERSION` → `1.6.1` (lida do desktop);
  com `APP_VERSION=9.9.9-teste` → `9.9.9-teste` (caminho do Electron intacto).
- **Persistência:** `pm2-ubuntu` e `caddy` **enabled** no systemd; `pm2 save` executado; swap ativo
  (`/etc/fstab`); regras de firewall salvas (`netfilter-persistent`).
- **Segredos fora do pacote:** `.env` com permissão `600`, 13 linhas / 2.664 bytes (JSON em uma linha só).
- **Não exercitado:** reboot completo da VM (a configuração está feita, mas o religamento automático não foi
  testado na prática); comportamento sob carga simultânea de vários usuários.

### Pendências em aberto

- 🔴 **Rate limit no login** — `POST /api/auth/login` está na internet **aceitando tentativas ilimitadas de
  senha**. No desktop era aceitável (rodava só na máquina do usuário); na web **não é**. Mudança de código,
  **não aplicada**.
- 🔴 **Apertar o CORS** — `app.js` ainda usa `app.use(cors())` com wildcard. Pendente desde a **1.5.2**;
  com o app na internet, deixou de ser recomendação e passou a ser obrigatório.
- **`.env` local (dev) com a chave revogada** — trocar o `GOOGLE_CREDENTIALS_JSON` pelo JSON novo.
- **IP público é efêmero** — parar (Stop) e iniciar a instância pelo painel **pode mudar o IP**, derrubando
  o site até o DuckDNS ser corrigido (um `sudo reboot` de dentro **não** muda). Duas saídas documentadas no
  `GUIA-SERVIDOR-WEB.html`: converter para **Reserved** no painel (recomendado, também gratuito) ou um cron
  de 5 min sincronizando o DuckDNS.
- **Enviar a URL para a cliente do Mac** — recomendado **só depois** do rate limit e do CORS.
- **Manutenção do SO** — `sudo apt update && sudo apt upgrade -y` uma vez por mês.
- Herdadas do desktop, **inalteradas**: a notarização do macOS segue **preparada e dormente**
  (`NOTARIZACAO.md`) — a web tornou a decisão A/B **desnecessária por ora**, mas se um dia o desktop no Mac
  voltar à mesa, o caminho está pronto.

> **Estado:** a versão web substitui o app desktop **apenas no Mac**. Nada do fluxo do Windows mudou —
> release por tag, build no Actions, auto-update pelo GitHub Releases (`GUIA-PUBLICACAO.md`).

---

## Atualizações — 26/07/2026 — versão 1.6.2 (em preparação) — login protegido, telefone, sidebar e o bug do zoom

> Quatro frentes pedidas pelo gestor na mesma sessão do deploy web: (1) **limitar tentativas de login**,
> agora que ele está exposto na internet; (2) **responsividade para telefone** (referência: iPhone 14), sem
> nada se sobrepondo; (3) **mais destaque para as categorias** da sidebar; (4) **corrigir o deslocamento dos
> cliques do drill-down** quando a tela está reduzida pelo zoom do próprio app.
>
> `desktop/package.json` e `frontend/package.json` subidos para **1.6.2**.

### 1. Limite de tentativas no login (fecha pendência da versão web)

Novo `backend/src/middleware/rateLimit.js`, aplicado **somente** em `POST /api/auth/login` — a única rota
pública que aceita credenciais. Enquanto o app era só desktop, tentativas ilimitadas eram inofensivas (a rota
existia apenas em `127.0.0.1`, na máquina do próprio usuário); com a web, deixou de ser.

**Como funciona:**
- **5 falhas** (resposta 401) na janela de **15 min** → **bloqueio de 15 min**, com HTTP **429** e cabeçalho
  `Retry-After`.
- **Escalada:** cada reincidência **dobra** o bloqueio (15 → 30 → 60 min, com teto de 60).
- **Atraso progressivo** antes do bloqueio: `300 ms × falhas acumuladas` (teto de 2 s). É o que derruba a
  velocidade de uma varredura automatizada bem antes do bloqueio; quem digitou torto **uma** vez espera
  300 ms e não percebe. A primeira tentativa nunca tem atraso.
- **Login correto zera** o contador do IP. Durante o bloqueio, **nem a senha certa passa** — não há como
  burlar acertando.
- Só o **401** conta como falha: um 400 (corpo incompleto) não consome cota.
- Configurável por `.env`: `LOGIN_MAX_TENTATIVAS`, `LOGIN_JANELA_MIN`, `LOGIN_BLOQUEIO_MIN`.
- Bloqueios são **registrados no log** (`[login] IP … bloqueado por N min …`), visíveis via `pm2 logs`.

**Decisão registrada — não existe bloqueio global.** A alternativa óbvia (limitar o total de tentativas
somando todos os IPs) viraria **arma contra o dono**: com um único usuário administrador, bastaria um
atacante disparar tentativas para trancar o acesso legítimo. O limite por IP protege sem abrir essa porta.
Com senha aleatória de 24 caracteres, a proteção por IP é suficiente.

**`TRUST_PROXY` — novo e necessário na web.** Atrás do Caddy, `req.ip` seria sempre `127.0.0.1` e **todos os
visitantes dividiriam o mesmo balde** (um atacante trancaria o gestor). `app.js` passou a aceitar
`trust proxy`, **desligado por padrão**: no desktop não há proxy, e confiar no `X-Forwarded-For` sem proxy
permitiria **falsear o IP** e escapar do limite. Na VM é preciso `TRUST_PROXY=1` no `.env`.

### 2. Responsividade para telefone (iPhone 14 — 390 × 844)

Bloco `≤520px` reescrito e o de `820px` estendido. O que estava quebrado e por quê:

- **Campos com largura fixa em `style` inline** (`maxWidth: 170` no `PeriodFilter`, `minWidth: 180` nas
  Visões avançadas, os vários `maxWidth` dos filtros de Custos): **media query não alcança estilo inline** —
  só `!important` no stylesheet vence. Sem isso sobravam campos estreitos com espaço morto ao lado. Agora
  `.field { min-width: 0 !important; max-width: none !important }` no mobile.
- **iOS dava zoom automático ao focar um campo:** o Safari faz isso quando a fonte é menor que 16px, e a tela
  fica desalinhada depois. Inputs passam a 16px no mobile — **inclusive** os campos compactos da conferência
  de NFS-e, que têm regra própria mais específica e escapariam.
- **`100vh` → `100dvh`** em `.app-shell` e `.login-wrap`: no iOS a barra de endereço entra e sai, e `100vh`
  conta a tela cheia, escondendo o rodapé atrás dela.
- **Sobreposição do selo de versão:** ele é `position: fixed` no canto inferior e ficava **sobre** a última
  linha de conteúdo. Em vez de escondê-lo (a versão é útil no suporte), o `.main` ganhou 48px de padding
  inferior reservando a faixa.
- **Modais** alinham ao **topo** no mobile (`align-items: flex-start`) — centralizados, um modal alto era
  cortado nas duas pontas; `max-height: calc(100dvh - 20px)`, botões de ação em largura fluida, `modal-lg`
  sem limite de largura.
- **Abas** passam a **rolar na horizontal** em vez de quebrar em várias faixas empilhadas.
- **Gaveta lateral** em `min(84vw, 280px)` (era 250px fixos) — não cobre a tela inteira num aparelho estreito.
- Alvos de toque ≥ 40px (botões, links da nav, × dos chips), tabelas com padding menor para render mais
  colunas antes de rolar, KPIs das dialogs de notas em **uma** coluna, `overscroll-behavior-x: contain` nas
  tabelas para o gesto lateral não disparar o "voltar" do navegador.

> **Auditado:** todas as tabelas dentro de modais (`ClassificarItens`, `Subcategorias`, `ImportNfsePdf`,
> `NotasFiltro`, `NotasItem`, `DrillPeriodo`, `CruzamentoMes`) já estavam envolvidas em `.table-wrap`, então
> rolam dentro do próprio contêiner e **nenhuma vaza** para fora do modal.

### 3. Sidebar — categorias com destaque

**Antes:** os quatro títulos de seção eram 11px, cinza-mudo (`--muted`), e as quatro listas ficavam
visualmente idênticas — nada separava um grupo do outro.

**Agora:** cada grupo tem cabeçalho com **ícone em selo coral**, título em caixa alta 12px peso 800 na cor
`--primary`, e **divisor** entre grupos; os itens ficam indentados com barra lateral (a barra fica coral no
item ativo). A hierarquia se lê de relance.

- **`Saída` → `Backup`** no título da seção — é como o gestor se refere a ela. Os outros três seguem
  `Dashboards`, `Lançamentos` e `Sistema`. O rótulo do item ("Saída (Backup mensal)") e o título da página
  não mudaram.
- De quebra, a navegação virou **orientada a dados**: os quatro blocos de JSX copiados viraram um `map` sobre
  um array `secoes` (`{ titulo, icone, itens }`). Acrescentar uma seção agora é uma linha.

### 4. 🔴 Bug — cliques do drill-down deslocados sob zoom (e a política de zoom revista)

**Sintoma relatado:** com a tela reduzida pelo zoom do próprio app, os cliques do drill-down do Dash Custos
caem na barra errada.

**Causa (comprovada por comparação dentro do próprio código, não por dedução):** o `ZoomControl` aplicava
`zoom` no **CSS** do elemento raiz, escalando a página **por dentro**. O Recharts deriva a barra ativa de
`event.pageX - getBoundingClientRect().left` — e sob `zoom` as duas medidas deixam de estar na mesma escala,
com **erro proporcional à distância da borda** do gráfico. A prova estava no repositório:

| Gráfico | Como capturava o clique | Sob zoom |
|---|---|---|
| `DashFolha.jsx:260` | `<Bar onClick>` — hit-test do **navegador** no retângulo | sempre funcionou |
| `DashCustos.jsx:402` e `:445` | `<BarChart onClick>` — **coordenada calculada** pelo Recharts | deslocava |

> **Descoberta além do relatado:** o mesmo defeito afetava **hover e tooltip** dos gráficos, não apenas o
> clique — ambos usam a mesma conta de coordenada. Corrigir só o clique deixaria o tooltip errado.

**Duas correções:**

1. **Clique por elemento** (`DashCustos.jsx`): removido o `onClick` do `<BarChart>` e colocado nas `<Bar>`,
   alinhando ao padrão que o `DashFolha` já usava. O alvo passa a vir do hit-test do navegador — **imune a
   zoom**, e vale também na versão web. Nos empilhados, as barras cobrem a coluna até o total, então clicar
   em qualquer faixa do mês funciona. Novo helper `cliqueNaBarraDoMes`.
2. **Causa raiz — política de zoom revista.**
   **Antes (v1.1.0, "Zoom embutido na ferramenta"):** `document.documentElement.style.zoom`.
   **Agora:** no app desktop, **zoom nativo do Chromium** via `webFrame.setZoomFactor`, exposto por
   `desktop/preload.js` como `window.kampekiZoom`. O navegador escala tudo **fora** do sistema de coordenadas
   da página, então layout, hit-test e JS seguem coerentes — corrige clique, hover e tooltip de uma vez, em
   qualquer gráfico presente ou futuro.

**Consequência na versão web:** não existe API para um script alterar o zoom nativo do navegador. Em vez de
reintroduzir o bug com CSS, o controle na web passa a **indicar o atalho do próprio navegador**
(`Ctrl` + `+` / `−`), que faz o mesmo trabalho sem distorcer nada. A preferência salva no desktop continua
valendo (mesma chave `kampeki_zoom` no `localStorage`), e o `ZoomControl` limpa qualquer `zoom` de CSS
remanescente de versões anteriores.

### Changelog técnico — 1.6.2 (por arquivo)

| Arquivo | O que mudou |
|---|---|
| `backend/src/middleware/rateLimit.js` | **Novo** — `criarLoginRateLimit()`: contagem por IP das falhas 401, atraso progressivo, bloqueio 429 com `Retry-After`, escalada por ciclos, poda de registros e trava de memória (5.000 IPs). Sem dependências novas. |
| `backend/src/routes/auth.js` | `POST /login` passa pelo limitador (instância única no módulo). |
| `backend/src/app.js` | Suporte a `trust proxy` via `TRUST_PROXY` (desligado por padrão) — necessário para o limitador ver o IP real atrás do Caddy. |
| `desktop/preload.js` | Nova ponte `window.kampekiZoom` (`obter`/`definir`) usando `webFrame` — zoom nativo, sem `fs` nem rede. |
| `frontend/src/components/ZoomControl.jsx` | Usa o zoom nativo quando a ponte existe; na web mostra o atalho do navegador. Limpa `zoom` de CSS herdado. Novo `temZoomNativo()`. |
| `frontend/src/components/Layout.jsx` | Navegação orientada a dados (array `secoes` com título + ícone); seção `Saída` → `Backup`; markup `<nav>/.nav-group`. |
| `frontend/src/pages/dash/DashCustos.jsx` | `onClick` sai do `<BarChart>` e vai para as `<Bar>` (os dois gráficos, incluindo as 4 séries do empilhado); helper `cliqueNaBarraDoMes`. |
| `frontend/src/styles.css` | Cabeçalhos de seção destacados (`.nav`, `.nav-group`, `.nav-ico`) e itens indentados; `.zoom-hint`; `100dvh`; `-webkit-text-size-adjust`; rolagem por toque nas tabelas; bloco mobile ≤520px reescrito (inputs 16px, campos fluidos com `!important`, modais no topo, abas roláveis, padding reservando o selo de versão, alvos de toque). |
| `desktop/package.json`, `frontend/package.json` | `version` → **1.6.2**. |

### Validação

- **Limitador exercitado de verdade — 24/24.** Duas camadas: pela **HTTP contra o `app` Express real**
  (401 dentro da cota, atraso crescente medido, 429 com `Retry-After` e mensagem em português, senha correta
  barrada durante o bloqueio, `/api/health` intacto, `trust proxy` desligado por padrão) e **unitária com
  `req`/`res` falsos** para o que a HTTP não alcança (escalada 10 → 20 min conferida no registro, sucesso
  apagando o contador, IPs independentes, 400 não consumindo cota).
- **Um defeito encontrado e corrigido no próprio desenvolvimento:** o atraso progressivo só entrava na 3ª
  tentativa, embora o comentário prometesse "a partir da 2ª" — o teste pegou a divergência entre código e
  intenção.
- `vite build` OK; `node --check` OK em `app.js`, `auth.js`, `rateLimit.js` e `preload.js`.
- **Auditoria estática de largura** no frontend: varridas as larguras fixas inline e do CSS base para achar
  o que estouraria 390px; confirmado que todas as tabelas de modal rolam em `.table-wrap`.
- **NÃO exercitado (exige ambiente que não roda aqui):**
  - o **zoom nativo** do Electron — depende do app empacotado; validar com `npm start Windows` ou no
    instalador, conferindo que os botões de zoom ainda escalam a tela **e** que o clique/tooltip dos gráficos
    passam a acertar a barra correta;
  - a **aparência no telefone** — as mudanças de CSS não foram vistas renderizadas; conferir no DevTools em
    modo iPhone 14 e, de preferência, no aparelho real;
  - o **destaque da sidebar** — idem, é visual.

### Pendências em aberto

- **Revisão visual dos itens 2 e 3** (telefone e sidebar) — feita pelo gestor no navegador.
- **Deploy da 1.6.2:** commit + push + tag `v1.6.2`; na VM `git pull` + `pm2 restart` **e acrescentar
  `TRUST_PROXY=1` ao `.env`** (sem isso o limitador conta todos os visitantes no mesmo balde); build do
  frontend no Windows + `scp` do `dist`.
- 🔴 **Apertar o CORS** — segue aberto desde a **1.5.2**. Era um dos dois itens de segurança da web; a
  1.6.2 fecha o do login, este continua pendente.
- **`.env` local (dev) com a chave revogada** — `npm run dev` sobe mas não lê a planilha.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do DuckDNS.

---

## Atualizações — 02/08/2026 — versão 1.7.0 — **Módulo de Caixa (dinheiro físico)**

> Módulo **novo e desacoplado**: não tem relação com `CUSTOS`, `ITENS`, `FOLHA` ou
> `SUBCATEGORIA`. Controla apenas entradas e saídas de **dinheiro em espécie**. Especificação de
> origem: `PROMPT_03_MODULO_CAIXA.md`. `desktop/package.json` e `frontend/package.json` subidos
> para **1.7.0**.

### Modelo de dados — nova aba `CAIXA`

```
CAIXA: | UUID | DATA | TIPO | DESCRICAO | VALOR | PESSOA |
```

- `DATA` string `DD/MM/YYYY`; `TIPO` `"entrada"`/`"saida"` (minúsculo, sem acento); `DESCRICAO` e
  `VALOR` (> 0, `round(…,2)`) obrigatórios; `PESSOA` opcional (origem na entrada, destino na saída).
- **`MES_ANO` e `ANO` não são gravados** — derivam de `DATA` na leitura (`caixa.listar()`). Evita
  coluna redundante que pode divergir do dado e economiza células do orçamento de 10M.
- O `initSheets` cria a aba e o cabeçalho sozinho no primeiro boot; nenhuma aba existente é tocada.

### Decisões de modelagem (alinhadas ponto a ponto antes de implementar)

1. **O saldo é do caixa, não do filtro.** `SALDO INICIAL`, a coluna `SALDO` e o `SALDO ATUAL`
   consideram **todas** as movimentações do recorte de tempo, ignorando os filtros de **Tipo** e
   **Pessoa** — senão, filtrar `Tipo = Entrada` faria o "saldo" virar um acumulado de entradas, que
   não é dinheiro em caixa. `ENTRADAS`/`SAÍDAS` e a tabela seguem todos os filtros.
   **Consequência registrada:** com Tipo/Pessoa ativos, `SALDO ATUAL ≠ SALDO INICIAL + ENTRADAS −
   SAÍDAS` da tela; o painel de resumo exibe uma nota explicando isso quando o caso ocorre.
2. **Ordenação: `DATA` desc, desempate pela ordem de gravação (`_row`) desc.** A especificação pedia
   "UUID desc", mas o UUID é **v4 aleatório** e não ordena nada; a linha da planilha é o único
   critério estável — e é o que torna o saldo acumulado reproduzível entre recargas.
3. **`PESSOA` é texto livre, agrupado sem caixa/acento.** "João", "joao" e "JOÃO" são a mesma pessoa
   nos filtros e nos gráficos 3/4; a grafia **gravada nunca é alterada** (exibe a primeira
   registrada). No formulário o campo é um `SearchableSelect` com texto livre que **sugere as
   pessoas já usadas**, reduzindo variantes na origem.
4. **Gráfico "Entradas × Saídas" é adaptativo e vira filtro.** Com um mês selecionado, agrega **por
   dia**; com "todos os meses", agrega **por mês** (um ano dia a dia daria ~365 rótulos ilegíveis).
   **Clicar numa barra filtra a página inteira** (drill-down), com chip removível; clicar de novo
   desfaz. O `onClick` fica na **`<Bar>`**, nunca no `<BarChart>` — o handler do gráfico deriva o
   alvo da coordenada do mouse e erra sob zoom (bug corrigido na 1.6.2).
5. **Data validada contra o calendário real:** `31/02/2026` é recusado. Mais estrito que
   `utils/date.js` (que aceita qualquer dia 1–31); como é módulo novo, nasce correto sem alterar o
   comportamento das telas existentes.

### Changelog técnico — 1.7.0 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/sheets.js` | Nova entrada `TABS.CAIXA` (6 colunas). Nenhuma aba existente alterada. |
| `src/services/caixa.js` | **Novo** — `listar()` (deriva `MES_ANO`/`ANO`, ordena data desc + `_row` desc, cache `caixa`), `criar`, `atualizar`, `remover`. `montarLinha()` centraliza validação/normalização (data real, tipo canônico, valor pt-BR → `round(…,2)`, pessoa opcional). `validarTipoSuave` evita que um TIPO editado à mão na planilha derrube a listagem. |
| `src/routes/caixa.js` | **Novo** — `GET/POST /api/caixa`, `PUT/DELETE /api/caixa/:uuid`. |
| `src/app.js` | Registra `app.use('/api/caixa', authRequired, caixaRoutes)`. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/pages/Caixa.jsx` | **Novo** — filtros (Ano, Mês, Dia, Tipo, Pessoa) + chips; 4 KPIs; tabela 70% com saldo corrido, badges e totais no rodapé; painel de resumo 30%; 4 gráficos Recharts (Entradas × Saídas com drill-down, Evolução do saldo com ponto coral no negativo, Top 10 origens, Top 10 destinos); modal de lançamento/edição com alternador Entrada/Saída. |
| `src/api/resources.js` | `export const caixaApi = crud('/caixa')`. |
| `src/App.jsx` | Rota `/caixa` dentro do bloco protegido. |
| `src/components/Layout.jsx` | Nova seção **Caixa** (💵) entre "Lançamentos" e "Backup". |
| `src/styles.css` | Bloco novo no fim: `.caixa-layout` (7fr/3fr, uma coluna ≤1100px), `.badge-entrada`/`.badge-saida`, `.btn-caixa-novo`, `.caixa-resumo*`, `.caixa-tipo*`. Nenhuma classe existente alterada. |
| `desktop/package.json`, `frontend/package.json` | `version` 1.6.2 → **1.7.0**. |

### Validação

- **Serviço exercitado de verdade — 31/31.** O `services/caixa.js` real foi rodado com **dublês** da
  camada de planilha (mesmas assinaturas de `sheets.js`): gravação na ordem das colunas, `TIPO`
  `"Saída"` → `"saida"`, valor `"1.234,567"` → `1234.57`, `PESSOA` omitida → `""`, os 8 caminhos de
  rejeição (sem data, ISO, `31/02`, tipo inválido, descrição vazia, valor 0/negativo/não numérico),
  derivação de `MES_ANO`/`ANO`, ordenação com empate no mesmo dia, saldo acumulado, `atualizar`
  não gravando payload inválido, UUID inexistente e invalidação do cache nas escritas.
- Backend `node --check` OK (`app.js`, `sheets.js`, `caixa.js`, `routes/caixa.js`).
- Frontend `vite build` OK (**1266 módulos**; único aviso é o de tamanho de chunk, pré-existente).
- **Não exercitado:** escrita real na planilha e a tela no navegador — o `backend/.env` de dev segue
  com a **chave revogada** (pendência aberta desde 26/07), então o app não lê o Sheets nesta máquina.

### Pendências em aberto (módulo Caixa)

- **Teste manual** com a planilha real: criar a primeira movimentação (confirma que o `initSheets`
  criou a aba `CAIXA`), conferir o saldo acumulado da tabela, o drill-down do gráfico 1 e o
  formulário. Antes disso é preciso repor o `GOOGLE_CREDENTIALS_JSON` do `.env` local.
- O backup mensal (`/saida`) **não** inclui o Caixa — decisão de escopo, fácil de acrescentar depois.
- Não há exportação de PDF do Caixa (os dashboards de Custos/Folha têm) — candidato natural se o
  gestor pedir.

### Ajuste (mesma sessão) — filtros multi-seleção e a semântica do saldo

Pedido do gestor logo após a entrega: **poder escolher vários valores no mesmo filtro** (mais de um
mês, mais de uma pessoa).

- **Ano, Mês, Dia e Pessoa viraram multi-seleção** com chips removíveis, no mesmo padrão da tela de
  Custos (`SearchableSelect` como *adicionador* via `onPick`, contador `(N)` no rótulo, chips abaixo
  do campo). **Array vazio = todos.** Botão **"Limpar filtros"** quando há algo ativo.
- **Tipo continua único** — só tem dois valores, e marcar os dois seria idêntico a não filtrar.
- **Dia segue aparecendo só com UM mês selecionado** (o mesmo `DD` em meses diferentes seria
  ambíguo) — mesma regra já adotada em Custos na 1.4.1.
- **Clique no gráfico agora é aditivo:** clicar numa barra **acrescenta** aquele mês (ou dia) ao
  filtro; clicar de novo o remove. Coerente com o multi.

**Consequência de modelagem — período descontínuo.** Selecionar Janeiro **e** Março (sem Fevereiro)
torna o recorte descontínuo, e a coluna `SALDO` precisou de uma definição mais forte que a original:

- O saldo corrido passou a ser calculado sobre **todo o histórico** (`saldoCorrido`), não sobre o
  recorte. O saldo de uma linha de Março **embute os movimentos de Fevereiro**, ainda que Fevereiro
  esteja escondido — é o dinheiro que existe de fato na caixa naquele instante.
- `SALDO INICIAL` = saldo imediatamente antes do **ponto mais antigo selecionado**; `SALDO ATUAL` =
  saldo na **última movimentação do recorte**.
- Por isso, com filtros de conteúdo ou meses descontínuos, **`SALDO ATUAL ≠ SALDO INICIAL + ENTRADAS
  − SAÍDAS` da tela** — e o painel de resumo exibe a nota explicando. É a mesma regra #1 já acordada
  ("o saldo é do caixa, não do filtro"), agora levada às últimas consequências.

**Saldo inicial — decisão:** fica **derivado das movimentações**, como está. Não haverá campo de
abertura nem aba de configuração. Quando for preciso declarar dinheiro pré-existente, o caminho é
lançar uma **Entrada** com descrição "Saldo inicial" na data de partida — ciente de que ela conta
como entrada nos KPIs e no gráfico de origens daquele período.

**Novo arquivo:** `frontend/src/utils/caixaCalc.js` — o núcleo de cálculo (`chaveDia`, `chaveMes`,
`valorCom`, `saldoCorrido`, `inicioKeyDe`, `saldoAntesDe`) foi extraído da tela para funções puras,
de modo que a matemática do dinheiro pudesse ser **testada sem renderizar o React**.

**Validação do ajuste:** `caixaCalc.js` exercitado de verdade — **27/27**, incluindo o cenário
Jan + Mar com Fevereiro escondido (saldo inicial 100, saldo atual 420 embutindo os −200 de
Fevereiro, KPIs 550/30 seguindo só o filtro) e os casos de borda de `inicioKeyDe` (sem filtro, só
ano, meses não contíguos, mês atravessando o ano, dias ignorados com 2+ meses). `vite build` OK
(1267 módulos). Backend **inalterado** neste ajuste.

### Correção — a tela do Caixa abria já filtrada

O módulo nascia com `fAnos = [ano atual]` e `fMeses = [mês atual]`, então **toda abertura já vinha
com dois filtros aplicados** (e, em consequência, o "Saldo atual" era o do mês, não o do caixa).
Agora **abre sem filtro nenhum**: mostra o histórico inteiro, o gráfico agrega por mês e o Saldo
atual é o saldo real de hoje. Filtrar passou a ser uma escolha explícita do usuário. O mês/ano
corrente continua sempre disponível **como opção** nos filtros, mesmo sem lançamento. `vite build` OK.

---

## Atualizações — 02/08/2026 (parte 2) — **Usuários múltiplos e perfil de acesso**

> Pergunta estrutural do gestor: dá para ter **mais de um usuário** no `.env` e **restringir quem
> pode lançar**? Sim para as duas. Implementado com o cuidado central de **não afetar o app desktop**.

### Como ficou

- **`USUARIOS_JSON` no `.env`** — lista de `{ email, senha, perfil }` em uma linha. Perfis:
  **`admin`** (faz tudo) e **`leitura`** (só consulta).
- **`ADMIN_EMAIL`/`ADMIN_PASSWORD` continuam valendo como fallback**, tratados como `admin`. É o que
  garante que **nenhuma instalação existente precise mudar de arquivo** — em especial o **desktop**,
  cujo `.env` mora na máquina do cliente (`%APPDATA%\Kampeki Finance\.env`). Sem `USUARIOS_JSON`, o
  comportamento é idêntico ao de antes.
- **Trava de escrita:** novo middleware `escritaRequerAdmin` aplicado junto do `authRequired` em
  **todos** os grupos de rota. Bloqueia **por método** (qualquer POST/PUT/PATCH/DELETE), não por
  caminho — assim cobre importações, edições em massa e **módulos futuros**, sem depender de alguém
  lembrar de proteger cada rota nova. `GET` fica liberado a qualquer usuário autenticado.
- **Frontend:** o perfil volta no login, é guardado em `localStorage` e a interface **esconde** os
  controles de escrita (novo/editar/excluir/importar/em massa/classificar/reprocessar) em Custos,
  Itens, Folha, Caixa, Fornecedor e Tag. Além disso, o `client.js` **recusa localmente** qualquer
  chamada não-GET de um usuário de leitura — rede de segurança caso algum botão escape.

### ⚠ Alcance real da restrição (decisão registrada)

**A trava só é uma restrição de verdade na versão WEB**, onde o backend roda na VM e o `.env` está no
servidor. No **app desktop**, o backend roda na máquina do próprio usuário e o `.env` é um arquivo
que ele pode abrir: dá para ler as senhas de todos e trocar o próprio `perfil` para `admin`. Ali o
perfil é **proteção contra engano, não contra intenção**.

> **Consequência prática:** quem precisa ter acesso restrito de verdade deve usar a **URL web**
> (`kampeki.duckdns.org`), não o instalador. O desktop fica para quem é admin.

Some-se o lado operacional: no desktop, cada máquina tem seu `.env`, então criar usuário significa
distribuir arquivo; na VM é editar o `.env` e `pm2 restart`. Se um dia isso incomodar, o caminho
natural é uma aba `USUARIOS` na planilha com senha em **hash (bcrypt)**, gerida por uma tela do app —
avaliado nesta sessão e **adiado** de propósito, por ser bem mais trabalho para o ganho atual.

### Como configurar o `.env` (exemplo real, com o admin preservado)

**O admin não precisa ser repetido no JSON.** Ele continua vindo de
`ADMIN_EMAIL`/`ADMIN_PASSWORD`; o `USUARIOS_JSON` serve para **acrescentar** gente. O mínimo para
ganhar um usuário de consulta, mantendo o acesso de hoje intacto:

```dotenv
# ─── já existe, NÃO mexer: continua sendo o admin ───
ADMIN_EMAIL=admin@financesheet.local
ADMIN_PASSWORD=a_senha_que_ja_esta_la

# ─── novo: só o usuário de consulta ───
USUARIOS_JSON='[{"email":"consulta@financesheet.local","senha":"SenhaForte","perfil":"leitura"}]'
```

Para **mais de um admin**, aí sim liste todos (o `ADMIN_*` segue valendo em paralelo) — sempre em
**uma linha só**:

```dotenv
USUARIOS_JSON='[{"email":"socio@financesheet.local","senha":"SenhaDoSocio","perfil":"admin"},{"email":"consulta@financesheet.local","senha":"SenhaDaConsulta","perfil":"leitura"}]'
```

#### 🔴 Achado — `#` na senha quebra o `USUARIOS_JSON` sem aspas

O `dotenv` remove **comentário embutido** de valores sem aspas, então um `#` dentro da senha corta o
JSON no meio e o `JSON.parse` falha (o login cairia silenciosamente só no admin do `.env`).
Comprovado rodando o `dotenv` do próprio projeto:

| Forma | Resultado |
|---|---|
| `USUARIOS_JSON=[{... "senha":"abc123" ...}]` | OK |
| `USUARIOS_JSON='[{... "senha":"abc123" ...}]'` | OK |
| `USUARIOS_JSON=[{... "senha":"Ab#123" ...}]` | **quebra** — `Unterminated string in JSON` |
| `USUARIOS_JSON='[{... "senha":"Ab#123" ...}]'` | OK |

**Regra:** envolver **todo** o JSON em **aspas simples** (aspas duplas ficam por conta do JSON
interno). Vale sempre, não só quando há `#`.

#### Demais regras de formato

- **Uma linha só** — quebrar o JSON em várias linhas não funciona.
- **Sem espaço** em volta do `=`.
- **Email é case-insensitive; senha é comparada exatamente.**
- `perfil` aceita `admin` ou `leitura` (mais os sinônimos abaixo). Erro de digitação vira **leitura**.
- Listar o mesmo email que está em `ADMIN_EMAIL` faz o **JSON prevalecer** sobre o fallback.

#### Aplicar e conferir

```bash
# na VM
nano ~/_KampekiDev/KampekiDash/backend/.env      # acrescenta o USUARIOS_JSON
pm2 restart kampeki

# conferindo de qualquer máquina
curl -s -X POST https://kampeki.duckdns.org/api/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"consulta@financesheet.local","password":"SenhaForte"}'
```

Esperado: `{"token":"...","email":"consulta@financesheet.local","perfil":"leitura"}`. Se voltar
`"perfil":"admin"` sem ter pedido, o `USUARIOS_JSON` **não foi lido** — conferir as aspas e se o
`pm2 restart` rodou.

> **No desktop, nada muda.** Sem `USUARIOS_JSON` no `.env` da máquina do cliente, o
> `admin@financesheet.local` entra com acesso total exatamente como antes.

### Decisões menores

- **Perfil desconhecido vira `leitura`** (menor privilégio): um perfil digitado errado no `.env`
  nunca deve virar acesso total por acidente. Sinônimos aceitos: `administrador`/`gestor` → admin;
  `consulta`/`readonly`/`somente-leitura` → leitura.
- **Tokens antigos continuam valendo:** o JWT passou a carregar `perfil`, mas o `role` (que já
  existia e nunca era lido) é mantido e serve de fallback — sessões abertas antes do deploy não
  quebram nem perdem permissão.
- **`USUARIOS_JSON` inválido não derruba o login:** loga o erro e cai no admin do `.env`.

### Changelog técnico — 02/08/2026 (parte 2)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/usuarios.js` | **Novo** — `listarUsuarios()` (USUARIOS_JSON + fallback do admin), `autenticar(email, senha)`, `podeEscrever(perfil)`, `normalizarPerfil()`. |
| `src/routes/auth.js` | Login usa `autenticar()`; JWT passa a levar `perfil` (e mantém `role` por compat); resposta inclui `perfil`. |
| `src/middleware/auth.js` | Novo `escritaRequerAdmin` — libera GET/HEAD/OPTIONS, exige admin no resto, 403 com mensagem em português. |
| `src/app.js` | `const protegidas = [authRequired, escritaRequerAdmin]` aplicado aos seis grupos de rota. |
| `.env.example` (backend e `desktop/build/`) | Bloco documentando `USUARIOS_JSON`, os perfis e a ressalva do desktop. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/api/client.js` | `setPerfil`/`getPerfil`/`podeEscrever`/`clearPerfil`; `clearToken` também limpa o perfil; `request()` recusa não-GET de quem é leitura (o login fica de fora). |
| `src/api/resources.js` | `login()` grava o perfil devolvido. |
| `src/components/SimpleCrudPage.jsx` | Esconde o formulário de cadastro, o import e os botões editar/excluir (cobre Fornecedor e Tag). |
| `src/pages/Custos.jsx` | Esconde novo/importações/a classificar, a barra de edição em massa e as ações da linha. |
| `src/pages/Itens.jsx` | Esconde novo/importar/subcategorias/reprocessar/a classificar, edição em massa e ações da linha. |
| `src/pages/Folha.jsx`, `src/pages/Caixa.jsx` | Escondem "+ Novo" e as ações da linha. |

### Validação

- **Exercitado por HTTP contra o app Express real — 19/19**, sem tocar no Google Sheets (o middleware
  roda antes do handler; as rotas usadas não existem de propósito, então **404 = passou na trava** e
  **403 = barrado nela**): login pelo fallback do `.env`, login dos usuários do JSON, email
  case-insensitive, senha errada e usuário inexistente → 401, perfil desconhecido → leitura,
  POST/PUT/DELETE de leitura → 403 com a mensagem certa, GET de leitura → passa, POST de admin →
  passa, sem token → 401, **token de versão anterior (só `role`) ainda escreve**, token sem perfil →
  tratado como leitura, e `USUARIOS_JSON` quebrado caindo para o admin do `.env`.
- `node --check` OK em `app.js`, `auth.js` (rota), `middleware/auth.js` e `usuarios.js`.
- `vite build` OK (1267 módulos).
- **Não exercitado:** a aparência das telas com um usuário de leitura (é visual) e o login real na VM.

### Pendências

- **Ao publicar:** acrescentar `USUARIOS_JSON` ao `.env` **da VM** e `pm2 restart kampeki`. O `.env`
  do desktop **não precisa de nenhuma alteração**.
- Se o gestor quiser mesmo restringir alguém que usa Windows, orientar essa pessoa a usar a **URL
  web** em vez do instalador.

---

## Fechamento da sessão 02/08/2026 — inventário e roteiro de publicação

> Consolidação das duas frentes do dia (módulo Caixa e usuários/perfis), para não ter que garimpar
> as pendências espalhadas nas seções acima.

### Arquivos tocados na sessão

**Novos (5)**

| Arquivo | O que é |
|---|---|
| `backend/src/services/caixa.js` | Serviço do Caixa (CRUD + validação/normalização). |
| `backend/src/routes/caixa.js` | Rotas `/api/caixa`. |
| `backend/src/services/usuarios.js` | Usuários e perfis (`USUARIOS_JSON` + fallback do admin). |
| `frontend/src/pages/Caixa.jsx` | Tela do Caixa (filtros, KPIs, tabela, 4 gráficos, modal). |
| `frontend/src/utils/caixaCalc.js` | Núcleo de cálculo do saldo (funções puras, testáveis). |

**Alterados (14)**

`backend/src/services/sheets.js` (aba `CAIXA`) · `backend/src/app.js` (rota do Caixa + `protegidas`) ·
`backend/src/routes/auth.js` · `backend/src/middleware/auth.js` · `backend/.env.example` ·
`desktop/build/.env.example` · `frontend/src/App.jsx` · `frontend/src/api/resources.js` ·
`frontend/src/api/client.js` · `frontend/src/components/Layout.jsx` ·
`frontend/src/components/SimpleCrudPage.jsx` · `frontend/src/pages/Custos.jsx` ·
`frontend/src/pages/Itens.jsx` · `frontend/src/pages/Folha.jsx` · `frontend/src/styles.css` ·
`desktop/package.json` + `frontend/package.json` (**versão 1.7.0**).

### Estado da validação

| Frente | Como foi verificada | Resultado |
|---|---|---|
| Serviço do Caixa | `services/caixa.js` real com dublês da camada de planilha | **31/31** |
| Cálculo de saldo | `utils/caixaCalc.js` real, incluindo período descontínuo | **27/27** |
| Usuários e perfis | HTTP contra o app Express real, sem tocar no Sheets | **19/19** |
| Backend | `node --check` nos arquivos alterados | OK |
| Frontend | `vite build` | OK (1267 módulos) |

**Nada foi escrito na planilha real** nesta sessão: o `backend/.env` de dev segue com a chave da
Service Account **revogada** (pendência aberta desde 26/07). Por isso, tudo que depende de ver o app
rodando continua pendente de teste manual.

### Roteiro de publicação (na ordem)

1. **Repor a credencial de dev** — trocar `GOOGLE_CREDENTIALS_JSON` no `backend/.env` pelo JSON da
   chave rotacionada. Sem isso o `npm run dev` sobe mas não lê a planilha.
2. **Testar no navegador** (`npm run dev` no `frontend/` + backend): criar a primeira movimentação
   — é o que faz o `initSheets` criar a aba **`CAIXA`** —, conferir o saldo corrido, os multi-filtros
   com chips, o drill-down do gráfico e a tela logado como usuário de **leitura**.
3. **Commit + tag** `v1.7.0` (a `version` do `desktop/package.json` e a tag têm de bater, senão o
   workflow aborta de propósito) → GitHub Actions → publicar o Release (rascunho) para o auto-update
   do Windows enxergar.
4. **Web (VM):** `git pull` + `pm2 restart kampeki`; **`npm run build` no Windows + `scp` do `dist`**
   (o destino termina em `/frontend/`, não em `/frontend/dist`).
5. **Só então**, se for usar perfis: acrescentar `USUARIOS_JSON` ao `.env` **da VM** (aspas simples,
   uma linha) e `pm2 restart kampeki` de novo.

> Lembrete que já custou caro antes: **publicar release não atualiza a web, e atualizar a web não
> atualiza o desktop.** São dois destinos a partir do mesmo commit.

### Pendências herdadas (não tocadas nesta sessão)

- 🔴 **CORS ainda com wildcard** (`app.use(cors())`) — aberto desde a 1.5.2, com o app na internet.
- **`.env` local de dev com a chave revogada** (item 1 acima).
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do DuckDNS.
- ~~**v1.6.2 nunca foi publicada**~~ — **corrigido**: a consulta à API do GitHub mostrou o release
  `v1.6.2` **publicado em 26/07/2026**. A suposição estava errada. Continua valendo o lembrete de
  que a VM precisa de **`TRUST_PROXY=1`** no `.env` para o limitador de login enxergar o IP real
  atrás do Caddy.


---

## Atualizações — 02/08/2026 (parte 3) — **a 1.7.0 está no ar**

> A versão foi publicada e entrou em produção no mesmo dia. Esta seção registra o que foi
> **comprovado por verificação direta**, não relatado — no espírito do resto do documento.

### Evidências coletadas

| O quê | Como foi verificado | Resultado |
|---|---|---|
| **Commit** | `git log` | `0655aa2` — *"Desktop 1.7.0: Criação do Módulo de Caixa e Aplicação de um modelo de RLS"*, com os **24 arquivos** da sessão (incluindo as notas da versão) |
| **Árvore de trabalho** | `git status` | limpa; `main` sincronizada com `origin/main` |
| **Tag** | `git ls-remote --tags origin` | `v1.7.0` publicada, apontando para `0655aa2` |
| **Release do desktop** | API do GitHub | **publicado** (não é rascunho) em `2026-08-02T20:58:36Z`, com **6 arquivos** — o auto-update do Windows enxerga |
| **Backend web** | `GET /api/version` | **`{"version":"1.7.0"}`** |
| **Saúde da web** | `GET /api/health` | `{"ok":true}` |
| **Frontend web** | bundle servido × build local | **`assets/index-CWcmSTcV.js` idêntico** nos dois — o `dist` foi enviado de fato |

> A conferência do **bundle** foi feita de propósito: `/api/version` vem do backend (que sobe com o
> `git pull`) e **continuaria mostrando 1.7.0 mesmo com o frontend antigo no ar** — é exatamente o
> erro operacional que este documento vinha alertando desde 26/07. Comparar o nome do arquivo de
> assets (que muda a cada build) é o que prova que a tela nova chegou ao servidor.

### O que isto significa

- **Web:** o módulo **Caixa** e o controle de perfis estão disponíveis em
  <https://kampeki.duckdns.org> para quem abrir a página (recarregando, se o menu não aparecer).
- **Windows:** o release publicado faz o app instalado se atualizar sozinho para a 1.7.0 na próxima
  abertura. Também dá para forçar em **Sistema → Configurações → "🔄 Verificar atualizações"**.
- **Desktop e `.env`:** nada precisou mudar no arquivo de configuração das máquinas — o fallback
  `ADMIN_EMAIL`/`ADMIN_PASSWORD` mantém o login de sempre com acesso de administrador.

### O que segue **não** verificado (exige credencial ou acesso à VM)

- **Aba `CAIXA` na planilha** — ela é criada pelo `initSheets` no boot e o cabeçalho é sincronizado,
  mas isso não foi observado. Conferir abrindo a planilha ou lançando a primeira movimentação.
- **`USUARIOS_JSON` na VM** — se ainda não foi acrescentado, o sistema segue com **um único usuário
  admin** (comportamento anterior). O código está no ar; falta só a configuração.
- **`TRUST_PROXY=1` na VM** — sem ele, o limitador de tentativas de login (v1.6.2) conta todos os
  visitantes num balde só.
- **Teste manual das telas** — Caixa lançando de verdade na planilha, e a aparência de um usuário
  com perfil de **leitura**.

### Pendências que permanecem

- 🔴 **CORS ainda com wildcard** (`app.use(cors())`) — aberto desde a **1.5.2**, com o app na
  internet. É a pendência de segurança mais antiga em aberto.
- **`.env` local de dev com a chave revogada** — `npm run dev` sobe mas não lê a planilha.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do DuckDNS.

---

## Atualizações — 03/08/2026 — versão 1.7.1 — **Caixa: dado sempre atual, botão de atualizar e telefone**

> Três frentes no mesmo módulo, todas disparadas por uso real: (1) o Caixa **não espelhava** o que
> outra pessoa lançava; (2) faltava um **refresh** sem F5 e sem sair e voltar do módulo; (3) a tela
> **não estava adaptada ao telefone** — e, ao adaptá-la, apareceu um defeito estrutural que fazia a
> **página inteira** rolar na horizontal em vez da tabela.
>
> `desktop/package.json` e `frontend/package.json` em **1.7.1**.

### 1. 🔴 Bug — o Caixa só lia a planilha uma vez

**Sintoma relatado:** "quando eu crio um registro ele aparece perfeitamente; quando outra pessoa, ou o
desktop, ou outro backend mexe, não espelha."

**Causa (comprovada no código, não deduzida):** `services/caixa.js` era o **único módulo transacional
com cache**. O `listar()` devolvia `getCache('caixa')` e só voltava à planilha depois de um
`invalidate()`; e `services/cache.js` é um `Map` puro — **sem TTL, sem timestamp**.

O ponto que fecha o diagnóstico: `invalidate()` apaga o `Map` **do processo que recebeu a escrita**, e
este app roda em **vários processos independentes** — o backend da VM (web) e um backend **embutido em
cada instalação do desktop** (`desktop/main.js:91-99`). Um cache em memória não tem como saber de uma
mudança feita fora dele.

**Alcance real da falha** (mais estreito do que o relato sugeria — vale registrar):

| Cenário | Espelhava? |
|---|---|
| Duas pessoas **no navegador** (web ↔ web) | ✅ Sim — mesmo processo pm2, `invalidate()` compartilhado |
| **Desktop ↔ web** | ❌ Não — dois processos, dois `Map` |
| **Desktop ↔ desktop** (duas máquinas) | ❌ Não |
| Edição **direta na planilha** do Google | ❌ Não — nenhum `invalidate()` é disparado |
| Backend **local de dev** ↔ qualquer outro | ❌ Não |

**Correção:** o cache saiu do Caixa. `listar()` lê a planilha **em toda chamada**, como `custos.js:46`
e `folha.js:39` sempre fizeram. Saíram o `setCache`, os três `invalidate()` de
`criar`/`atualizar`/`remover` (viraram código morto), o import e a constante `CACHE_KEY`.

**Decisão de escopo — `cache.js` fica, e os outros módulos não foram tocados.** `fornecedor.js:11`,
`tag.js:11` e `itens.js:14` têm **o mesmo padrão** de cache sem TTL, e a mesma armadilha vale para eles
(um fornecedor criado no desktop não aparece no select da web até reiniciar o processo). Foi avaliado e
**deliberadamente deixado como está**, por decisão do gestor: são cadastros, mudam pouco, e ali o cache
tem função real (3.420 itens + 773 fornecedores lidos em várias telas). Fica registrado como **defeito
conhecido e aceito**, não como esquecimento.

> **Regra geral que sai daqui:** cache em memória é incompatível com deploy multiprocesso sem um canal
> de invalidação entre os processos. Se alguém quiser reintroduzi-lo no Caixa "para otimizar", o
> comentário no `listar()` explica por que não.

### 2. Botão "↻ Atualizar"

Ao lado do "+ Nova Movimentação", agrupados num `.caixa-acoes`. Três decisões:

- **Disponível também para o perfil `leitura`.** O "+ Nova" está atrás de `{escrever && …}`; o
  Atualizar ficou **fora**, porque é leitura pura — e quem só consulta é justamente quem mais precisa
  ver o lançamento que outra pessoa acabou de fazer.
- **Mostra o horário da última leitura** (`atualizado 14:32:07`). Sem isso, clicar quando nada mudou não
  dá sinal nenhum de que a busca aconteceu, e o botão pareceria quebrado.
- **`carregar()` passou a limpar o erro anterior.** Antes, um erro de rede ficava na tela mesmo depois
  de uma releitura bem-sucedida — com um refresh na mão do usuário, isso apareceria na hora.

### 3. Telefone (iPhone 14 — 390 × 844)

O que estava **de fato quebrado** eram os dois gráficos de barra horizontal ("De onde mais entrou" /
"Para onde mais saiu"). A conta em 390px:

| | Antes | Depois |
|---|---|---|
| Largura do card | 338px | 338px |
| Eixo de nomes (`YAxis width`) | 110px | 72px |
| Margem do rótulo (`right`) | 130px | 74px |
| **Sobra para a barra** | **93px** | **187px** |

Com 93px as barras eram quase invisíveis. O rótulo encolheu junto (`R$ 1.234,56 · 45,2%` →
`R$ 1,2k · 45%`), que é o que permite cortar a margem pela metade.

**Isso exigiu um arquivo novo.** O Recharts recebe largura de eixo, margem e altura em **props de
JavaScript** — nada disso é estilo, então a media query do `styles.css` **não alcança**. Daí
`utils/useMediaQuery.js` com `useTelaEstreita()`, fixado nos **mesmos 520px** do bloco "Telefone" do
CSS, de propósito: dois pontos de corte diferentes criariam uma faixa em que o CSS já empilhou mas o
gráfico ainda se acha no desktop.

Demais ajustes: **KPIs em 2 colunas** (empilhados, empurrariam a tabela para muito abaixo da dobra);
eixo do gráfico 1 com mês abreviado (`Ago/26` no lugar de `Agosto/2026`); `minTickGap` maior no gráfico
2; alturas 280 → 230; alternador Entrada/Saída com alvo de toque de 40px (ele **não** é `.btn`, então a
regra global de toque da 1.6.2 não o alcançava).

### 4. 🔴 Bug — a página inteira rolava na horizontal, em vez da tabela

**Pedido:** "a tabela deve mexer sem ter de mexer a tela toda, igual o Dash de Custos."

**Causa:** não era a tabela, era o **container**. `.caixa-layout` usa `minmax(0, 7fr)` no desktop, mas
em `≤1100px` vira `grid-template-columns: 1fr` — que é `minmax(auto, 1fr)`. Item de grid nasce com
`min-width: auto`, então o card **se recusava a encolher** abaixo da largura da tabela: em vez de a
tabela rolar dentro do `.table-wrap`, ela esticava o card, esticava o `.main`, e a página passava a
rolar.

É **a mesma armadilha já documentada** no `styles.css:147` para o `.main` ("sem ele, um filho largo
estoura a largura da janela e a sidebar escorre para fora"). O `.main` foi protegido na época; o grid do
Caixa, criado depois, não.

> **Registro honesto:** o `white-space: nowrap` introduzido nesta mesma sessão (item 3) aumentou a
> largura mínima da tabela e **agravou** o sintoma. Parte do que o gestor viu foi regressão da própria
> rodada.

**Correção** — duas linhas resolvem, o resto é consequência:

```css
.caixa-layout > * { min-width: 0; }
.caixa-graficos > * { min-width: 0; }
```

A segunda é **preventiva**: a grade dos 4 gráficos tem a mesma armadilha, e o `ResponsiveContainer` mede
o pai — um pai que não encolhe deixa o gráfico largo para sempre. Classe própria (`.caixa-graficos`) para
**não** alterar o `.grid-2` usado pelas outras telas.

**E a tabela passou a rolar nos dois eixos dentro do card**, como a de detalhe do Dash Custos:
`max-height` de 520px (55dvh no telefone), **cabeçalho fixo** no topo, **linha de Totais fixa** embaixo,
e **coluna de Ações fixa à direita** via `sticky-actions` — a mesma classe que o Custos já usava, então
Editar/Excluir nunca somem na rolagem horizontal.

#### Erro de especificidade pego na verificação

A regra que impede a linha "Nenhuma movimentação" (`colSpan={8}`) de ser tratada como coluna fixa estava
escrita como `.caixa-tabela .caixa-vazio` — **(0,2,0)**, que **perde** para `.sticky-actions
td:last-child` — **(0,2,1)**. Não teria efeito nenhum. Corrigida para
`.caixa-tabela.sticky-actions td.caixa-vazio` (0,3,1).

Achado ao **calcular** a especificidade dos 4 pares de regras em que a correção depende de um vencer o
outro, em vez de confiar na conta de cabeça — os outros três estavam certos.

### Changelog técnico — 1.7.1 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/caixa.js` | `listar()` **sem cache** — lê a planilha em toda chamada. Saíram `getCache`/`setCache`, os três `invalidate(CACHE_KEY)`, o import de `cache.js` e a constante `CACHE_KEY`. Comentário no `listar()` registra **por que** este módulo não cacheia (deploy multiprocesso). |
| `src/services/cache.js` | **Inalterado** — segue servindo Fornecedor, Tag, Itens, Custos e Subcategoria. A chave `'caixa'` não era usada em nenhum outro lugar, então a remoção ficou autocontida. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/useMediaQuery.js` | **Novo** — `useMediaQuery(query)` e `useTelaEstreita()` (520px). Existe porque o Recharts é dimensionado por props JS, fora do alcance da media query. |
| `src/pages/Caixa.jsx` | Botão "↻ Atualizar" + horário da última leitura; `carregar()` limpa o erro anterior; `MESES_ABREV`/`rotuloMesCurto` e `labelCurto`/`rotuloCurto` para eixos e rótulos no telefone; os 4 gráficos passam a depender de `estreita` (altura, `fontSize`, `YAxis width`, margem, `dataKey` do rótulo); classes `caixa-kpis`, `caixa-graficos`, `caixa-tabela`, `caixa-table-wrap`, `sticky-actions`, `col-desc`, `caixa-vazio`. |
| `src/styles.css` | `min-width: 0` em `.caixa-layout > *` e `.caixa-graficos > *` (**a correção do scroll da página**); `.caixa-table-wrap` com `max-height` + rolagem vertical; cabeçalho e rodapé fixos; z-index dos cantos; `.caixa-acoes`/`.caixa-atualizado`; `nowrap` nas células com exceção da Descrição; bloco `≤520px` do Caixa (KPIs em 2 colunas, ações em largura total, `55dvh` na tabela, alternador com alvo de toque). Nenhuma classe de outra tela foi alterada. |
| `desktop/package.json`, `frontend/package.json` | `version` 1.7.0 → **1.7.1**. |

### Validação

- **Serviço do Caixa exercitado de verdade — 10/10.** O `services/caixa.js` **real** rodado com dublês
  da camada de planilha (mesmas assinaturas de `sheets.js`): `listar()` chamado 3× bate na planilha
  **3×** (com cache era 1×); registro **criado**, **editado** e **excluído fora do processo** aparecem na
  leitura seguinte; `criar`/`atualizar`/`remover` locais seguem refletindo; e o comportamento preservado
  — ordenação data desc com empate por `_row`, derivação de `MES_ANO`/`ANO`, `TIPO` legado não
  derrubando a listagem, as 8 rejeições de payload inválido, `atualizar` com UUID inexistente não
  gravando.
- **Controle contra a versão anterior — 7 dos 10 falharam.** O mesmo teste rodado contra o `caixa.js`
  extraído do git (com cache), para provar que ele **pega o bug** e não passa por tautologia. O detalhe
  que fecha o caso: o teste `criar/atualizar/remover locais` **passou** na versão antiga — exatamente o
  sintoma relatado ("quando eu crio, aparece; quando outro mexe, não").
- **Especificidade CSS calculada** nos 4 pares de regras dependentes: todos corretos após a correção. O
  empate proposital `.grid-4` × `.caixa-kpis` (ambos 0,1,0) é decidido pela ordem no arquivo — conferido:
  linha 763 contra 187.
- **Varredura confirmando que nenhuma prop fixa de desktop sobrou** nos gráficos (`fontSize={12}`,
  `height={280}`, `width={110}`, `right: 130`, `dataKey="rotulo"`, `minTickGap={24}`): zero ocorrências,
  os 4 `ResponsiveContainer` cobertos.
- Ponto de corte 520px conferido nos dois lugares (CSS e `useTelaEstreita`).
- `node --check` OK em `caixa.js`; `vite build` OK.
- **NÃO exercitado:**
  - **a aparência renderizada** — nenhuma das mudanças de CSS/gráfico foi vista na tela. Conferir no
    DevTools em modo iPhone 14 e, de preferência, no aparelho: se a página **não** rola mais na
    horizontal (arrastar o fundo fora do card não deve mover nada), se cabeçalho e Totais grudam ao rolar
    a tabela, e se os KPIs em 2 colunas aguentam um valor grande (`R$ 123.456,78`);
  - **a escrita real na planilha** — o `backend/.env` de dev segue com a chave revogada.

### Pendências em aberto

- **Teste manual do espelhamento** — o teste decisivo: lançar no desktop e dar F5 na web (ou o
  contrário) e ver refletir na hora. Depende de repor o `GOOGLE_CREDENTIALS_JSON` do `.env` local.
- **Revisão visual** dos itens 3 e 4 (telefone e rolagem da tabela), feita pelo gestor.
- **Deploy da 1.7.1 — os dois destinos.** Houve mudança de **backend e de frontend**: na VM `git pull` +
  `pm2 restart kampeki` **e** `npm run build` no Windows + `scp` do `dist` (o destino termina em
  `/frontend/`, **não** em `/frontend/dist`); para o Windows, tag `v1.7.1` + release.
- **Cache sem TTL em Fornecedor/Tag/Itens** — defeito conhecido e **aceito** (ver item 1). Reabrir só se
  alguém passar a editar esses cadastros por dois caminhos ao mesmo tempo.
- 🔴 **CORS ainda com wildcard** (`app.use(cors())`) — aberto desde a **1.5.2**. Segue sendo a pendência
  de segurança mais antiga.
- **`.env` local de dev com a chave revogada** — `npm run dev` sobe mas não lê a planilha.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do DuckDNS.

---

## Atualizações — 07/08/2026 — versão 1.8.0 — **Custos Recorrentes + paginação em Custos**

> Implementa o `FEATURE_CUSTOS_RECORRENTES.md`. Duas entregas independentes: o **módulo de
> recorrentes** (templates de custo fixo + calendário) e o **limite de exibição** na listagem de
> Custos. O documento da feature foi conferido linha a linha contra o código antes de escrever
> qualquer coisa, e a seção "Ajustes acordados — parte 2" registra o que mudou nessa conferência.
>
> `desktop/package.json` e `frontend/package.json` em **1.8.0**.

### Como funciona o módulo

Um **template** em `CUSTOS_RECORRENTES` descreve o custo fixo (item, valor, frequência, dia base,
início e fim). O calendário projeta as ocorrências, e **nada é lançado sozinho**: quando alguém
clica em **"Colocar em dia"**, tudo o que venceu vira linha em `CUSTOS`, **cada uma na sua própria
data**, depois de uma prévia. A página abre com uma faixa *"N ocorrências vencidas aguardando
lançamento"* — o contrapeso obrigatório de um gatilho manual.

### As três decisões que sustentam o desenho

**1. `DATA_CORTE` separa o piso da trava.** A decisão original tinha uma contradição: se a trava de
duplicidade passa a ser "existe linha em `CUSTOS` para esta data?", um template com `DATA_INICIO` no
passado geraria todas as ocorrências antigas; mas usar o `ULTIMO_LANCAMENTO` como piso faria um custo
excluído na tela **nunca mais** ser gerado — justamente o que a coluna nova queria consertar. Os dois
papéis foram separados em três campos:

| Campo | Papel |
|---|---|
| `DATA_CORTE` (novo, em `CUSTOS_RECORRENTES`) | **Piso imutável.** Última ocorrência anterior a hoje no momento da criação. Nada antes dela é gerado, nunca. |
| `UUID_RECORRENTE` (novo, 17ª coluna de `CUSTOS`) | **Trava real.** `uuid-do-template` + `\|` + `DD/MM/YYYY` — idempotência por ocorrência. |
| `ULTIMO_LANCAMENTO` | **Atalho de leitura.** Pinta o ✓ no calendário sem varrer `CUSTOS`. Não trava nada. |

Resultado, coberto por teste: nada retroativo **e** um custo gerado que for excluído na tela volta à
prévia no próximo clique.

**2. A classificação vem do item, não do template.** Gravar sub/categoria congeladas brigaria com a
regra da 1.4.1 ("o item é a fonte da verdade", com back-fill ao reclassificar): cada processamento
reintroduziria a classe antiga. O template guarda o **UUID** do item (estável contra renomeação) e,
na hora de gravar, resolve para `DESCRICAO_ITEM` + subcategoria, categoria e **tag atuais do item**.
As colunas de classificação do template ficam como cópia só para exibir no calendário.

**3. Cancelar não é o mesmo que inativar.** Gravar `DATA_FIM` **e** `ATIVO = "nao"` juntos, como
dizia a spec, pararia o processamento na hora e comeria as ocorrências entre hoje e a data escolhida
— o oposto de "cancelar a partir de 20/09". Agora o cancelamento grava `DATA_FIM` na véspera da data
escolhida e só marca `ATIVO = "nao"` **quando essa data já passou**; o template sai de circulação
sozinho quando `DATA_FIM < hoje`. Exceções posteriores ao fim são removidas.

### Outras correções da spec pegas na conferência

- **`ITEM` passou a ser obrigatório** no template (a spec o marcava como opcional). `CUSTOS.ITEM` é
  obrigatório e é dele que saem classificação e tag — um template sem item geraria custo sem
  classificação e sem como classificar.
- **Bug de algoritmo:** filtrar as datas com `> DATA_INICIO` nunca lançaria a primeira ocorrência. O
  correto é `>=`.
- **`NUM_NOTA` vazio vira `"Sem Nota"`** — `montarLinha` rejeita nota vazia; é a convenção do import.
- **Exceções ganharam a coluna `ACAO`** (`alterar` / `pular`): sem ela não existia o caso real "este
  mês não lança". O `POST` de exceção é **upsert** por (template, data) — duas linhas para a mesma
  data deixariam o resultado à mercê da ordem de leitura da planilha.
- **`GET /api/recorrentes/pendentes`** (novo): a spec só tinha o `POST /processar`, mas a prévia e a
  faixa de vencidas precisam calcular **sem gravar**.
- A 1ª coluna da aba de exceções se chama **`UUID`** (não `UUID_EXCECAO`): todas as primitivas do
  `sheets.js` localizam a linha por esse campo.

### 🔴 `alargarColunas` — o boot que quase quebrava

`sheets.js` tinha `ensureRowCapacity`, mas **nada equivalente para colunas**, e o `initSheets` grava
o cabeçalho com `values.update` em `A1`. Uma aba `CUSTOS` cuja grade tivesse exatamente 16 colunas
faria a 17ª estourar a grade e **derrubar o boot — na web e em toda instalação desktop de uma vez**.
Abas criadas pelo Google nascem com 26 colunas, então provavelmente passaria; como a planilha não é
verificável daqui (chave de dev revogada), entrou um guard: uma leitura de metadados e, se preciso,
um único `batchUpdate` alargando a grade das abas defasadas.

### Detalhe favorável que vale registrar

`montarLinha` devolve **15 colunas** numa aba que agora tem **17**, e o `values.update` escreve só de
`A` até `O`. É por isso que editar um custo pela tela nunca apagou a `CHAVE_NFE` — e o
`UUID_RECORRENTE` herda a mesma proteção de graça: **editar um custo gerado preserva o rastro**. Por
isso o serviço novo monta a própria linha em vez de reaproveitar o `montarLinha` (que, além disso,
rejeita nota vazia); mexer nele para devolver 17 colunas quebraria essa preservação.

### Matemática de recorrência duplicada de propósito

O cálculo das ocorrências precisa existir nos dois lados: no backend para gerar, no frontend para
desenhar o calendário sem uma ida ao servidor a cada troca de mês. O backend não pode importar de
`frontend/src` (essa pasta não é empacotada junto dele no Electron), então são dois arquivos
espelhados — `backend/src/utils/recorrencia.js` (canônico) e `frontend/src/utils/recorrentesCalc.js`.
Contra a deriva silenciosa, a validação inclui um **teste de paridade** que roda a mesma bateria nos
dois módulos e exige resultado idêntico.

Duas armadilhas tratadas no cálculo: **aritmética por índice de mês** (somar meses no índice e só
então resolver o dia — somar sobre a data já encurtada faria um template do dia 31 cair no dia 28
para sempre depois de um fevereiro) e **salto direto** até a janela visível (um template diário de
2015 não pode custar milhares de iterações para desenhar agosto de 2026).

### PARTE 1 — limite de exibição na listagem de Custos

Sem filtro, a tabela renderiza só os **100 lançamentos mais recentes** (`DATA_NOTA` desc, com
comparador **por valor** — `DD/MM/YYYY` como texto ordena errado), com uma nota discreta abaixo do
título. Qualquer filtro ativo remove o limite e mantém a ordem da planilha, como sempre foi.
**Total e contagem seguem sobre o conjunto filtrado inteiro** (um total que mudasse com o corte de
tela seria mentira) e o **checkbox do cabeçalho marca só as linhas renderizadas** — marcar 7 mil
registros invisíveis e sair aplicando edição em massa neles seria perigoso.

De quebra, a tela passou a aceitar `?mes=MM/YYYY&dia=DD&item=...` na URL: é assim que o "Ver em
Custos" do calendário cai já filtrado na linha certa.

### Changelog técnico — 1.8.0 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/recorrencia.js` | **Novo** — núcleo puro: `FREQUENCIAS`, `calcularOcorrencias`, `aplicarExcecoes`, `dataCorteInicial`, `proximaData`, `ultimoDiaMes` e helpers de data por valor. |
| `src/services/recorrentes.js` | **Novo** — CRUD de templates e exceções (upsert), `pendentes()` (prévia sem gravar), `processar()` (idempotente, um `appendRows` + um `batchUpdate`), `cancelar()`. Sem cache, pela regra da 1.7.1. |
| `src/routes/recorrentes.js` | **Novo** — rotas de caminho fixo antes de `/:uuid`; `POST /:uuid/cancelar` e `DELETE /:uuid` (exclusão definitiva). |
| `src/services/sheets.js` | `CUSTOS` ganhou `UUID_RECORRENTE` (17ª); novas abas `CUSTOS_RECORRENTES` (com `DATA_CORTE`) e `CUSTOS_RECORRENTES_EXCECOES` (com `ACAO`); novo `alargarColunas()` chamado no `initSheets` antes da sincronia de cabeçalho. |
| `src/services/custos.js` | `listar({ dataInicio, dataFim })` — recorte opcional e retrocompatível por `DATA_NOTA`. |
| `src/utils/date.js` | Novo `dataParaMs()` (comparação de datas por valor). |
| `src/routes/custos.js` | `GET /` repassa `dataInicio`/`dataFim`. |
| `src/app.js` | Registra `/api/recorrentes` em `protegidas` — o perfil `leitura` já cai no 403 por método. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/recorrentesCalc.js` | **Novo** — espelho do núcleo do backend (ver acima). |
| `src/pages/Recorrentes.jsx` | **Novo** — calendário (mês/semana/dia), faixa de vencidas, prévia, tabela de recorrências cadastradas, cancelamento e exclusão. |
| `src/components/CalendarioMensal.jsx` | **Novo** — grade de 7 colunas; no telefone vira lista de dias com evento (célula de ~50px não comporta chip). |
| `src/components/CalendarioSemanal.jsx`, `CalendarioDiario.jsx` | **Novos** — visões semana e dia. |
| `src/components/ChipEvento.jsx` | **Novo** — chip compartilhado pelas três visões; ocorrência pulada aparece **riscada** em vez de sumir. |
| `src/components/RecorrenteForm.jsx` | **Novo** — criação/edição do template (combos pesquisáveis de item e fornecedor; sub/categoria/tag só exibidas, pois vêm do item). |
| `src/components/RecorrenteDialog.jsx` | **Novo** — detalhe do evento; a edição pergunta o escopo (**só esta data** → exceção; **esta e as seguintes** → template) e oferece pular/reativar a data. |
| `src/pages/Custos.jsx` | Limite de 100 sem filtro + nota; seleção do cabeçalho restrita às linhas renderizadas; filtros iniciais vindos da URL (`?mes&dia&item`). |
| `src/api/resources.js` | Novo `recorrentesApi`; `custosApi.listarPeriodo`. |
| `src/App.jsx`, `src/components/Layout.jsx` | Rota `/recorrentes` e seção própria 🗓 na sidebar (precedente do Caixa). |
| `src/styles.css` | Bloco `.cal-*` / `.rec-*` (calendário, chips, dialog, faixa) com `min-width: 0` nos filhos das grades — a mesma armadilha da 1.7.1 — e bloco ≤520px; `.custos-limite-nota`. |

### Validação

- **Funções puras — 169/169**, contra os módulos reais, com oráculo independente para as frequências
  em dias: fevereiro, dia 31 sem deriva, 29/02 em bissexto e nos anos comuns, virada de ano,
  `DATA_FIM`, janelas de um dia, `DATA_CORTE` nos quatro casos de borda, exceções `alterar`/`pular`,
  e o salto rápido (500 janelas de um template diário de 2015 em 12ms).
- **Paridade backend × frontend — 112 comparações** sobre 16 templates × 6 janelas: resultado
  idêntico nos dois módulos.
- **Serviço real contra dublês da camada de planilha — 86/86** (a mesma técnica da 1.7.1): a linha
  gravada tem as 17 colunas nas posições certas, item resolvido para descrição, `"Sem Nota"`,
  `CHAVE_NFE` vazia, `UUID_RECORRENTE` correto; **idempotência** (processar duas vezes não duplica);
  **custo excluído volta à prévia** enquanto o `ULTIMO_LANCAMENTO` continua preenchido; acumulado de
  4 semanas em um único `appendRows`; exceções; classificação lida do item **depois** de o item ser
  reclassificado; item apagado vira erro sem derrubar os outros templates; cancelamento com data
  futura mantendo o template ativo e com data passada inativando; edição preservando `DATA_CORTE` e
  `ULTIMO_LANCAMENTO`; e as 12 rejeições de payload inválido.
- `node --check` OK nos 8 arquivos do backend; `vite build` OK (1276 módulos; único aviso é o de
  tamanho de chunk, pré-existente).
- **NÃO exercitado:** a escrita real na planilha (o `backend/.env` de dev segue com a chave
  revogada) e a **aparência renderizada** — nenhuma tela nova foi vista no navegador.

### Pendências em aberto

- **Teste manual no navegador** (`npm run dev`): criar uma recorrência, ver o calendário nas três
  visões, clicar em "Colocar em dia" e conferir a linha na planilha com o `UUID_RECORRENTE`
  preenchido; excluir esse custo e ver a data voltar à prévia; testar no iPhone a lista compacta.
- **Repor o `GOOGLE_CREDENTIALS_JSON`** do `.env` local — é o que destrava o teste acima.
- **Conferir a criação das duas abas novas e da 17ª coluna** no primeiro boot (o `alargarColunas`
  cuida da grade, mas isso não foi observado contra a planilha real).
- **Deploy da 1.8.0 — os dois destinos.** Houve mudança de backend e de frontend: na VM `git pull` +
  `pm2 restart kampeki` **e** `npm run build` no Windows + `scp` do `dist` (o destino termina em
  `/frontend/`, **não** em `/frontend/dist`); para o Windows, tag `v1.8.0` + release.
- 🔴 **CORS ainda com wildcard** — aberto desde a **1.5.2**.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do DuckDNS.

### Ajustes pós-revisão do gestor (mesma sessão, 1.8.0)

Quatro pontos levantados ao ver a tela funcionando. Tudo frontend.

**1. 🔴 O calendário reescrevia o passado ao editar a recorrência.** Este era o problema sensível:
ao alterar o valor de um template, as ocorrências **já lançadas** passavam a exibir o valor novo,
embora em `CUSTOS` estivesse gravado o antigo. A causa é que cada chip calculava
`QTD × VALOR_UNIT` **do template atual**, sem olhar o que foi de fato gravado.

Corrigido na raiz, não com aviso: os custos do intervalo visível passaram a ser buscados
**sempre** (antes, só com a flag "mostrar todos os custos" ligada) e são indexados pelo
`UUID_RECORRENTE`. Uma ocorrência com linha correspondente em `CUSTOS` exibe **o que está gravado**
— valor, quantidade, fornecedor, nota e classificação —; as futuras seguem o template. Quando os
dois divergem, o detalhe explica: *"os valores acima são os efetivamente lançados nesta data; a
recorrência hoje prevê R$ X"*.

Dois ganhos de tabela: o ✓ deixou de ser heurística (`data <= ULTIMO_LANCAMENTO` cruzado com a lista
de pendentes) e passou a ser fato — **existe linha, foi lançado** —, e ligar a flag ficou
instantâneo, porque ela agora só decide se os custos **não recorrentes** também aparecem. O preço é
uma chamada a `GET /custos?dataInicio&dataFim` por troca de período; correção de valor exibido vale
mais que a requisição.

> Limitação registrada: se alguém editar a **data** de um custo gerado direto na tela de Custos, o
> `UUID_RECORRENTE` continua apontando para a data original e a ocorrência volta a aparecer como não
> lançada.

**2. Teto de chips por dia, com o dia completo a um clique.** Com a flag ligada, um dia de compras
enchia a célula e esticava a linha inteira da grade. Agora a célula do mês mostra no máximo **3**
lançamentos (a coluna da semana, 6) e um rodapé "+N lançamentos"; **clicar em qualquer ponto do dia**
abre a dialog com a lista completa — inclusive em dia vazio, que responde "Nenhum lançamento neste
dia" em vez de não fazer nada. Como a lista de cada dia já chega com os **recorrentes primeiro**, o
corte nunca esconde uma recorrência para mostrar um custo avulso. O chip para a propagação do clique,
senão abriria o evento e o dia ao mesmo tempo.

**3. Filtros na tabela de recorrências.** Busca por descrição/item/fornecedor, frequência e situação
(ativas/encerradas), com contador `X de Y` e "Limpar filtros". O **calendário ficou intacto**, como
pedido: ele é a visão do período, não uma lista filtrável.

**4. Interruptor no lugar do checkbox.** "Mostrar todos os custos" virou um switch no tema da marca
(`.rec-switch`) — o checkbox nativo é desenhado pelo SO e destoava, o mesmo motivo que levou o
`<datalist>` a virar `SearchableSelect` na 1.7.

Validação: `vite build` OK (1276 módulos). Backend inalterado neste ajuste.

### Volta na dialog e passada de telefone (1.8.0)

**"← Voltar ao dia".** Abrir um lançamento a partir da lista do dia fechava a lista, e o único
caminho era "Fechar" — que devolvia a pessoa ao calendário, perdendo o dia que ela estava
conferindo. A dialog passou a receber o dia de origem e mostra **"← Voltar ao dia"** quando veio de
lá (quando o clique foi direto num chip do calendário, o botão não aparece — não há para onde
voltar). Mesma lição do `DrillPeriodoModal` da 1.5.3: caminho de volta explícito, não só o Fechar.

**Telefone.** O módulo já nascia com os dois pontos de corte do app (≤820px a semana vira coluna
única; ≤520px a visão mês vira lista de dias, via `useTelaEstreita`, fixada nos **mesmos 520px** do
CSS — a armadilha da 1.7.1). O bloco global de ≤520px já cuidava de campos em largura total, modais
de tela cheia, `font-size: 16px` nos inputs (sem o zoom automático do iOS) e alvos de toque nos
`.btn`. Faltava o que é específico do módulo, agora incluído:

- toolbar sem o empurrão para a direita (o `.spacer` some) e com botão, switch e total em largura
  total;
- **alvos de toque** no chip de evento e no cabeçalho do dia — nenhum dos dois é `.btn`, então a
  regra global de 40px não os alcançava (o mesmo detalhe que o alternador do Caixa exigiu na 1.7.1);
- tabelas do módulo com `white-space: nowrap` e teto de largura em Descrição/Item: a rolagem fica
  **dentro** do `.table-wrap`, nunca na página;
- linhas da dialog empilhando rótulo e valor, que em 390px é o que mantém a leitura confortável.

`vite build` OK. **Não verificado:** a aparência renderizada — nada disso foi visto num aparelho nem
no DevTools; é o mesmo item que já consta nas pendências da versão.

---

## Fechamento da sessão 07/08/2026 — **onde o trabalho parou** (1.8.0)

> Ponto exato de retomada: **o código está pronto e a versão subida para 1.8.0, mas nada foi
> commitado**. O gestor está na **bateria de teste manual** antes de publicar para o cliente. Tudo
> abaixo existe na working tree.

### Estado

| Frente | Situação |
|---|---|
| Backend (recorrentes + coluna nova + filtro de período) | **Pronto**, `node --check` OK |
| Frontend (módulo Recorrentes + paginação de Custos) | **Pronto**, `vite build` OK (1276 módulos) |
| `desktop/package.json` e `frontend/package.json` | **1.8.0** |
| Commit / tag / release | **Não feitos** — é o passo seguinte ao teste |
| Notas da versão para o cliente | `ReleaseNotes/ReleaseNotes_1.8.0_Kampeki_Finance.html` (**nova**) |

**Arquivos novos (11):** `backend/src/utils/recorrencia.js`, `backend/src/services/recorrentes.js`,
`backend/src/routes/recorrentes.js`, `frontend/src/utils/recorrentesCalc.js`,
`frontend/src/pages/Recorrentes.jsx`, `frontend/src/components/` → `CalendarioMensal.jsx`,
`CalendarioSemanal.jsx`, `CalendarioDiario.jsx`, `ChipEvento.jsx`, `RecorrenteForm.jsx`,
`RecorrenteDialog.jsx`.

**Alterados (11):** `backend/src/services/sheets.js`, `backend/src/services/custos.js`,
`backend/src/utils/date.js`, `backend/src/routes/custos.js`, `backend/src/app.js`,
`frontend/src/pages/Custos.jsx`, `frontend/src/api/resources.js`, `frontend/src/App.jsx`,
`frontend/src/components/Layout.jsx`, `frontend/src/styles.css`, mais os dois `package.json`.

### O que já está provado — e o que **não** está

Provado por teste automatizado: **169/169** nas funções puras, **112** comparações de paridade
backend × frontend, **86/86** no serviço real contra dublês da planilha (incluindo idempotência e o
custo excluído voltando à prévia). Compilação verde nos dois lados.

**Não exercitado, e é exatamente o que a bateria de teste cobre:** a **escrita real na planilha** (o
`backend/.env` de dev segue com a chave revogada) e a **aparência renderizada** — nenhuma tela nova
foi vista em navegador ou aparelho.

### Bateria de teste — roteiro sugerido

Pré-requisito: repor o `GOOGLE_CREDENTIALS_JSON` no `backend/.env` (chave rotacionada). Sem isso o
app sobe mas não lê a planilha.

**1. Primeiro boot (estrutura da planilha)** — subir o backend e conferir na planilha: as abas
`CUSTOS_RECORRENTES` e `CUSTOS_RECORRENTES_EXCECOES` criadas com cabeçalho, e a coluna
**`UUID_RECORRENTE`** como 17ª de `CUSTOS`. É o passo que exercita o `alargarColunas`.

**2. Ciclo completo de uma recorrência** — cadastrar uma mensal com data de início **no passado** →
conferir que **nada retroativo** aparece pendente → "Colocar em dia" → conferir na planilha a linha
com `UUID_RECORRENTE` preenchido, `VALOR_TOTAL` certo e a classificação vinda do item.

**3. Idempotência** — clicar em "Colocar em dia" de novo: deve lançar **zero**.

**4. Custo excluído volta** — apagar em Custos o lançamento gerado e recarregar Recorrentes: a data
precisa **voltar à prévia** (é o teste do `UUID_RECORRENTE` como trava real).

**5. O passado não muda** — editar o valor da recorrência e conferir que a ocorrência **já lançada**
segue exibindo o valor antigo no calendário, com o aviso de divergência no detalhe, enquanto as
futuras já mostram o novo.

**6. Exceções** — "Pular esta data" (a ocorrência fica riscada e não é lançada) e "Só esta data"
(valor próprio numa ocorrência, sem afetar as demais).

**7. Cancelamento** — cancelar a partir de uma **data futura**: a recorrência precisa continuar
lançando até lá; cancelar a partir de uma data passada encerra na hora.

**8. Custos** — abrir a tela sem filtro (100 linhas + nota, total e contagem sobre o conjunto
inteiro) e com filtro (some o limite). Conferir o "Ver em Custos" a partir do calendário, que chega
com mês/dia/item já filtrados.

**9. Telefone (iPhone 14 ou DevTools)** — visão mês como lista de dias, chips e cabeçalho de dia
confortáveis ao toque, **página sem rolagem horizontal** (arrastar o fundo fora do card não deve
mover nada) e a dialog do dia cabendo na tela.

### Depois do teste — publicação

1. Commit dos 22 arquivos + a documentação.
2. `git tag -a v1.8.0` e push da tag → GitHub Actions → **publicar** o release (rascunho não
   atualiza ninguém).
3. **Web (VM):** `git pull` + `pm2 restart kampeki` **e** `npm run build` no Windows + `scp` do
   `dist` (destino termina em `/frontend/`, **não** em `/frontend/dist`). Houve mudança de backend
   **e** de frontend — os dois destinos precisam ser atualizados.
4. Enviar ao cliente o `ReleaseNotes_1.8.0_Kampeki_Finance.html`.

### Pendências herdadas (não tocadas nesta sessão)

- 🔴 **CORS ainda com wildcard** (`app.use(cors())`) — aberto desde a **1.5.2**; é a pendência de
  segurança mais antiga, e o app está na internet.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do DuckDNS.
- **Cache sem TTL** em Fornecedor/Tag/Itens — defeito conhecido e aceito desde a 1.7.1.

### Correções da bateria de teste no telefone (1.8.0)

Dois defeitos vistos no aparelho, ambos de apresentação.

**1. A visão mês escondia os dias sem lançamento.** A lista compacta do telefone só desenhava os
dias **com** evento, então o mês aparecia furado (as datas simplesmente sumiam) e um mês sem nada
virava uma única frase. Agora ela lista **todos os dias do mês**, como a visão semana sempre fez:
dia vazio aparece com "—", em tom mais discreto e com menos altura, para 31 linhas não virarem uma
parede. Tocar em qualquer dia — cheio ou vazio — abre a lista completa dele. Some o estado de
expandir/recolher: com a dialog do dia, ele virou um caminho a mais para a mesma informação.

**2. Os modais ficavam colados no topo.** O bloco de ≤520px trazia
`.modal-backdrop { align-items: flex-start }`, com o comentário de que centralizar cortaria o
conteúdo alto. A premissa não se sustenta aqui: o `.modal` tem `max-height: calc(100dvh - 20px)` e
rolagem própria, então **nunca é mais alto que o backdrop** — não há o que cortar. O efeito
colateral era um modal curto (o detalhe de um lançamento) jogado no canto de cima, com meia tela
vazia embaixo. Voltou a centralizar, herdando a regra base; o teto de altura e a rolagem interna
continuam valendo para os modais longos.

`vite build` OK. Backend inalterado.

### Visão mês no telefone — grade no modelo do Calendário do iPhone (1.8.0)

A lista vertical de dias (mesmo mostrando todos, como no ajuste anterior) obrigava a rolar o mês
inteiro para achar uma data. Trocada por uma **grade compacta**, no modelo do app Calendário do
iPhone: os dias **lado a lado, semana a semana**, cada célula com o número e, quando há lançamento,
um **ponto colorido** embaixo. Tocar no dia abre a lista completa dele (a dialog que já existia).

O ponto tem cor por **prioridade**, não por contagem — o que ainda vai ser lançado fala mais alto
que o que já foi:

| Cor | Significa |
|---|---|
| Coral | há recorrente **a lançar** naquele dia |
| Coral esmaecido | só recorrente **já lançado** |
| Areia | só **custo avulso** (com a flag ligada) |

O dia de hoje ganha o círculo cheio, como no iPhone — inclusive quando não tem nada. Células com
`aspect-ratio: 1/1` e mínimo de 44px dão o alvo de toque; em 390px a coluna fica com ~50px, onde
**nenhum chip caberia** — é justamente por isso que o marcador é um ponto, em vez de tentar caber o
incabível. A legenda do rodapé vira bolinha no telefone, para explicar a tela que está à frente.

As regras da lista anterior (`.cal-lista-mobile`, `.cal-dia-mobile*`) foram **removidas** do
`styles.css` junto com o código que as usava — nada de CSS órfão (verificado: zero referências).

`vite build` OK. Backend inalterado. As notas da versão ganharam um parágrafo descrevendo essa tela.

---

## Atualizações — 08/08/2026 — **Fim do cache em memória (dados desatualizados nos cadastros)**

> Sintoma relatado pelo gestor, idêntico na VM e no desktop: **Fornecedor, Tag e Itens
> ficavam congelados**. O app parecia carregar as tabelas ao abrir e só buscar de novo
> quando ele mesmo alterava algo — enquanto **Custos sempre vinha atualizado**.

### A causa (era exatamente o que o sintoma sugeria)

`services/cache.js` guardava as listas de `fornecedores`, `tags` e `itens` num `Map`
em memória, **sem TTL**, invalidado à mão a cada escrita. O defeito não é o cache em
si: é que **a invalidação só acontece no processo que recebeu a escrita**, e o app
roda em vários processos independentes — a VM da web **mais** um backend embutido em
**cada** instalação do desktop. Consequência prática:

| Onde a mudança foi feita | Quem via | Quem não via (até reiniciar) |
|---|---|---|
| Desktop A | Desktop A | a web e todos os outros desktops |
| Web (VM) | a web | todos os desktops |
| Direto na planilha | ninguém | todos |

Custos escapava porque `custos.js` nunca teve cache — é a regra que saiu da 1.7.1 (e
que `folha`, `caixa` e `recorrentes` já seguiam). Ela simplesmente **nunca tinha sido
aplicada aos cadastros**.

### Segunda causa, no mesmo sintoma: o catálogo de subcategorias

`categoriaDe()` precisa ser **síncrono** (é chamado no meio do fluxo de custos), então
o mapa de subcategorias vive em memória (`dynamicMap`, em `utils/switch-categoria.js`)
e era carregado **uma vez, no boot**. Uma subcategoria criada ou movida em outra
máquina não aparecia no select — e, pior, podia ser **rejeitada como "Subcategoria
desconhecida"** ao cadastrar um item.

Como tornar `categoriaDe` assíncrono contaminaria meia dúzia de fluxos, a saída foi
manter o mapa em memória e **reler a aba nos pontos que dependem dele**:
`subcategoria.sincronizar()` — leitura barata que, se falhar, **preserva o mapa atual**
(um mapa um pouco velho é melhor que nenhum).

### Como ficou

- **`services/cache.js` foi apagado.** Nenhum serviço tem cache: todo `listar()` lê a
  planilha, como Custos sempre fez. Era o pedido literal — "todas as abas devem
  funcionar como a de Custos".
- `sincronizar()` roda em `subcategoria.listar()` / `listarGestao()` e em todo fluxo
  que deriva categoria de subcategoria: `itens.criar/atualizar/atualizarEmMassa/
  importarLote`, `custos.importarLote` e os três `classificar*` de `custos.js`.
- `GET /api/itens/subcategorias` virou assíncrona (antes respondia direto da memória,
  sem tocar na planilha).

**Preço, assumido conscientemente:** abrir uma tela de cadastro passou a custar uma
leitura da API do Sheets (~1 chamada, algumas centenas de ms) — o mesmo custo que a
tela de Custos sempre teve. As escritas ganham no máximo uma leitura extra (a aba
SUBCATEGORIA, pequena). O teto a vigiar é a cota do Google (~60 leituras/min por
service account); com o uso atual não chega perto. Se um dia incomodar, a saída **não**
é voltar ao cache local — é TTL curto ou invalidação compartilhada entre processos.

### Changelog técnico — 08/08/2026 (por arquivo, tudo backend)

| Arquivo | O que mudou |
|---|---|
| `src/services/cache.js` | **Removido** |
| `src/services/fornecedor.js` | `listar()` sem cache; sem `invalidate` |
| `src/services/tag.js` | idem |
| `src/services/itens.js` | idem + `sincronizarSubcategorias()` em `criar`, `atualizar`, `atualizarEmMassa` (ramo SUB_CATEGORIA) e `importarLote` |
| `src/services/custos.js` | Sem `invalidate`; `sincronizarSubcategorias()` em `importarLote`, `classificarItem`, `classificarItensEmLote`, `classificarItensLoteVariado` |
| `src/services/recorrentes.js` | Sem `invalidate`; comentário da regra atualizado |
| `src/services/subcategoria.js` | Novo `sincronizar()`; `listar()` virou **async** e relê a aba; `listarGestao()` também |
| `src/routes/itens.js` | `GET /subcategorias` virou assíncrona |

Frontend **inalterado** — ele nunca guardou lista nenhuma; cada página já buscava
tudo ao montar (por isso Custos parecia "certo" e o resto não).

### Validação

- Teste com **dublês da camada de planilha** (`node --test --experimental-test-module-mocks`),
  simulando duas máquinas: leitura repetida vai à planilha nas duas vezes; fornecedor,
  tag, item e subcategoria criados "por outra máquina" aparecem sem reiniciar; uma
  subcategoria nova é aceita ao cadastrar item; e mover a subcategoria de categoria em
  outra máquina passa a valer na hora.
- O mesmo teste foi rodado **contra o código anterior** (worktree em `HEAD`) e **falha**
  nos dois pontos — confirma que ele pega o defeito, e não só o passa.
- `node --check` OK nos 26 arquivos do backend.
- **NÃO exercitado:** a planilha real (o `.env` de dev segue com a chave revogada).

> Os testes ficaram fora do repositório (foram escritos em pasta temporária). Vale
> promovê-los a `backend/test/` — seria a primeira suíte versionada do projeto, que a
> §22.3 do manual técnico aponta como o maior risco para evoluir sozinho.

### Sobre a aba **Folha**, citada no relato

`folha.js` **nunca teve cache** — lê `FOLHA` + `CUSTOS` a cada chamada. O que nela
podia estar desatualizado era o **select de Tag** (que vinha do cache de tags) e,
indiretamente, a classificação vinda do catálogo de subcategorias. Ambos entram na
correção. Se a listagem de Folha ainda parecer velha depois disso, a causa é outra e
precisa de um caso concreto (o que foi lançado, onde, e o que a tela mostrou).

---

## Atualizações — 08/08/2026 (parte 2) — **Recorrentes com duas telas abertas**

> Cenário relatado: web (VM) e desktop abertos ao mesmo tempo. "Colocar em dia" numa
> tela lança certo; a outra segue mostrando as ocorrências como pendentes. Clicar nela
> **não duplica** (a idempotência funcionou — respondeu "0 lançamentos"), mas ao abrir
> Custos apareceu **um erro e nenhuma linha**, e só fechando o desktop e recarregando a
> página da VM as coisas voltaram ao normal.

### 1. 🔴 O erro que parecia perda de dados

A idempotência está correta e não foi tocada: a trava é o `UUID_RECORRENTE` em `CUSTOS`,
verificada na hora do clique, não o estado da tela. Duas telas clicando é justamente o
caso que ela cobre — e cobriu.

O que estava errado é o que aconteceu **depois**. Sem a mensagem exata não dá para
cravar a origem da falha, mas a mais provável é a API do Google recusando uma leitura
num pico (**429**, cota estourada — o limite é por service account, e a VM mais cada
desktop compartilham a mesma; "colocar em dia" nas duas telas dispara uma rajada de
leituras) ou uma oscilação 5xx. O tratamento disso é que era ruim, em três camadas:

| Camada | Antes | Agora |
|---|---|---|
| Chamada ao Google | uma tentativa; qualquer soluço vira erro | **retentativa com backoff exponencial + jitter** (500ms/1s/2s) para 429, 5xx e quedas de conexão |
| Resposta da API | 429 do Google virava **HTTP 400** com o texto cru | vira **429/503** com texto claro: *"nenhum dado foi perdido, tente de novo em instantes"* |
| Tela de Custos | erro ia para o estado dos **modais** (invisível na listagem) e a tabela dizia "Nenhum lançamento" | faixa vermelha acima da tabela, com motivo, a frase que desarma o susto e **"↻ Tentar de novo"**; a tabela vazia passa a dizer *por que* está vazia (erro, filtro ativo, ou realmente vazia) |

**O que NÃO é repetido, de propósito:** `spreadsheets.batchUpdate` — a chamada
estrutural (`deleteDimension`, `insertDimension`, `addSheet`). Repetir uma exclusão de
linhas que já tinha funcionado apagaria **outras** linhas. As leituras e os
`values.update` são repetíveis porque gravam em faixas fixas já calculadas (o projeto
nunca usa `values.append`), então repetir reescreve as mesmas células.

Também: `fetch` que nem chega ao servidor (backend fora do ar, desktop fechado) deixou
de mostrar "Failed to fetch" e passa a dizer que é falta de conexão — e que o dado
continua na planilha.

### 2. A tela não mostrava que já tinha lançado

Defeito real, e a causa é específica: `acao()` chamava `carregar()`, que rebusca
templates, exceções, itens, fornecedores e **pendentes** — mas **não os custos**. E o ✓
do calendário vem dos custos (é a regra da própria 1.8.0: "existe linha em `CUSTOS`,
foi lançado"). Resultado: a faixa de vencidas zerava e os chips continuavam mentindo.

Os custos eram buscados só num `useEffect` preso a `[de, ate]`, que não dispara depois
de processar. A busca virou `carregarCustos()` e entra em **toda** ação do módulo
(lançar, editar, cancelar, excluir) — todas mexem em `CUSTOS`.

### 3. Botão "↻ Atualizar"

Igual ao do Caixa (1.7.1), no mesmo par: botão + hora da última leitura ("sem a hora,
clicar quando nada mudou não dá sinal de que a busca aconteceu"). Relê recorrências,
pendentes e os custos do período. É **leitura**, então vale também para o perfil de
consulta — que é justamente quem mais precisa ver o dado novo. É a resposta direta ao
cenário de duas telas: a que não processou se atualiza sem F5 e sem sair do módulo.

### Changelog técnico — 08/08/2026 (parte 2)

| Arquivo | O que mudou |
|---|---|
| `backend/src/config/google.js` | `comRetry()` + `envolverComRetry()`: o cliente do googleapis é devolvido com a **mesma forma**, com retentativa em `values.get/update/batchUpdate` e `spreadsheets.get`. `spreadsheets.batchUpdate` fica de fora |
| `backend/src/app.js` | Handler de erro traduz 429/5xx do Google em 429/503 com texto próprio. Outros códigos seguem virando 400 **de propósito** (um 401 faria o front achar que a sessão expirou e jogar na tela de login) |
| `frontend/src/api/client.js` | Falha de rede no `fetch` vira mensagem legível |
| `frontend/src/pages/Recorrentes.jsx` | `carregarCustos()`; `acao()` recarrega custos junto; botão "↻ Atualizar" + `atualizadoEm` |
| `frontend/src/pages/Custos.jsx` | Estado `erroCarregar` separado do `error` dos modais; faixa `.load-error` com "Tentar de novo"; mensagem de vazio explica o motivo |
| `frontend/src/styles.css` | `.load-error*`, `.rec-atualizado` (+ regra de ≤520px) |

### Validação

- **Teste da retentativa** (dublê do `googleapis`, 5 asserções): repete 429/503/`ECONNRESET`
  até passar; **não** repete erro 400; desiste em 4 tentativas propagando o erro; e
  **`spreadsheets.batchUpdate` não é repetido nem uma vez** — a asserção que protege
  contra apagar linha por retentativa.
- Teste do cache (08/08 parte 1) segue verde; `node --check` OK; `vite build` OK (1276 módulos).
- **NÃO exercitado:** a planilha real e a aparência das telas novas.

### Pendência ligada a este relato

Se o erro em Custos voltar a acontecer, **a mensagem agora é específica** (429, 503,
sem conexão, ou outra) e o backend a registra com o status no log. É o que falta para
fechar o diagnóstico com certeza em vez de probabilidade.

> Limitação conhecida que este ajuste **não** cobre: duas máquinas clicando em "Colocar
> em dia" no mesmo instante calculam a primeira linha livre de `CUSTOS` separadamente e
> podem escrever por cima uma da outra (`appendRows` não tem trava). É o "sem controle
> de concorrência" da §22.2 do manual técnico, inerente a usar planilha como banco.

---

## Atualizações — 09/08/2026 — **Cota do Google estourando (429) — janela de leitura**

> `Quota exceeded for quota metric 'Read requests' and limit 'Read requests per minute
> per user'`. Aparece ao abrir o app numa máquina e, logo em seguida, na outra.

### O que aconteceu — e a parte que é minha

O limite é de **60 leituras por minuto por service account**, e a VM da web mais **cada**
instalação desktop dividem **a mesma**. Uma tela custa caro: Custos são 7 leituras,
Recorrentes 10 (a mesma aba lida várias vezes na mesma carga — `CUSTOS` aparece na
listagem, no "itens a classificar" e no `pendentes`). Somando o boot e duas máquinas
abrindo em seguida, passa de 60 com folga.

**A remoção do cache (08/08) empurrou isso por cima da linha:** cada tela ganhou ~4
leituras. O diagnóstico daquele dia estava certo — o cache eterno era um defeito real —,
mas a conta de cota não foi feita, e o limite por usuário é bem mais apertado do que eu
supus ao dizer que "o uso atual não chega perto". Não chegava antes; passou a chegar.

### A correção — cortar leitura, não voltar a servir dado velho

Duas defesas em `sheets.js`, na função que lê as linhas:

| Mecanismo | O que faz | Envelhece o dado? |
|---|---|---|
| **single-flight** (`emVoo`) | leituras **idênticas e simultâneas** compartilham a mesma promessa | **Não** — é a mesma resposta que já estava a caminho |
| **janela** (`SHEETS_READ_TTL_MS`, padrão **10s**) | releitura da mesma aba dentro de segundos reaproveita o resultado | Sim, por **segundos** |

A janela **não** é o cache removido em 08/08. Aquele valia até o processo reiniciar
(dias, na prática) e só era invalidado no processo que escreveu. Esta vale 10 segundos,
é **descartada na hora em qualquer escrita local** (quem grava vê o próprio dado) e é
**furada de propósito** pelo botão "↻ Atualizar" (cabeçalho `X-Kampeki-Fresh` →
`limparJanela()` no `app.js`). `SHEETS_READ_TTL_MS=0` desliga.

**Medição** (sequência Dash Custos → Custos → Recorrentes → Dash Folha):

| | Leituras |
|---|---|
| Antes | **20** |
| Depois | **8** |

Duas máquinas abrindo em seguida: 40 → 16. Bem abaixo dos 60/min.

### 🔴 A regra que sustenta a segurança disso

`fresh: true` em **tudo que calcula posição de linha** — `appendRow`/`appendRows` (a
primeira linha livre) e `findRowByUuid`, `updateRowByUuid`, `updateColumnForUuids`,
`updateCellsByUuid`, `deleteRowsByUuid`, `deleteRowByUuid` (o `_row` de cada registro).
Uma contagem de linhas com segundos de atraso **escreveria por cima de lançamentos
bons**, ou apagaria a linha errada. Consulta pode envelhecer; índice de linha, não.
Está coberto por teste (o append escreve na linha 8 mesmo com a janela quente dizendo
que a aba tinha 2 linhas).

### Changelog técnico — 09/08/2026

| Arquivo | O que mudou |
|---|---|
| `backend/src/services/sheets.js` | `buscarRows` + `getRows(tab, { fresh })` com single-flight e janela; `limparJanela(tab?)` exportado; `getObjects(tab, opcoes)`; `fresh: true` nas 7 primitivas que usam posição de linha; `limparJanela` em **toda** escrita (8 pontos) |
| `backend/src/app.js` | Middleware que limpa a janela quando vem `X-Kampeki-Fresh` |
| `frontend/src/api/client.js` | `api.get(path, { fresh })` → manda o cabeçalho |
| `frontend/src/api/resources.js` | `opcoes` repassado em `crud().listar`, `custosApi.listarPeriodo`, `itensAClassificar`, `recorrentesApi.pendentes`/`excecoes` |
| `frontend/src/pages/Recorrentes.jsx`, `Caixa.jsx`, `Custos.jsx` | "↻ Atualizar" e "↻ Tentar de novo" pedem `fresh` (e o `onClick` deixou de passar o evento como argumento) |

### Validação

- **Teste da janela — 6 asserções:** leituras simultâneas viram uma só; releitura dentro
  da janela não chama a API; depois da janela chama; escrita invalida na hora;
  `limparJanela()` força releitura; e **o append calcula a linha certa com a janela
  desatualizada** (a asserção que protege contra sobrescrever dado).
- Os testes de 08/08 (cache e retentativa) seguem verdes. `node --check` OK; `vite build` OK.
- **Medição** com dublê da camada de rede: 20 → 8 leituras na sequência de 4 telas.
- **NÃO exercitado:** a planilha real.

### Ainda vale fazer no Google Cloud

O limite de 60/min é o **padrão** do projeto e pode ser aumentado no console
(APIs e Serviços → Google Sheets API → Cotas → *Read requests per minute per user*).
Com a janela, o app cabe folgado nos 60; subir o limite é a margem para quando entrarem
mais usuários. Projeto: `154397228132`.

### Recorrências cadastradas no telefone — tabela vira lista de cartões (09/08/2026)

A tabela tem **9 colunas** com `white-space: nowrap`, a de ações presa à direita
(`sticky-actions`) e três botões só de emoji em `btn-sm`. Em 390px isso vira rolagem
lateral para ler qualquer linha e alvos de toque pequenos demais para agir com o
polegar. Espremer não resolvia — é a mesma situação da visão mês, onde nenhum chip cabe
numa célula de 50px: **abaixo de certa largura, muda-se a forma, não o tamanho**.

Em ≤520px (o mesmo `estreita`/`useTelaEstreita` do resto do módulo, fixado nos mesmos
520px do CSS) cada recorrência vira um **cartão**:

- **título + situação** na primeira linha (o título quebra em várias linhas em vez de
  cortar com "…" — numa lista de custos fixos é justamente o fim do nome que distingue
  dois lançamentos parecidos);
- **item** logo abaixo, em tom secundário;
- **valor em destaque** com a frequência ao lado;
- **Próximo / Início / Fim** numa grade de colunas automáticas — com "Próximo" (ativa)
  dá três colunas, sem ele dá duas, sem precisar de regra para cada caso;
- **ações com rótulo** ("✏ Editar", "⛔ Cancelar", "🗑 Excluir"), dividindo a linha por
  igual, com 40px de altura — o alvo de toque que a regra global só garante para `.btn`.

Recorrência encerrada fica com `opacity: .72`: sai do foco sem sair da lista.

Os **filtros** da seção também mudaram: "Buscar" ocupa a linha inteira e frequência +
situação dividem a seguinte. Empilhados (regra geral de `.toolbar .field`), os três
empurravam a primeira recorrência para fora da tela.

A tabela continua **intacta** no desktop — o cartão só existe abaixo de 520px.

`vite build` OK (1276 módulos); backend inalterado. Verificado que toda classe nova
(`.rec-card*`) tem regra correspondente — nada de CSS órfão, nos dois sentidos.
**Não verificado:** a aparência renderizada — não foi vista em aparelho nem no DevTools.

---

## Fechamento da versão **1.8.1** — 09/08/2026

> A 1.8.0 **nunca chegou ao cliente** (a tag `v1.8.0` não foi publicada). O que sai é uma
> entrega única: o **módulo Recorrentes** da 1.8.0 mais o pacote de correções de 08–09/08.
> `desktop/package.json` e `frontend/package.json` em **1.8.1**.

### O que a 1.8.1 contém

| Frente | Origem | Situação |
|---|---|---|
| Módulo Recorrentes (calendário, prévia, "colocar em dia", exceções, cancelamento) | 1.8.0, 07/08 | Pronto — commit `1471cc9` |
| Limite de 100 na listagem de Custos sem filtro | 1.8.0, 07/08 | Pronto |
| **Fim do cache em memória** (cadastros desatualizados entre máquinas) | 08/08 parte 1 | Pronto |
| **Retentativa + erros legíveis** (429/5xx do Google, falha de conexão) | 08/08 parte 2 | Pronto |
| **Recorrentes atualiza ao lançar** + botão "↻ Atualizar" | 08/08 parte 2 | Pronto |
| **Janela de leitura** (corta a cota do Google pela metade) | 09/08 | Pronto |
| **Recorrências em cartões no telefone** | 09/08 | Pronto |

### A linha do tempo que vale registrar

As três sessões se encadeiam, e o encadeamento é a lição:

1. **08/08 —** o cache eterno dos cadastros foi removido (defeito real: invalidação só
   valia no processo que escreveu).
2. **09/08 —** a remoção **estourou a cota** do Google (429). O diagnóstico da véspera
   estava certo, mas a conta de leituras por tela não tinha sido feita — e o limite por
   service account (60/min) é bem mais apertado do que a estimativa dizia.
3. **09/08 —** a correção não foi voltar atrás, e sim **cortar leitura**: single-flight
   (sem envelhecer nada) + janela de 10s invalidada por escrita local. Medido: **20 → 8**
   leituras numa sequência de 4 telas.

> Regra que ficou: **`fresh: true` em tudo que calcula posição de linha.** É o que separa
> uma economia de chamadas de um bug que sobrescreve lançamentos. Coberta por teste.

### Arquivos tocados desde a 1.8.0 (15)

**Backend (9):** `config/google.js`, `app.js`, `routes/itens.js`, `services/sheets.js`,
`services/custos.js`, `services/itens.js`, `services/fornecedor.js`, `services/tag.js`,
`services/subcategoria.js`, `services/recorrentes.js` — mais `services/cache.js`
**removido**.

**Frontend (6):** `api/client.js`, `api/resources.js`, `pages/Custos.jsx`,
`pages/Recorrentes.jsx`, `pages/Caixa.jsx`, `styles.css`.

**Documentação:** `KAMPEKI_APP_BRIEF.md`, `MANUAL-TECNICO-KAMPEKI-DASH.md` (novo, ainda
**fora do git**), `ReleaseNotes/ReleaseNotes_1.8.0_Kampeki_Finance.html` (atualizado para
1.8.1 — **o nome do arquivo ainda diz 1.8.0**).

### Validação acumulada

| Bateria | Resultado |
|---|---|
| Funções puras de recorrência | 169/169 |
| Paridade backend × frontend | 112 comparações idênticas |
| Serviço de recorrentes contra dublês | 86/86 |
| Cadastros sem cache (duas máquinas) | 7 asserções — e **falha** no código anterior |
| Retentativa do Google | 5 asserções, incluindo "batchUpdate estrutural nunca repete" |
| Janela de leitura | 6 asserções, incluindo "append calcula a linha certa com janela quente" |
| `node --check` (26 arquivos) · `vite build` (1276 módulos) | OK |

**NÃO exercitado:** a **escrita real na planilha** (o `.env` de dev segue com a chave
revogada) e a **aparência renderizada** — nenhuma tela nova foi vista em navegador ou
aparelho. É o mesmo par pendente desde 07/08.

> Os testes seguem em pasta temporária, **fora do repositório**. Promovê-los a
> `backend/test/` continua sendo a maior melhoria disponível (§22.3 do manual técnico):
> hoje são 18 asserções que ninguém consegue rodar de novo sem reescrevê-las.

### Roteiro de publicação (na ordem)

1. **Teste manual** com a credencial reposta — a bateria de 9 passos de 07/08, mais:
   cadastrar um fornecedor na web e vê-lo no desktop **sem reiniciar**; abrir o app nas
   duas pontas em sequência e confirmar que o **429 não volta**; conferir os cartões de
   recorrência no telefone.
2. **Commit** dos 15 arquivos + a documentação (inclusive o manual técnico, que ainda não
   está versionado).
3. **Renomear** `ReleaseNotes_1.8.0_Kampeki_Finance.html` → `..._1.8.1_...` (o conteúdo já
   está em 1.8.1).
4. `git tag -a v1.8.1` + push da tag → GitHub Actions → **publicar** o release (rascunho
   não atualiza ninguém).
5. **Web (VM):** `git pull` + `pm2 restart kampeki` **e** `npm run build` no Windows +
   `scp` do `dist` (destino termina em `/frontend/`, **não** em `/frontend/dist`). Houve
   mudança de backend **e** de frontend.
6. Enviar as notas da versão ao cliente.

### Opcional, mas recomendado antes de escalar

Aumentar a cota no Google Cloud (projeto `154397228132`): *APIs e Serviços → Google Sheets
API → Cotas → Read requests per minute per user*. Com a janela de leitura o app cabe nos
60/min atuais; o aumento é margem para mais usuários simultâneos.

### Pendências herdadas (não tocadas)

- 🔴 **CORS com wildcard** — aberto desde a **1.5.2**; é a pendência de segurança mais
  antiga, e o app está na internet.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar o DuckDNS.
- **Sem trava de escrita concorrente** — duas máquinas gravando no mesmo instante podem se
  sobrescrever (inerente a usar planilha como banco; §22.2 do manual).

---

## Atualizações — 10/09/2026 — versão 1.8.2 — **Filtro de Fornecedor nos dashboards + valor unitário na edição em massa**

> Dois pedidos do gestor, independentes entre si: (1) um **filtro de Fornecedor em
> todos os dashboards**, encadeado com os filtros já existentes; e (2) poder editar o
> **valor unitário em massa** na tela de Custos (antes só Tag e Fornecedor).
>
> `desktop/package.json` e `frontend/package.json` em **1.8.2**.

> **Atualização de estado (11/09):** esta versão foi **commitada (`6820d1c`), publicada
> e implantada nos dois destinos** — junto com a 1.8.1, que estava represada. As
> pendências de deploy listadas no fim desta seção estão **fechadas**; a verificação com
> evidência está em "Atualizações — 11/09/2026 — a 1.8.2 está no ar". O que segue aberto
> é o **teste manual com dado real**.

### 1. Filtro de Fornecedor — a regra é a CASCATA

O pedido não é só "ter um filtro": é que a lista oferecida mostre **apenas quem tem
lançamento no recorte já escolhido**. Escolhida a categoria CMV, o campo passa a
oferecer só os fornecedores de CMV; refinando a subcategoria, estreita de novo. Sem
filtro prévio, lista todos.

**O detalhe que faz a cascata funcionar** (e que é fácil errar): as opções são
calculadas sobre a base filtrada por categoria/subcategoria **mas ainda não pelo
próprio fornecedor**. Calcular sobre a base final faria o filtro estreitar a própria
lista — escolhido um fornecedor, ele seria o único visível e não daria para trocar
sem antes limpar a seleção. São duas bases distintas de propósito em cada tela:
`baseOpcoes...` (sem fornecedor, alimenta o campo) e a base final (com fornecedor,
alimenta as visões).

**Multi-seleção, não escolha única.** É o padrão para onde os filtros do app
convergiram (Mês/Subcategoria em Custos na 1.3.1/1.4.1, Tag no Dash Folha na 1.5.1) e
é estritamente mais capaz — um único chip se comporta como seleção única. O campo é o
`SearchableSelect` como **adicionador** (`value=""` + `onPick`), então a busca por
digitação pedida (reduz a lista a cada tecla, sem acento/caixa) vem pronta do
componente, junto com a virtualização que já sustenta listas de 10k+.

**Onde o filtro age:** na **base** de cada dashboard, como o multi-tag do Dash Folha —
todas as visões, KPIs, gráficos, dialogs de detalhe e o **PDF** refletem o recorte.
Na Análise por Período ele entra nos **dois** períodos antes de comparar (senão A e B
seriam recortes diferentes) e, no Dash Custos, também na **janela anterior** da
variação — comparar "um fornecedor agora" com "todos antes" daria variação falsa.

**Auto-limpeza:** fornecedor que sai do recorte (troca de período/mês/categoria) é
removido sozinho da seleção, em vez de deixar o dashboard vazio sem explicação. É a
mesma conduta que o mês e a tag já tinham.

**`(sem fornecedor)`** entra como opção **só quando existe** linha sem fornecedor no
recorte, e vai no topo (é curadoria, não um fornecedor). Em `CUSTOS` é raro — a
importação cadastra `"Sem Fornecedor"` como fornecedor real —, mas os lançamentos
**manuais** da aba `FOLHA` não têm fornecedor nenhum e precisavam continuar acessíveis.

#### A única mudança de backend: a Folha não carregava o fornecedor

O Dash Folha e a aba Folha da Análise por Período não tinham como filtrar por
fornecedor — `custoParaFolha` (folha.js) montava a linha só com
`TAG`/`ITEM_FOLHA`/`VALOR`/`CATEGORIA`, descartando o `FORNECEDOR` do custo de origem.
É a mesma limitação que, na 1.5.3, deixou a aba Folha **fora** do `DrillPeriodoModal`.

Agora o mapa carrega `FORNECEDOR` também. É campo **aditivo** — nenhum consumidor lê
uma forma fixa da linha —, então a Folha, o Dash Folha, o cruzamento e o backup seguem
idênticos onde não usam o campo novo.

> Efeito colateral favorável: com o fornecedor disponível na folha, o drill da aba
> Folha na Análise por Período deixa de ter esse impedimento. Não foi feito nesta
> sessão (segue faltando `NUM_NOTA`/`DATA_NOTA`), mas o caminho encurtou.

#### Sobre "item" na cascata

O pedido cita categoria → subcategoria → **item**. Os dashboards não têm hoje um
*filtro* de item (o item é dimensão de tabela: "Top N itens", dialogs de notas), então
não há o que encadear ali. A cascata foi construída de forma **genérica** — quem monta
a lista de opções passa o recorte já filtrado, qualquer que seja o filtro —, de modo
que um filtro de item, se um dia entrar, encadeia sem tocar neste código. O
comportamento está coberto por teste (`item estreita mais que a subcategoria`).

### 2. Valor unitário **e quantidade** na edição em massa

A barra "Editar em massa" da listagem de Custos só oferecia **Tag** e **Fornecedor**.
Ganhou **Valor unitário** e, no mesmo movimento, **Quantidade** (pedida logo em seguida,
ao ver a primeira funcionando).

**Por que não foi só acrescentar o campo à lista branca:** Tag e Fornecedor são
gravados com `updateColumnForUuids`, que replica **o mesmo valor** numa coluna para
todas as linhas selecionadas. Os dois campos numéricos não podem: o `VALOR_TOTAL`
precisa acompanhar, e ele é `QTD × VALOR_UNIT` — ou seja, **varia por linha**, porque
o **outro fator** varia. Gravar só um deles deixaria totais mentirosos na planilha;
replicar um total único seria pior. A gravação usa `updateCellsByUuid` (a primitiva da
1.3.3, feita para valores diferentes por registro): **1 leitura + 1 escrita**, mesmo
com centenas de linhas — conferido com 200 lançamentos no teste.

**Os dois campos são o mesmo problema espelhado**, então viraram uma função só
(`atualizarNumericoEmMassa`) governada por uma tabela de regras (`CAMPOS_NUMERICOS`):
cada campo declara sua validação, seu **parceiro** (o fator que ele lê de cada linha
para recalcular o total) e o que fazer quando esse parceiro é inválido. Duplicar a
função para QTD teria duplicado junto a regra do total — o lugar exato onde uma
divergência futura passaria despercebida.

| Campo | Aceita | Arredonda | Parceiro lido da linha | Linha pulada quando |
|---|---|---|---|---|
| `VALOR_UNIT` | `>= 0` (zero é válido) | 2 casas (dinheiro) | `QTD` | QTD ausente ou `<= 0` |
| `QTD` | `> 0` (zero não) | **não arredonda** | `VALOR_UNIT` | V. unit ausente ou negativo |

Os dois assimétricos de propósito: quantidade **zero** é rejeitada (mesma regra do
lançamento individual), enquanto valor unitário zero é aceito; e a quantidade **não é
arredondada**, porque fração é legítima (0,333 kg) e cortar em 2 casas mudaria o dado —
só o `VALOR_TOTAL` fecha em 2 casas.

**Regra registrada — o total ajustado à mão cede ao recálculo.** A política da 20/06
permite ajustar o `VALOR_TOTAL` manualmente. Aqui ele é **sempre** recalculado: um
total antigo convivendo com um preço unitário novo seria incoerente, e a incoerência
ficaria invisível na planilha. O modal avisa antes de aplicar.

**Linhas com QTD inválida são puladas, não derrubam a operação.** Sem quantidade não
existe total possível. Elas voltam em `ignorados` e a tela informa quantas foram
puladas, em vez de fechar como se tudo tivesse ido. Se **todas** forem inválidas, a
operação é rejeitada com mensagem própria.

#### Ambiguidade do separador — achada por um teste que estava errado

Escrevi uma asserção esperando que `'1.200'` virasse **1200** na quantidade. Falhou: o
`num()` do serviço devolve **1,2**. O teste é que estava errado, não o código — com
**um separador só**, ele é tratado como **decimal**, que é exatamente a correção de
20/06 para `'1.5'` não virar `15`; só com **os dois** (`1.234,56`) o ponto vira milhar.

Mantido como está (mexer no `num()` mexeria em importação e lançamento), mas a
ambiguidade **importa mais na quantidade** do que no dinheiro — daí o aviso no próprio
modal: vírgula para decimal, e mil e duzentos se escreve `1200`, não `1.200`. Fica
registrado como comportamento herdado e consciente, coberto por teste nos quatro casos
(`1.200` → 1,2; `1.200,5` → 1200,5; `1200` → 1200; `2,5` → 2,5).

### Changelog técnico — 1.8.2 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/folha.js` | `custoParaFolha` passa a carregar `FORNECEDOR` (vazio nos lançamentos manuais da aba FOLHA). Única mudança para viabilizar o filtro na Folha. |
| `src/services/custos.js` | `CAMPOS_MASSA` ganhou `VALOR_UNIT` e `QTD`; nova tabela `CAMPOS_NUMERICOS` (validação, arredondamento, campo parceiro e motivo de pulo por campo) e `atualizarNumericoEmMassa(field, uuids, valor)` — grava o campo **e** o total recalculado por linha via `updateCellsByUuid` (1 leitura + 1 escrita), pula linhas cujo parceiro é inválido e as devolve em `ignorados`. `atualizarEmMassa` roteia para ela; TAG/FORNECEDOR seguem pelo caminho antigo, intactos. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/fornecedorFiltro.js` | **Novo** — núcleo do filtro: `SEM_FORNECEDOR`, `fornecedorDe`, `opcoesFornecedor(rows, escolhidos)` (a cascata), `filtrarPorFornecedor`, `rotuloFornecedor` (rótulo do PDF). Funções puras, testáveis sem React. |
| `src/components/FornecedorFiltro.jsx` | **Novo** — o campo (multi + chips) compartilhado pelos 4 dashboards, para o comportamento ser idêntico em todos. |
| `src/pages/dash/DashCustos.jsx` | `noPeriodoBruto` (sem fornecedor) × `noPeriodo` (com); `baseOpcoesForn`/`opcoesForn` (cascata mês→categoria→subcategoria); auto-limpeza; fornecedor entra na **janela anterior** de `tabelaItens`; chips no "Drill-down ativo"; `drillLabel` (PDF) inclui os fornecedores. |
| `src/pages/dash/DashFolha.jsx` | `baseSemForn` × `base`; cascata sobre período→tags→mês; chips e "Limpar filtros" (antes "Limpar tags"); `filtrosLabel` (PDF e `CruzamentoMesModal`) inclui os fornecedores. |
| `src/pages/dash/DashPeriodo.jsx` | Nas **duas** abas: `aSemForn`/`bSemForn` × `a`/`b`; opções da **união A ∪ B** (fornecedor presente em só um dos períodos continua escolhível — é o que a comparação quer mostrar); auto-limpeza; `filtrosLabel` do PDF. O `DrillPeriodoModal` herda o recorte via `a`/`b`. |
| `src/pages/dash/DashAvancado.jsx` | Filtro no `PeriodFilter`; cascata sobre categoria→subcategoria; nota do gráfico cita os fornecedores ativos. |
| `src/pages/Custos.jsx` | Opções **Valor unitário** e **Quantidade** no modal de edição em massa (input numérico pt-BR, placeholder por campo), validação local por campo (qtd `> 0`, unitário `>= 0`), aviso do recálculo do total, do ajuste manual substituído e da leitura do separador decimal, e relato de linhas puladas. |
| `desktop/package.json`, `frontend/package.json` | `version` 1.8.1 → **1.8.2**. |

### Validação

- **Núcleo do filtro exercitado contra o módulo real — 18/18** (`utils/fornecedorFiltro.js`):
  cascata em cada nível (categoria, subcategoria, **item**), lista cheia sem filtro
  prévio, `(sem fornecedor)` aparecendo **só** quando há linha sem fornecedor,
  escolhidos saindo das opções, multi-seleção como OU, recorte vazio devolvendo lista
  vazia (e não "todos"), e **reconciliação** — somar cada fornecedor isoladamente
  reproduz a base inteira, nenhuma linha some nem conta duas vezes.
- **Edição em massa exercitada contra o `services/custos.js` real, com dublês da
  camada de planilha — 31/31** (mesma técnica da 1.7.1/1.8.0), cobrindo os dois campos:
  - **VALOR_UNIT:** três QTDs diferentes gerando **três totais diferentes** com um único
    unitário (o que uma gravação replicada não conseguiria produzir); 1 leitura + 1
    escrita para **200 lançamentos**; unitário 0 permitido; arredondamento a 2 casas com
    QTD fracionada.
  - **QTD:** três V. unit diferentes gerando **três totais diferentes** com uma única
    quantidade; 1 leitura + 1 escrita para **150 lançamentos**; **quantidade fracionada
    não arredondada** (0,333 continua 0,333, e só o total fecha em 2 casas); **qtd zero
    rejeitada**; V. unit **zero** aceito como parceiro (total 0 legítimo); linha sem V.
    unit válido pulada e reportada com as demais passando.
  - **Comuns:** `updateColumnForUuids` **nunca** chamado nesse caminho; linhas fora da
    seleção intactas; **total ajustado à mão substituído pelo recálculo** nos dois
    campos; contrato do separador decimal nos quatro casos; as rejeições (não numérico,
    negativo, vazio, seleção vazia, campo fora da lista branca, todos os parceiros
    inválidos); e **regressão de TAG/FORNECEDOR** confirmando que seguem pelo caminho
    antigo — o que também prova que a generalização das duas funções numa só não
    quebrou o que já existia.
- `node --check` OK em `custos.js` e `folha.js`; `vite build` OK (**1278 módulos** — os
  dois arquivos novos; único aviso é o de tamanho de chunk, pré-existente).
- **NÃO exercitado:** a **escrita real na planilha** (o `backend/.env` de dev segue com
  a chave revogada — pendência aberta desde 26/07) e a **aparência renderizada** —
  nenhuma tela foi vista em navegador ou aparelho. É o mesmo par pendente desde 07/08.

> Os testes seguem em pasta temporária, **fora do repositório** — agora são 49
> asserções a mais que ninguém consegue rodar de novo sem reescrevê-las. Promovê-los a
> `backend/test/` continua sendo a maior melhoria disponível (§22.3 do manual técnico).
> Esta rodada deu um argumento concreto: foi um teste que pegou a divergência do
> separador decimal, e é ele que garantiria que uma futura mexida no `num()` não
> mudasse silenciosamente o significado de uma quantidade.

### Pendências em aberto

- **Teste manual** (depende de repor o `GOOGLE_CREDENTIALS_JSON` do `.env` local):
  1. **Cascata** — sem filtro, o campo lista todos; escolher uma categoria reduz a
     lista aos fornecedores dela; refinar a subcategoria reduz de novo; limpar volta ao
     conjunto anterior. Repetir nos 4 dashboards.
  2. **Digitação** — escrever no campo reduz a lista a cada tecla (o `SearchableSelect`
     tem **debounce de 500ms** por padrão: a lista responde na pausa, não a cada letra).
  3. **Dash Folha** — conferir que os fornecedores aparecem (é a mudança de backend) e
     que os lançamentos manuais caem em `(sem fornecedor)`.
  4. **PDF** — exportar com fornecedor ativo e conferir a linha "Filtros:".
  5. **Valor unitário em massa** — selecionar lançamentos com **quantidades diferentes**,
     aplicar um unitário e conferir **na planilha** que cada `VALOR_TOTAL` ficou
     `QTD × novo unitário` (é o ponto que mais importa); testar também uma seleção que
     inclua linha sem quantidade e ver o relato de puladas.
  6. **Quantidade em massa** — o espelho: selecionar lançamentos com **valores unitários
     diferentes**, aplicar uma quantidade e conferir que cada total ficou
     `nova qtd × V. unit da linha`. Testar uma quantidade **fracionada** (`2,5`) e
     confirmar que a planilha guardou `2,5` e não `3` nem `2,50` truncado.
- ~~**Deploy da 1.8.2 — os dois destinos**~~ — **FEITO** (11/09): backend e frontend no
  ar, bundle conferido byte a byte, release `v1.8.2` publicado.
- ~~**A 1.8.1 ainda não foi publicada**~~ — **FEITO** (11/09): saiu junto, como previsto.
- 🔴 **CORS com wildcard** — aberto desde a **1.5.2**; segue sendo a pendência de
  segurança mais antiga, com o app na internet.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar o DuckDNS.
- **Sem trava de escrita concorrente** — inerente a usar planilha como banco (§22.2).

---

## Atualizações — 11/09/2026 — **a 1.8.2 está no ar** (e a 1.8.1 junto)

> A versão foi commitada, publicada e implantada nos **dois destinos**. Esta seção
> registra o que foi **comprovado por verificação direta**, não relatado — no mesmo
> espírito do fechamento da 1.7.0.

### Evidências coletadas

| O quê | Como foi verificado | Resultado |
|---|---|---|
| **Commit** | `git log` | `6820d1c` — *"desktop 1.8.2: Filtro de Fornecedor nos Dash e Edição em massa com Valor Uniário e Quantidade"* |
| **Árvore de trabalho** | `git status` | **limpa** (0 arquivos modificados); `main` sincronizada com `origin/main` |
| **Tags** | `git ls-remote --tags origin` | `v1.8.2` → `6820d1c` **e** `v1.8.1` → `4b2db92` — as duas no remoto |
| **Release do desktop** | API do GitHub | `v1.8.2` **publicado** (não é rascunho) em `2026-09-11T00:00:55Z`, com **6 arquivos** — o auto-update do Windows enxerga |
| **Backend web** | `GET /api/version` | **`{"version":"1.8.2"}`** |
| **Saúde da web** | `GET /api/health` | `{"ok":true}` |
| **Frontend web** | bundle servido × build local | `assets/index-BHXxcQYd.js` — **idêntico byte a byte** (2.169.963 bytes nos dois) |
| **As features no ar** | strings exclusivas dentro do bundle servido | `Adicionar fornecedor`, `Novo valor unitário`, `Nova quantidade`, `Nenhum fornecedor no recorte` — **todas presentes** |

> A conferência do **bundle** foi feita de propósito, e desta vez em dois níveis: o nome
> do arquivo (que muda a cada build) prova que o `dist` foi enviado, e a **comparação
> byte a byte** mais a busca pelas **strings exclusivas** provam que é este build, com
> estas features. `/api/version` sozinho não serviria — ele vem do backend, que sobe com
> o `git pull`, e mostraria `1.8.2` mesmo com o frontend antigo no ar. É o erro
> operacional que este documento vem alertando desde 26/07.

### A 1.8.1 saiu junto, como previsto

A 1.8.1 nunca havia sido publicada (a tag existia desde 10/08, mas a entrega parou na
bateria de teste). Como a 1.8.2 foi construída em cima dela, as duas chegaram ao
cliente na mesma leva: o release `v1.8.1` consta publicado em `2026-08-10T23:46:19Z` e
o `v1.8.2` em `2026-09-11T00:00:55Z`, ambos com 6 arquivos. Fecha a pendência aberta no
"Fechamento da versão 1.8.1".

### O que isto significa

- **Web:** o **filtro de Fornecedor** nos quatro dashboards e a **edição em massa de
  Valor unitário e Quantidade** estão disponíveis em <https://kampeki.duckdns.org>
  (recarregando a página, se a tela não mudar).
- **Windows:** o release publicado faz o app instalado se atualizar sozinho para a
  1.8.2 na próxima abertura. Também dá para forçar em **Sistema → Configurações →
  "🔄 Verificar atualizações"**.
- **Mac:** segue pela web, como desde 26/07.
- **`.env`:** nada precisou mudar em nenhuma máquina — não houve variável nova nesta
  versão.

### O que segue **não** verificado

- **O comportamento com dado real.** Tudo o que foi provado até aqui é *estrutural*: o
  código certo está no ar. O que **nenhuma** verificação desta sessão alcançou é a
  escrita na planilha e o uso das telas — o roteiro da seção anterior continua valendo,
  em especial:
  - a **cascata** reduzindo a lista de fornecedores ao escolher categoria/subcategoria,
    nos quatro dashboards;
  - selecionar custos com **quantidades diferentes**, aplicar um valor unitário e
    conferir **na planilha** que cada `VALOR_TOTAL` ficou `QTD × novo unitário`;
  - o espelho: custos com **valores unitários diferentes**, aplicar uma quantidade, e
    conferir uma quantidade **fracionada** (`2,5`) gravada sem arredondar.
- **O fornecedor na Folha** — é a única mudança de backend da versão (`custoParaFolha`
  passou a carregar `FORNECEDOR`); conferir que o filtro lista fornecedores no Dash
  Folha e que os lançamentos manuais caem em `(sem fornecedor)`.
- **A aparência renderizada** — nenhuma tela foi vista em navegador ou aparelho por
  quem escreveu o código.

### Pendências que permanecem

- 🔴 **CORS com wildcard** (`app.use(cors())`) — aberto desde a **1.5.2**. É a pendência
  de segurança mais antiga, e o app está na internet. **Cinco versões** já passaram por
  cima dela.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a sincronização do
  DuckDNS.
- **Testes fora do repositório** — as 49 asserções desta versão (18 do filtro + 31 da
  edição em massa) seguem em pasta temporária, como todas as anteriores. Promovê-las a
  `backend/test/` continua sendo a maior melhoria disponível (§22.3 do manual técnico).
- **`.env` local de dev com a chave revogada** — segue impedindo qualquer teste contra a
  planilha na máquina de desenvolvimento.
- **Sem trava de escrita concorrente** — inerente a usar planilha como banco (§22.2).

---

## Versão 1.8.3 — Edição em massa de Categoria / Subcategoria

> Publicada e implantada em **11/09/2026**. O cliente já está rodando.

### Motivação

A edição em massa já permitia trocar TAG, FORNECEDOR, VALOR_UNIT e QTD. Faltava
poder trocar a **classificação** (CATEGORIA + SUB_CATEGORIA) de vários custos de
uma vez — útil para corrigir custos importados com classificação errada, ou
reclassificar um lote inteiro sem editar um a um.

Como CATEGORIA e SUB_CATEGORIA sempre andam juntas (a categoria é derivada da
subcategoria), o modal apresenta os **dois campos em sequência** sempre que a
opção "Categoria / Subcategoria" é escolhida.

### Regras de negócio

1. **Dois campos, uma operação:** o usuário pode escolher a categoria primeiro
   (filtra as subcategorias) ou digitar a subcategoria diretamente (a categoria
   é preenchida automaticamente). A subcategoria é obrigatória; a categoria
   sozinha não basta.
2. **Categoria derivada no backend:** o frontend envia apenas a subcategoria como
   `valor`; o backend chama `categoriaDe(sub)` para obter a categoria, usando o
   mesmo mapa fixo + dinâmico de sempre (`switch-categoria.js` + aba
   SUBCATEGORIA). Subcategoria desconhecida é rejeitada.
3. **Só custos, não itens:** diferente da reclassificação via edição individual
   (que altera o cadastro do item e propaga a todos os custos dele), a edição em
   massa de classificação altera **apenas os custos selecionados**. O cadastro
   do item permanece intacto. Isso é intencional — o caso de uso é corrigir
   custos específicos, não mudar a classificação de um item inteiro.
4. **Gravação:** duas chamadas a `updateColumnForUuids` (uma por coluna:
   SUB_CATEGORIA e CATEGORIA), ambas com `fresh: true` (posicional). Mesmo
   padrão de TAG/FORNECEDOR.

### Changelog técnico — 1.8.3 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/services/custos.js` | `CAMPOS_MASSA` ganhou `CLASSIFICACAO`; nova função `atualizarClassificacaoEmMassa(uuids, subCategoria)` — valida a sub, deriva a categoria via `categoriaDe()`, grava `SUB_CATEGORIA` + `CATEGORIA` com `updateColumnForUuids` (2 chamadas). `atualizarEmMassa` roteia `CLASSIFICACAO` para ela antes de checar campos numéricos. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/pages/Custos.jsx` | Novo estado `bulkCategoria`; 3 `useMemo` para a cascata do modal (`bulkCategoriaResolvida`, `bulkSubcatsDaCategoria`, `bulkSubcatNomes`); opção "Categoria / Subcategoria" no `<select>` de campo; quando `CLASSIFICACAO` é selecionado, renderiza dois `SearchableSelect` (Categoria e Subcategoria) com cascata — escolher subcategoria preenche a categoria automaticamente; validação local bloqueia se subcategoria não foi selecionada; nota explicativa no modal avisa que o cadastro do item não é alterado; `abrirBulk` e troca de campo limpam `bulkCategoria`. |

### Validação

- `node --check` OK em `custos.js`.
- `vite build` OK (**1278 módulos**; único aviso é o de tamanho de chunk,
  pré-existente).
- **NÃO exercitado:** escrita real na planilha e aparência renderizada (mesma
  pendência das versões anteriores — `.env` de dev com chave revogada).

### Pendências que permanecem

- 🔴 **CORS com wildcard** (`app.use(cors())`) — aberto desde a **1.5.2**. É a
  pendência de segurança mais antiga, e o app está na internet. **Seis versões**
  já passaram por cima dela.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar a
  sincronização do DuckDNS.
- **Testes fora do repositório** — seguem em pasta temporária. Promovê-los a
  `backend/test/` continua sendo a maior melhoria disponível.
- **`.env` local de dev com a chave revogada** — segue impedindo qualquer teste
  contra a planilha na máquina de desenvolvimento.
- **O modelo de 4 passos** (categoria -> subcategoria -> item -> custo) fica como
  está por decisão do gestor, com a ressalva registrada acima: se o cliente
  reclamar, a saída preferida é fechar o fluxo numa tela só, não afrouxar a
  invariante de que a categoria é derivada da subcategoria.
- **Sem trava de escrita concorrente** — inerente a usar planilha como banco.

---

## Versão 1.9 — Fase 1: **Categoria cadastrável** (+ CORS fechado)

> `desktop/package.json` e `frontend/package.json` em **1.9.0** (bump feito em
> 19/10/2026, depois do teste manual das três frentes). **Ainda não publicada** —
> commit, tag e deploy nos dois destinos seguem pendentes.
>
> A 1.9 foi definida em dois documentos aprovados pela administração em 19/10/2026
> (`Definicao_1.9_Kampeki_Finance.html` e `Apresentacao_1.9_Kampeki_Finance.html`),
> em **três frentes independentes**: (1) categoria cadastrável, (2) tela de
> validação de notas, (3) permissão por módulo. Esta sessão entregou a **Fase 1**
> e, no mesmo pacote, a pendência de **CORS** — que uma versão cujo tema é
> controle de acesso não podia deixar de pé.

### Decisões fechadas antes de escrever código

As duas primeiras valem para as fases seguintes e ficam registradas aqui para não
serem redecididas:

| # | Decisão | Resposta |
|---|---|---|
| 2 | "Só Dash Custos" precisa esconder o **dado** ou basta esconder as **telas**? | **Telas.** A pessoa não lança, não edita, não apaga e não vê as outras telas — isso é travado no servidor. Quem souber chamar a API direto continua lendo os mesmos números. Endpoints recortados por permissão ficam **fora** do escopo da 1.9. |
| 6 | Quem valida nota precisa ser admin? | **Sim.** Validar é gravar, e gravar exige admin. Não haverá terceiro perfil. |
| 3 | Categoria nova escolhe o **grupo**? | **Sim** — campo `GRUPO` no cadastro, como a apresentação mostrou. Sem ele, toda categoria nova de custo normal cairia em "Outros" nos gráficos. |

### Duas correções de premissa, achadas na leitura do código

Os documentos foram escritos lendo a 1.8.3, e a conferência contra o código
derrubou duas afirmações deles:

**1. Bug latente em `subcategoria.js` — corrigido.** `aplicarCascata`
terminava com um `if` **sem corpo**:

```js
  if (it.n)
  return { itens: it.n, custos: cu.n };
```

O `return` era condicional: sem nenhum **ITEM** na subcategoria, a função
devolvia `undefined`, e tanto `editar()` quanto `remover()` desestruturam o
retorno — `TypeError`. Passava `node --check` porque é sintaxe válida. Importava
agora porque a definição manda o `categoria.js` **espelhar** esse arquivo: o bug
seria copiado. Corrigido no original e coberto por teste de regressão no espelho
("a cascata roda mesmo quando NENHUM item casa").

**2. As categorias são 6, não 8.** Os dois documentos dizem 8. São
`CMV`, `DESPESA ADMINISTRATIVA`, `DISTRIBUIÇÃO DE LUCRO`, `FOLHA CANOAS`,
`FOLHA POA`, `FOLHA TELE` (a `IMPOSTOS` saiu na 1.1.0). Confirmado **contra a
planilha real**: a semeadura varreu SUBCATEGORIA, ITENS e CUSTOS e não achou
nenhuma categoria além dessas 6.

### Como ficou — o catálogo dinâmico

O mesmo movimento da 1.4.1 com as subcategorias, um nível acima: a aba manda, o
código é **semente + fallback**.

```
CATEGORIA: | UUID | CATEGORIA | COMPORTAMENTO | GRUPO | ATIVO |
   COMPORTAMENTO: folha | custo    -> folha => exige TAG e entra no módulo Folha
   GRUPO        : CMV | Despesas | Folha | Outros
   ATIVO        : SIM | NAO        -> sai dos selects, o histórico fica
```

**`exigeTag` continua síncrono, e é isso que faz a frente caber.** Ela é o eixo
de sete comportamentos espalhados por 8 pontos (`custos.js`, `itens.js` x3,
`recorrentes.js` x2, `subcategoria.js`, `folha.js`). Tornar a lista dinâmica
propagou tudo de uma vez **sem tocar em nenhum desses chamadores** — o catálogo
vive em memória, exatamente como o `dynamicMap` das subcategorias, e por exatamente
o mesmo motivo. Torná-la assíncrona teria obrigado a mexer nos 8.

**Fallback deliberado:** categoria fora do catálogo cai na lista fixa do código.
É o comportamento da 1.8.3, e é o que garante que uma instalação cuja aba
`CATEGORIA` nunca seja preenchida continue funcionando igual.

**A semente recolhe o que está nos dados, não só o que está no código.** Até a
1.8.3 `criar`/`editar` de subcategoria validavam contra `categoriasFixas`, então a
aplicação não deixava criar categoria nova — mas nada impedia alguém de digitar
uma direto na planilha, que é aberta no dia a dia. Semear só o código deixaria
essa categoria fora dos selects e dos filtros. Categoria desconhecida com nome de
folha é semeada como folha; as outras vão para **"Outros"** de propósito —
adivinhar CMV ou Despesas erraria calado e mudaria um gráfico, enquanto "Outros"
é visível na tela e pede correção.

**Marcador de semeadura única** (`CATEGORIA!A2` = `SEMEADO_V190`), pela mesma
razão que a 1.4.1 pagou para aprender: sem ele, uma categoria excluída
ressuscitaria no próximo boot, porque continua existindo na semente do código.

### A duplicação no frontend era o trabalho de verdade

A lista de categorias de folha estava **copiada como texto em 4 lugares**, e os
grupos dos dashboards em **2** (`utils/agg.js` e, de novo, `dash/DashCustos.jsx`).
Era essa duplicação que fazia "criar categoria" exigir nova versão do programa:
a categoria podia nascer no backend e a tela ainda não pedir a Tag, e o gráfico
de composição jogá-la em "Outros" mesmo assim.

Agora há **um** catálogo (`frontend/src/utils/categorias.js`), e `agg.js` e
`format.js` **reexportam** dele para os pontos de uso não mudarem de forma.

> **O detalhe que faz isso funcionar e é fácil errar:** `isFolha` e `grupoDe` são
> síncronos (estado de módulo, não de React), porque são chamados dentro de
> `useMemo` em vários arquivos. Mudar o módulo **não** dispara render. Então cada
> página dá `await carregarCategorias()` **dentro do mesmo `Promise.all`** que
> carrega seus dados, antes do `setState` — assim o render que mostra os dados já
> lê o catálogo certo. Num efeito separado, o primeiro render decidiria sobre o
> campo Tag (e sobre o grupo do gráfico) com a semente do código.

**De graça:** o badge colorido deixou de casar o nome por prefixo
(`c.startsWith('FOLHA')`, em `format.js`) e passou a derivar do `COMPORTAMENTO` —
uma categoria de folha com outro nome ficava sem o badge verde.

### A mudança perigosa, e a defesa prometida ao cliente

Criar categoria é inofensivo. **Trocar o comportamento** de uma que já tem
lançamento reinterpreta o passado, então o backend **recusa** com
`409 CONFIRMACAO_NECESSARIA` e devolve o impacto; a tela mostra números e só então
oferece confirmar. Os dois sentidos têm estragos diferentes:

| Mudança | O que o modal informa |
|---|---|
| **custo -> folha** | quantos custos/itens ficam **sem TAG** (antes a categoria não pedia), e quanto valor **entra** nos totais da Folha. Aponta a edição em massa de TAG (1.3.3) como o conserto. |
| **folha -> custo** | quanto valor **sai** da Folha, e quantos registros **perdem a TAG** — que é apagada, mesma regra de mover subcategoria para fora da folha. |

Categoria **sem uso** troca de comportamento sem pedir confirmação: não há
passado para reinterpretar, e a pergunta seria ruído. Mudar só o `GRUPO` também
não pergunta.

**Excluir só é permitido sem uso.** Diferente da subcategoria — que ao ser
excluída *desclassifica* itens e custos, um estado que o sistema já sabe tratar —
aqui não existe destino: a categoria é derivada da subcategoria, então apagar uma
em uso deixaria subcategorias apontando para o vazio. Com uso, a resposta é
`ATIVO=NAO`, e a mensagem diz isso. O botão "Excluir" **só aparece** sem uso: não
vale oferecer um botão que sempre falha.

### O CORS — pendência de seis versões, fechada

Era `app.use(cors())`: wildcard, qualquer origem, com o app na internet. Significava
que uma página qualquer podia disparar requisições autenticadas contra a API usando
o navegador de quem estivesse logado.

**A troca foi segura porque nenhum dos três caminhos é cross-origin** — e isso foi
verificado, não presumido:

| Caminho | Por quê |
|---|---|
| desktop | o Electron carrega `http://127.0.0.1:<porta>` do **próprio** Express, que serve o frontend e o `/api` na mesma origem (`desktop/main.js:352`) |
| web | o Caddy serve o frontend e faz proxy do `/api` na mesma origem |
| dev | o Vite (5173) faz proxy de `/api` para o 3001 **no servidor**, então o navegador também só vê a sua própria origem |

E o frontend sempre chama `/api` em **URL relativa** (`api/client.js`), o que torna
isso verdade por construção. Requisição same-origin não precisa de cabeçalho CORS
nenhum, logo **não há o que liberar no uso normal** — o padrão passou a ser
*nenhum middleware de CORS*.

`CORS_ORIGINS` entra como válvula de escape para um consumidor externo futuro
(lista de origens; `*` volta ao comportamento antigo e **avisa no log**). Ausente ou
vazia = nada liberado, que é o padrão em produção. Documentada no `.env.example`.
**Nenhuma variável nova é obrigatória** — nada precisa mudar em nenhuma máquina.

Verificado com o servidor de pé: `curl -H "Origin: https://site-malicioso.example"`
não recebe **nenhum** cabeçalho `Access-Control-*`.

### `backend/test/` existe — e a premissa da "chave revogada" era falsa

**Os testes saíram da pasta temporária.** `backend/test/` é a maior melhoria que o
documento apontava (§22.3), e esta era a versão certa: a 1.9 mexe no mapa de
categorias, um dos dois pontos onde erro silencioso é mais caro. **62 asserções,
rodáveis com `npm test --prefix backend`** — as primeiras da história do projeto
que alguém pode rodar de novo sem reescrever.

- `test/switch-categoria.test.js` (23) — o catálogo puro: fallback da 1.8.3
  intacto, a aba mandando sobre o código nos dois sentidos, `ATIVO` tirando do
  select **sem** parar de resolver o histórico, comportamento ilegível virando
  `custo` (nunca `folha`, que exigiria TAG por acidente), e **reconciliação**
  (toda categoria com exatamente um grupo, nome repetido não duplicando).
- `test/categoria.service.test.js` (39) — o serviço contra **dublês da camada de
  planilha** (`mock.module`), a mesma técnica das baterias da 1.7.1/1.8.0: a
  semeadura rodando **uma** vez, categoria excluída **não** ressuscitando, a
  semente recolhendo categoria que só existe nos dados, a trava de confirmação
  **não gravando nada** quando recusa, a cascata da renomeação com **uma escrita
  por aba** (não uma por linha), a TAG limpa em folha->custo, e a regressão do
  `if` sem corpo.

> **Achado que corrige o registro deste documento.** A verificação incluiu subir
> o backend de verdade — e ele **autenticou**. O `.env` de desenvolvimento **não**
> está com a chave revogada: ele aponta para a planilha **de produção**
> ("Kampeki Finance", 11.496 linhas em CUSTOS) com credencial **válida**. A
> pendência "`.env` local com a chave revogada", repetida desde 26/07 em todas as
> versões, é **falsa** — e, com ela, a premissa de que "escrita real não
> exercitada" fosse inevitável nesta máquina.
>
> **Efeito colateral do teste, declarado:** esse boot **criou a aba `CATEGORIA` na
> planilha de produção** e semeou as 6 categorias (header + marcador
> `SEMEADO_V190` + 6 linhas). É **exatamente** a migração que o deploy da Fase 1
> faria, e é **aditiva**: `initSheets` só cria aba que falta e o `carregar()` só dá
> append na aba nova — **nenhuma aba ou linha pré-existente foi tocada**. Mesmo
> assim, foi uma escrita em produção feita como efeito de um teste, não uma
> operação pedida, e fica registrada como tal. **O gestor revisou e decidiu
> mantê-la** (19/10/2026), por ser exatamente a migração que o deploy da Fase 1
> executaria — a aba fica, com as 6 categorias semeadas.
>
> **Consequência que vale mais que o episódio:** dev e produção compartilham a
> mesma planilha, então **qualquer** `npm run dev` nesta máquina escreve no dado do
> cliente. Isso merece uma planilha de desenvolvimento separada — é o que transforma
> "escrita real não exercitada" em algo que se pode exercitar sem risco.

### Changelog técnico — 1.9 Fase 1 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/switch-categoria.js` | `COMPORTAMENTOS`, `GRUPOS_CATEGORIA`, `categoriasSemente` (as 6, com grupo igual ao que os dashboards já faziam), `normalizarComportamento`/`normalizarGrupo`, catálogo em memória (`setCategoriasDinamicas`), `listarCategorias`/`nomesCategorias`/`categoriaInfo`/`grupoDeCategoria`. **`exigeTag` consulta o catálogo** e cai na lista fixa como fallback; segue síncrona. |
| `src/services/categoria.js` | **Novo.** `carregar` (semeadura única com marcador + varredura dos dados), `sincronizar`, `listar`, `nomes`, `listarGestao` (uso por aba), `impacto` (prévia sem gravar), `criar`, `editar` (cascata em SUBCATEGORIA/ITENS/CUSTOS + limpeza de TAG + trava de confirmação), `definirAtivo`, `remover` (só sem uso). |
| `src/routes/categoria.js` | **Novo.** `GET /`, `/opcoes`, `/gestao`; `POST /impacto`, `/`, `/editar`, `/ativo`, `/remover`. Devolve **409 + impacto** em `CONFIRMACAO_NECESSARIA` e `CATEGORIA_EM_USO`. |
| `src/services/sheets.js` | Aba `CATEGORIA` em `TABS` (o `initSheets` cria sozinho). |
| `src/services/subcategoria.js` | **bug do `if` sem corpo corrigido**; a validação de categoria passou de `categoriasFixas` para `nomesCategorias()` (só ativas) em `criar`/`editar`, com `sincronizarCategorias()` antes — categoria criada em outra máquina não pode ser recusada aqui. |
| `src/routes/itens.js` | `/categorias` virou **assíncrona** e relê o catálogo, pelo mesmo motivo de `/subcategorias`: sem isso, categoria criada em outra máquina só apareceria no próximo reinício. |
| `src/app.js` | **CORS negado por padrão** com `CORS_ORIGINS` como válvula; monta `/api/categorias`; `carregarCategorias()` no boot **antes** de `carregarSubcategorias()` (a semeadura das subs chama `exigeTag`, que lê o catálogo). |
| `package.json` | `"test": "node --test --experimental-test-module-mocks"`. |
| `.env.example` | Bloco documentando `CORS_ORIGINS` (opcional, vazio em produção). |
| `test/switch-categoria.test.js`, `test/categoria.service.test.js` | **Novos** — 62 asserções. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/categorias.js` | **Novo** — o catálogo único: `carregarCategorias` (promessa compartilhada, nunca rejeita), `isFolha`, `grupoDe`, `gruposAtivos`, `listarCategorias`, `classeBadge`, `CORES_GRUPO`, `GRUPOS_CATEGORIA`. Estado de módulo para continuar síncrono. |
| `src/pages/Categorias.jsx` | **Novo** — cadastro, alternador folha x custo normal, select de grupo, busca, "mostrar desativadas", contagem de uso por categoria, e o modal de confirmação com o impacto. Usa os componentes das outras telas. |
| `src/utils/agg.js` | `GRUPOS`/`grupoDe` deixaram de ser lista fixa: **reexportados** de `categorias.js` (mantém `DashPeriodo.jsx` e `drillPeriodo.js` intactos). |
| `src/utils/format.js` | `categoriaBadgeClass` **reexportado** de `categorias.js` — deriva do comportamento, não do prefixo do nome. |
| `src/pages/Custos.jsx` | Lista fixa de folha removida; `isFolha` e o badge vêm do catálogo, carregado no mesmo `Promise.all` (com `forcar` no ↻ Atualizar). |
| `src/pages/Itens.jsx` | Idem. |
| `src/pages/dash/DashCustos.jsx` | **Segunda cópia** dos grupos removida; `grupoDe` do catálogo e as cores de `CORES_GRUPO`. |
| `src/pages/dash/DashPeriodo.jsx` | Catálogo carregado no `Promise.all` (usa `grupoDe` na comparação por grupo e no drill). |
| `src/api/resources.js` | `categoriasApi` (listar/opcoes/gestao/impacto/criar/editar/definirAtivo/remover). |
| `src/api/client.js` | O erro passou a **carregar `status`, `code` e `impacto`** do corpo. Antes só a mensagem sobrevivia, e o payload do 409 se perdia aqui. |
| `src/App.jsx`, `src/components/Layout.jsx` | Rota `/categorias` e item no menu, em "Lançamentos". |
| `src/styles.css` | `.caixa-tipo.ativo` genérico — o alternador do Caixa foi reusado fora dele. |

### Validação

- **62/62** em `npm test --prefix backend` (`node --test`), **dentro do repositório**.
- `node --check` OK nos 7 arquivos de backend tocados.
- `vite build` OK — **1280 módulos** (1278 na 1.8.3 + `categorias.js` + `Categorias.jsx`); único aviso é o de tamanho de chunk, pré-existente.
- **Backend subiu de verdade:** `/api/health` -> `{"ok":true}`, `/api/version` -> `1.8.3`, e o `initSheets` criou e semeou a aba `CATEGORIA` **na planilha real** (ver o achado acima).
- **CORS verificado no servidor de pé:** origem forasteira não recebe nenhum cabeçalho `Access-Control-*`.
- **NÃO exercitado:** a **aparência renderizada** — nenhuma tela foi aberta em navegador ou aparelho. E, embora a semeadura tenha rodado contra a planilha real, **criar/editar/excluir categoria pela tela** não foi exercitado contra ela (só contra os dublês).

### Correções da validação manual da Fase 1 (19/10/2026)

O gestor validou a Fase 1 criando a categoria `FOLHA POA PRESENCIAL`
(comportamento `folha`, grupo `Folha`) e relatou dois sintomas: **não conseguiu
cadastrar item nela** e **ela não apareceu no Dash Folha**. A categoria estava
correta na planilha (`folha | Folha | ATIVO=SIM`) — com **0 subcategorias, 0
itens, 0 custos**. Os dois sintomas tinham a mesma raiz, e a apuração achou de
quebra um bug que não era o relatado.

#### 1. A categoria nova nascia **inerte** — falha de affordance

**A categoria de um item não é escolhida: é derivada da subcategoria**
(`itens.js` → `categoriaDe(SUB_CATEGORIA)`; o formulário só tem o campo
Subcategoria, e a Categoria é somente leitura). Uma categoria com **zero
subcategorias** não tem porta de entrada: não aceita item, logo não aceita custo,
logo não aparece em dashboard nenhum.

E o Dash Folha **não lista categorias — lista lançamentos** (`folha.listar()`
projeta os custos cuja categoria se comporta como folha). Com 0 custos, não havia
o que exibir. **O sintoma 2 era consequência do 1**, não um bug.

A capacidade existia (o modal "Subcategorias" da tela de Itens já oferecia a
categoria nova — foi uma das coisas que a Fase 1 destravou, pois antes a lista era
fixa em código e recusava categoria nova). O que faltava era a **saída na tela
onde o problema aparece**: a tabela de Categorias exibia "subcategorias: 0" e não
oferecia nada a respeito. É falha contra o que a apresentação prometeu como efeito
automático de criar a categoria — "✓ aceita subcategorias novas dentro dela".

Agora a tela de Categorias tem **"+ Subcategoria"** por linha (realçado quando a
contagem é 0), o **0 vem marcado com ⚠** e uma faixa acima da tabela nomeia as
categorias ativas sem subcategoria, explicando que o item recebe a categoria
*pela* subcategoria. O modal avisa, quando a categoria é de folha, que os itens
criados nela já aceitam Tag e que os custos entram no Dash Folha.

#### 2. 🔴 `folha.listar()` não re-sincronizava o catálogo — erro silencioso

Achado durante a apuração, **não** foi o que o gestor relatou. O filtro de
`folha.listar()` é `exigeTag`, que consulta o catálogo **em memória** — e cada
processo tem o seu (a VM e o backend embutido de cada desktop). Sem sincronizar
antes de filtrar, um custo numa categoria de folha criada em **outro processo**
era **silenciosamente descartado**: Dash Folha, página Folha e Análise por Período
mostrariam totais **menores que a realidade**, sem erro nenhum na tela.

É a pior forma de estar errado — some dinheiro do relatório e ninguém percebe. E é
a mesma classe de problema que a sessão de 08/08 resolveu nas subcategorias com
`sincronizar()`; aqui faltou quando as categorias viraram cadastro.

Custo da correção: no máximo **1 leitura por janela de 10s** (a janela de leitura
do `sheets.js` e o `emVoo` colapsam as repetidas), e falha de leitura **preserva**
o catálogo atual.

> **O teste foi provado contra o bug.** Removendo o `await sincronizarCategorias()`,
> **3 dos 6** casos falham — exatamente os três entre processos — e os outros 3
> continuam passando, o que mostra que a bateria é específica e não quebra por
> qualquer motivo.

#### Lacuna conhecida que permanece

`exigeTag` é consultado em outros 7 pontos que **não** re-sincronizam o catálogo
(`custos.js` no lançamento, `itens.js` ×3, `recorrentes.js` ×2,
`subcategoria.js`). Lá a consequência é mais branda — decide se a TAG é pedida ou
preservada, e a TAG é opcional desde a 1.3.1 —, enquanto no `folha.listar()` ela
**descartava linha**. Acrescentar uma leitura em cada caminho de escrita
multiplicaria as leituras contra a cota do Google, que já estourou em 09/08. Fica
registrado como decisão consciente, a revisitar se aparecer sintoma.

#### Changelog — correções

| Arquivo | O que mudou |
|---|---|
| `backend/src/services/folha.js` | `listar()` passou a `await sincronizarCategorias()` antes de filtrar por `exigeTag`. |
| `backend/test/folha.sincronismo.test.js` | **Novo** — 6 asserções: custo em categoria de folha criada em outro processo aparecendo, o total não sumindo, categoria que deixou de ser folha saindo, categoria de custo seguindo fora, lançamento manual da aba FOLHA entrando sem passar pelo filtro, e falha de leitura não derrubando a listagem. |
| `frontend/src/pages/Categorias.jsx` | Ação **"+ Subcategoria"** por linha com modal próprio (cria via `itensApi.criarSubcategoria` na categoria da linha); contagem **0 marcada com ⚠**; faixa de aviso listando as categorias ativas sem subcategoria; `semSubcat` (useMemo). |

#### Validação

- **68/68** em `npm test --prefix backend` (eram 62; +6 da regressão).
- A bateria nova **falha sem a correção** (3/6), conferido.
- `vite build` OK — 1280 módulos.
- `node --check` OK em `folha.js` e `categoria.js`.
- **Validado pelo gestor no app DESKTOP** (19/10/2026): o fluxo
  categoria -> subcategoria -> item -> custo -> Dash Folha foi percorrido e
  considerado **funcional**. Primeira vez em várias versões que a aparência
  renderizada sai da lista de "não exercitado".
- **NÃO exercitado:** a **versão web** em navegador (só o desktop foi aberto), e os
  itens destrutivos do roteiro (renomear, folha -> custo, excluir), que não foram
  rodados por mexerem em dado real de produção.

#### ⚠ Observação registrada — o modelo "categoria só funciona com subcategoria"

> Validado no app **desktop** em 19/10/2026 e considerado **funcional**. Fica como
> está **por ora**, com a ressalva abaixo registrada de propósito: é um ponto em que
> o cliente pode não gostar do modelo, e a decisão de mantê-lo foi consciente.

Criar uma categoria **não basta** para usá-la. O fluxo completo é:

```
Categoria  ->  Subcategoria  ->  Item  ->  Lançamento de custo  ->  aparece nos dashboards
```

São **quatro** passos em **três** telas diferentes antes de a categoria nova
produzir qualquer número. A Fase 1 encurtou o caminho (o "+ Subcategoria" saiu da
tela de Itens para a própria linha da categoria, e o aviso explica a dependência),
mas **não** mudou o modelo.

**Por que não mudamos.** A categoria é **derivada** da subcategoria em todo o
sistema — `itens.js` chama `categoriaDe(SUB_CATEGORIA)`, e a `CATEGORIA` nunca é
enviada pelo frontend. É invariante desde o primeiro dia, e dela dependem o
lançamento de custo, as quatro importações (planilha, NF-e XML, NFS-e PDF e lote),
a classificação de itens pendentes, a edição em massa e os recorrentes. Permitir
item **direto** numa categoria, sem subcategoria, criaria um segundo caminho de
classificação convivendo com o atual — e com ele a pergunta "qual manda?" em cada
um desses pontos.

**O que o cliente pode reclamar, e qual seria a saída.** A expectativa natural de
quem cadastra é que "criar a categoria" já a torne usável. Se a reclamação vier, a
saída de menor risco **não** é afrouxar a invariante, e sim fechar o fluxo numa
tela só: ao criar a categoria, oferecer na sequência a subcategoria e o primeiro
item, no mesmo passo. Isso resolve a fricção percebida sem abrir um segundo modelo
de classificação. Fica anotado como a opção preferida caso o assunto volte.

#### Requisito registrado para a frente de Usuários (Fase 3)

Levantado pelo gestor em 19/10/2026, antes de a frente começar — **compatibilidade
com o `.env` que já está instalado**:

| Caso | Comportamento exigido |
|---|---|
| `.env` **antigo**, só com `ADMIN_EMAIL` + `ADMIN_PASSWORD` | Continua entrando e é tratado como **admin**, com todos os módulos. É o `.env` que está na máquina do cliente e na VM hoje; nenhuma edição pode ser necessária. |
| `.env` **novo**, gerado pela tela de usuários | Leva **só** a estrutura nova (`USUARIOS_JSON` com perfil e módulos). **Não** carrega `ADMIN_EMAIL`/`ADMIN_PASSWORD` — a máquina que receber esse arquivo fica restrita àquele perfil. |

Isto confirma a leitura da decisão 1 do documento de definição: o `.env` exportado
serve para **limitar a máquina**, não para distribuir o usuário (a planilha
compartilhada já faz isso sozinha). E casa com o modelo de fontes proposto em §1.4:
aba `USUARIOS` como fonte da verdade, `USUARIOS_JSON` como trava local, admin do
`.env` como chave de emergência.

> **Teste que não pode faltar antes de liberar a Fase 3:** subir com a aba
> `USUARIOS` **vazia** e um `.env` antigo (sem `modulos`) e confirmar que o admin
> entra e vê tudo, como hoje. É o cenário de **toda** instalação existente, e é o
> que separa "versão nova" de "cliente sem acesso ao sistema".
>
> **Segurança:** a senha de admin em uso é curta (os dois documentos já apontavam) e
> foi exposta em texto durante esta sessão. Rotacioná-la faz parte da entrega da
> Fase 3 — e o valor dela **não** é registrado neste documento, que é versionado:
> o projeto já perdeu uma chave assim no achado de 25/07.

### Pendências em aberto

- ~~**Bump de versão — decisão**~~ — **RESOLVIDO** (19/10): as três frentes saem **juntas na 1.9.0**, que é o que o cliente viu na apresentação ("a versão 1.9" com três novidades). `desktop/` e `frontend/` já em 1.9.0.
- **Teste manual** (agora possível nesta máquina, mas contra produção — ver abaixo):
  1. Criar categoria de **folha**, criar uma **subcategoria** nela pelo botão
     "+ Subcategoria" (sem isso ela não aceita item — ver as correções acima),
     cadastrar um item, lançar um custo, e conferir que a tela de Custos **exige a
     Tag** e que o lançamento aparece no **Dash Folha**.
  2. Criar categoria de **custo** com grupo **Despesas** e conferir que ela soma em Despesas no gráfico de composição — **não** em "Outros".
  3. Trocar o comportamento de uma categoria **com** lançamento e conferir que o modal mostra os números **antes** de deixar salvar.
  4. **folha -> custo** e conferir **na planilha** que as TAGs dos itens e custos daquela categoria foram apagadas.
  5. **Renomear** e conferir a cascata nas três abas (SUBCATEGORIA, ITENS, CUSTOS).
  6. **Desativar** e conferir que sai dos selects **sem** mudar nenhum relatório do histórico.
- **Planilha de desenvolvimento separada.** O `.env` local aponta para **produção** com credencial válida: qualquer `npm run dev` escreve no dado do cliente. É a pendência mais importante que esta sessão descobriu.
- ~~**CORS com wildcard**~~ — **FECHADO** nesta versão, após seis versões aberto.
- ~~**Testes fora do repositório**~~ — **FECHADO** para esta frente (`backend/test/`, 62 asserções). As baterias das versões anteriores seguem perdidas.
- ~~**`.env` local com a chave revogada**~~ — **a premissa era falsa**; a chave funciona. Substituída pela pendência da planilha de dev.
- **Senha do admin e segredos** — `ADMIN_PASSWORD` curta para um endereço público; rotacionar junto com a entrega, como os dois documentos recomendam.
- **IP público efêmero** na VM — converter para *Reserved* ou agendar o DuckDNS.
- **Sem trava de escrita concorrente** — inerente a usar planilha como banco.
- **Fases 2 e 3 da 1.9** — Validação de notas e Permissão por módulo, não iniciadas. As decisões 1, 4 e 5 dos documentos seguem abertas (para que serve o `.env` exportado; desvalidar guarda histórico; notas sem número entram na tela).

---

## Versão 1.9 — Fase 3: **Usuários e permissões por módulo**

> **Não publicada.** Versões em **1.9.0**.
>
> Feita **antes** da Fase 2 (Validação de notas), a pedido do gestor em
> 19/10/2026 — invertendo a ordem sugerida pelos documentos. O custo que eles
> apontavam para essa inversão ("a lista de módulos nasce incompleta e precisa de
> retrabalho") foi **neutralizado reservando o módulo** `notas.validacao` no
> catálogo desde já: quando a tela de notas chegar, ela só preenche o lugar e
> nenhum usuário já cadastrado precisa ser reeditado.

### A distinção que sustenta tudo: recurso ≠ tela

| | O que é | Força |
|---|---|---|
| **Recurso** | O que o backend entende. Tem rota própria e pode ser barrado no servidor, em leitura e em escrita. | **trava real** — vale na web mesmo se alguém digitar a URL ou chamar a API direto |
| **Módulo** | Uma **tela**. Várias telas olham para o mesmo recurso: Dash Custos, Custos, Análise por Período, Visões avançadas e Backup **todas** pedem `GET /api/custos`. | trava de interface — some do menu e a rota é bloqueada no navegador |

**Decisão registrada (19/10/2026): basta esconder as telas.** Quem tem só
`dash.custos` não lança, não edita, não apaga e não vê as outras telas — isso é
garantido no servidor. Não se promete que ela esteja impedida de **ler** os mesmos
números chamando a API direto, porque para o servidor Dash Custos e Custos são a
mesma consulta. Isolar dado por submódulo exigiria endpoints recortados e ficou
**fora do escopo**, por escolha explícita antes de escrever código.

### A regra central: escrever é a soma de duas coisas

```
GRAVAR  =  ter um módulo que grava naquele recurso   E   ter perfil admin
```

Um **admin** que só tem `dash.custos` **não escreve nada** — não porque o perfil o
impeça, mas porque nenhum módulo dele grava. É o que torna "dashboard só leitura"
verdade **por construção**, e não por esconder botão na tela. As duas recusas têm
códigos e mensagens distintas (`SEM_MODULO` × `SEM_PERFIL`) de propósito: sem
isso, um usuário de consulta e um admin sem o módulo recebem o mesmo texto e
ninguém sabe o que pedir a quem administra.

### Leitura reflete o que a TELA carrega, não só o recurso principal

O erro fácil desta frente não é o lado frouxo — é o apertado. Cada módulo declara
duas listas: `le` (o que aquela tela precisa buscar para funcionar) e `escreve`.
A tela de Custos lê **seis** recursos (custos, fornecedor, itens, tag,
subcategorias, categorias); o Dash Custos lê custos **e categorias**, porque
`carregarCategorias()` entra no mesmo `Promise.all` desde a Fase 1.

> Errar isto não deixa o sistema mais seguro: deixa a tela **quebrada**, com 403
> no meio do carregamento. Há teste para cada dependência.

### As três fontes de usuário

| Fonte | Papel |
|---|---|
| Aba **USUARIOS** | **Fonte da verdade.** É o que a tela cria e edita. Senha em **bcrypt**. |
| **USUARIOS_JSON** no `.env` | **Trava local da máquina.** Quando existe, só os usuários dela entram ali — a aba é ignorada **naquela instalação**. |
| **ADMIN_EMAIL / ADMIN_PASSWORD** | **Chave de emergência.** Entra sempre, admin, todos os módulos. Evita trancar o sistema por fora. |

**O requisito do gestor, atendido ponto a ponto:** um `.env` antigo com **apenas**
`ADMIN_EMAIL` + `ADMIN_PASSWORD` continua entrando e é tratado como **admin com
todos os módulos**, sem editar arquivo em nenhuma máquina. O `.env` **exportado**
leva **só** a estrutura nova e **não** carrega o admin — a máquina que o receber
fica restrita àquele perfil. Isto confirma a **decisão 1** dos documentos: o
arquivo serve para **limitar a máquina**, não para distribuir o usuário (a
planilha compartilhada já faz isso sozinha).

### Senha: hash, com o legado aceito

O `.env` guarda senha em **texto** e a comparação era literal. Levar isso para a
planilha deixaria todas as senhas visíveis para quem abrisse o arquivo no Drive —
e a planilha é aberta no dia a dia. Então a aba guarda **bcrypt** (`bcryptjs`, JS
puro, escolhido em vez do `bcrypt` nativo para não quebrar o empacotamento do
Electron — conferido: instala e roda sem compilação).

- a tela gera o hash; a senha em claro **nunca** é gravada;
- o login aceita **hash ou senha em claro**, para que todo `.env` existente siga
  funcionando sem edição;
- a exportação leva o **hash** — e se o segredo guardado ainda for legado em
  claro, ela **gera um hash na hora**: o arquivo que sai da tela nunca carrega
  senha legível;
- `listar()` **nunca** devolve o segredo, nem o hash (há teste serializando a
  resposta e procurando por `$2a$`/`$2b$`).

### Compatibilidade — onde a frente pode trancar o cliente fora

É a única frente da 1.9 cujo erro não tem conserto remoto. Três camadas de
defesa, todas com teste:

1. **`modulos` não declarado = TODOS os módulos.** Vale para a aba (campo em
   branco), para o `USUARIOS_JSON` (campo ausente) e para o **token** emitido pela
   1.8.3 — que segue válido por até 7 dias depois do deploy. Lista **vazia** é
   diferente: é escolha explícita de não dar módulo nenhum.
2. **Ids inválidos viram lista vazia, não "todos".** O caso perigoso ao contrário:
   se um erro de digitação no `.env` caísse em `null`, daria acesso **total**.
3. **O admin do `.env` é acrescentado sempre**, e cadastrar alguém com o e-mail
   dele é **recusado com a razão** — senão o admin venceria no login e o cadastro
   novo seria ignorado em silêncio.

### A rota inicial, que ninguém pediu e quebraria

A entrada do app era fixa em `/dash/custos`. Com permissão por módulo, um usuário
**sem dashboard** cairia direto numa tela proibida e, no pior caso, num
vai-e-volta de redirecionamento. Agora `rotaInicial()` devolve a **primeira tela
que a pessoa realmente tem**, na ordem do menu; sem nenhum módulo, ela recebe uma
explicação ("peça a quem administra para liberar os módulos") em vez de uma tela
em branco ou um laço.

### Onde a regra é aplicada

```
1 Login      assina o token com perfil + modulos[]
2 Middleware exigePermissao(recurso) por grupo de rota   <- trava de verdade
3 Rotas SPA  ProtectedRoute bloqueia a URL digitada
4 Menu       Layout mostra só as seções e telas liberadas
5 Botões     podeEscrever() já escondia a ação (desde a 1.7.0)
```

As camadas 3, 4 e 5 são experiência; a **2** é a que ninguém contorna. Ela é
declarada **por grupo de rota**, e não por rota — a mesma razão pela qual o
`escritaRequerAdmin` da 1.7.0 barrava por método HTTP: **módulo novo nasce
protegido** sem depender de alguém lembrar de proteger cada rota nova.

### Dois achados durante a implementação

**1. A tabela de módulos dos documentos estava incompleta.** Ela foi escrita antes
da Fase 1 e não tinha a tela de **Categorias**. Sem `lanc.categorias`, a tela que
acabamos de criar nasceria sem permissão nenhuma. Incluída.

**2. `/api/itens` atende DOIS recursos.** As rotas de subcategoria moram sob
`/api/itens/subcategorias` desde a 1.4.1, e o "+ Subcategoria" da tela de
Categorias precisa delas. Se o recurso fosse só `itens`, dar a tela de Categorias
a alguém lhe daria **itens e** a possibilidade de apagá-los. O middleware passou a
aceitar uma **função** no lugar do nome do recurso, resolvendo
`subcategorias` × `itens` pelo caminho. Limite que **permanece**, registrado em
`utils/modulos.js`: quem tem `lanc.categorias` consegue mexer em **subcategoria**
pela API, ainda que a tela dele não ofereça — mas **não** em item nem em custo.

### Changelog técnico — 1.9 Fase 3 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/modulos.js` | **Novo** — fonte da verdade da permissão: `MODULOS` (16, cada um com `secao`, `rotulo`, `le[]`, `escreve[]`), `modulosEfetivos` (a regra de compatibilidade), `normalizarModulos`, `podeLerRecurso`, `podeEscreverRecurso`, `catalogoPorSecao`. |
| `src/services/usuarios.js` | Reescrito: lê a aba `USUARIOS` (assíncrono), `bcryptjs` com aceite do legado em claro, as três fontes com a trava local, CRUD (`criar`/`atualizar`/`remover`/`listar`), `gerarHash`, `conferirSenha` e `exportarEnv`. `listar()` nunca devolve segredo. |
| `src/middleware/auth.js` | `exigePermissao(recurso)` — recurso por nome **ou função** (`/api/itens` serve dois); leitura exige módulo, escrita exige módulo **+** admin; `SEM_MODULO` × `SEM_PERFIL`. `escritaRequerAdmin` mantida e ainda exportada. |
| `src/routes/auth.js` | `POST /login` virou **assíncrono** (pode ler a aba) e assina o token com `modulos`; a resposta devolve `nome` e `modulos`. |
| `src/routes/usuarios.js` | **Novo** — `GET /modulos`, `/perfis`, `/`; `POST /`, `/exportar`; `PUT /:uuid`; `DELETE /:uuid`. |
| `src/services/sheets.js` | Aba `USUARIOS` em `TABS` (`UUID\|EMAIL\|NOME\|HASH_SENHA\|PERFIL\|MODULOS\|ATIVO\|CRIADO_EM`). |
| `src/app.js` | Cada grupo declara seu recurso via `protegidas(recurso)`; monta `/api/usuarios`. |
| `package.json` | `bcryptjs` ^3.0.3. |
| `.env.example` | Bloco reescrito: as três fontes, os 16 ids de módulo, o aceite do legado e o alcance real da trava. |
| `test/modulos.test.js`, `test/usuarios.test.js`, `test/auth.middleware.test.js` | **Novos** — 89 asserções. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/navegacao.js` | **Novo** — mapa rota↔módulo e as seções do menu, lido por `Layout`, `App` e `ProtectedRoute`. `secoesVisiveis()` (seção sem item não aparece) e `rotaInicial()`. |
| `src/pages/Usuarios.jsx` | **Novo** — lista, formulário, **árvore de módulos** com marcar/desmarcar por seção (vinda do backend), e o painel de exportação do `.env` com copiar/baixar. Avisa nas DUAS combinações incoerentes: perfil "pode lançar" sem nenhum módulo que grava, e — achado no teste do gestor em 19/10 — perfil "Só consulta" **com** telas de lançamento marcadas, que é o erro mais provável porque o formulário começa em "Só consulta". |
| `src/api/client.js` | `setModulos`/`getModulos`/`temModulo`; os módulos saem no `clearToken` junto do perfil. Ausente = todos (compatível com a sessão aberta na 1.8.3). |
| `src/api/resources.js` | `usuariosApi`; o login guarda os módulos da resposta. |
| `src/components/ProtectedRoute.jsx` | Aceita `modulo` e manda quem não tem para a primeira tela que tem; sem nenhuma, renderiza `SemAcesso`. |
| `src/App.jsx` | Cada rota declara seu módulo via `moduloDaRota`; rota `/usuarios`; a entrada `/` virou `rotaInicial()`. |
| `src/components/Layout.jsx` | As seções saíram para `utils/navegacao.js`; o menu usa `secoesVisiveis()`. |

### Validação

- **157/157** em `npm test --prefix backend` (eram 68; **+89** desta frente).
  - `modulos.test.js` (30): compatibilidade (`null` = todos; token da 1.8.3; ids
    inválidos **não** virando "todos"), "admin com só dashboard não grava nada",
    `sistema.usuarios` inalcançável sem o módulo, o reservado de notas, e
    integridade do catálogo — inclusive **todo recurso gravável também é legível
    pelo mesmo módulo**, que pega a tela quebrada antes de ela existir.
  - `usuarios.test.js` (38): o cenário do `.env` antigo com a aba **vazia** (entra
    e recebe todos), hash × legado em claro, a **trava local** (o usuário da aba
    **não** entra na máquina com `USUARIOS_JSON`), `listar()` sem vazar hash,
    senha em branco na edição mantendo a atual, e o **ciclo fechado** da
    exportação: exporta → carrega na variável → autentica na "outra máquina".
  - `auth.middleware.test.js` (21): as duas razões de recusa, `PUT`/`PATCH`/`DELETE`
    seguindo o `POST`, o recurso resolvido por função (`lanc.categorias` grava
    subcategoria mas **não** item), e escrita sem `req.user` não vazando acesso.
- `node --check` OK em **todo** `backend/src`.
- `vite build` OK — **1282 módulos** (1280 + `navegacao.js` + `Usuarios.jsx`).
- **NÃO exercitado:** nenhuma tela foi aberta; a aba `USUARIOS` **não** foi criada
  na planilha (ao contrário da `CATEGORIA`, nenhum boot foi feito nesta frente); e
  o login real com usuário da aba não foi testado contra o Google.

### Pendências desta frente

- **Teste manual, na ordem — o primeiro é o que não pode falhar:**
  1. 🔴 **Subir com a aba `USUARIOS` vazia e o `.env` atual** e confirmar que o
     admin entra e vê **tudo**. É o cenário de toda instalação existente.
  2. Criar um usuário "só consulta" com **apenas** Dash Custos e conferir que o
     menu dele tem **uma** seção com **um** item, e que digitar `/custos` na URL o
     devolve para o dashboard.
  3. Conferir que esse usuário **não** vê a tela de Usuários nem a si mesmo.
  4. Criar um "pode lançar" com só dashboards e confirmar que ele **não grava**
     (a tela avisa, e a API recusa com `SEM_MODULO`).
  5. **Exportar** o `.env`, colar numa segunda instalação e confirmar que **só** o
     usuário exportado entra lá — e que o admin do `.env` daquela máquina continua
     entrando.
  6. Conferir que a senha **não** aparece em lugar nenhum: nem na planilha, nem na
     resposta da API, nem no arquivo exportado.
- 🔴 **Trocar a senha do admin.** Ela é curta (os dois documentos já apontavam) e
  foi exposta em texto durante a sessão de desenvolvimento. A tela nova facilita a
  troca. O valor **não** é registrado neste documento, que é versionado — o
  projeto já perdeu uma chave assim no achado de 25/07.
- **Fase 2 (Validação de notas)** segue não iniciada; o módulo dela já está
  reservado. As decisões 4 e 5 dos documentos continuam abertas (desvalidar guarda
  histórico? notas sem número entram?).
- **Isolamento de dado por submódulo** fica fora por decisão: "basta esconder as
  telas". Se a exigência mudar, são endpoints novos e recortados.

---

## Versão 1.9 — Fase 2: **Validação de notas**

> **Não publicada.** Versões em **1.9.0**. Com esta frente, as **três** da 1.9
> estão implementadas (ordem executada: 1 → 3 → 2) e validadas manualmente pelo
> gestor.

### Decisões fechadas antes de escrever código

| # | Decisão | Resposta |
|---|---|---|
| 4 | Desmarcar o visto guarda histórico? | **Não.** A linha é apagada. Registrado o que se perde: não há como responder "quem tirou o visto e quando". Se a pergunta aparecer, a mudança é uma aba de histórico nova — não mexer nesta. |
| 5 | Lançamentos **sem nº de nota** entram? | **Sim**, agrupados por `fornecedor + data`. Deixá-los fora faria uma parte dos custos nunca passar pela conferência, que é o oposto do objetivo. |
| 6 | Validar exige admin? | **Sim** (fechada na Fase 3). O visto é escrita. |

Também ficou registrado, da exportação do `.env`: ela **continua sendo só a linha
`USUARIOS_JSON`**. O gestor levantou devolver o `.env` pronto, e a razão de não
fazer não é o token — é que um `.env` que funcione precisa de
`GOOGLE_CREDENTIALS_JSON` (a **chave privada** da Service Account) e de
`JWT_SECRET` (quem o tem **forja token de admin**). Servi-los ao navegador os
colocaria num arquivo que trafega — o caminho exato do achado de 25/07. Mantido
como está, por decisão do gestor depois de ver o trade-off.

### O espelho de regra que foi aceito de propósito

A identidade da nota (`chaveNota`) já existia em `frontend/src/utils/notas.js`
desde a 1.5.1. Esta frente a **duplicou** no servidor
(`backend/src/utils/nota-chave.js`), e espelho de regra é dívida — o projeto já
paga uma em `recorrencia.js`.

**Foi inevitável, e o motivo importa:** ao gravar o visto, o total e a contagem de
linhas da nota precisam ser calculados por **quem grava**. Se o navegador os
enviasse, um cliente com dado velho registraria números errados e a detecção de
"alterada após a validação" passaria a **mentir** — exatamente o que esses dois
campos existem para impedir. Então o backend agrupa (autoritativo) e o frontend
só exibe; a cópia do frontend segue servindo as dialogs dos dashboards.

> Consequência registrada nos **dois** arquivos, com aviso cruzado: a regra tem
> de ser idêntica, **inclusive o placeholder `—`** que o frontend põe no lugar de
> campo vazio (`normalizarLinhas`) antes de montar a chave. Divergir faria a mesma
> nota ter duas identidades e o visto "desaparecer" sem erro na tela. Há teste
> travando os dois formatos.

### Modelo de dados — uma linha por nota validada

```
NOTAS_VALIDACAO: | UUID | CHAVE_NOTA | FORNECEDOR | NUM_NOTA | DATA_NOTA
                 | VALIDADO_POR | VALIDADO_EM | TOTAL_NA_VALIDACAO | LINHAS_NA_VALIDACAO |
```

Escolhida a **opção B** do documento de definição. A alternativa (uma coluna
`VALIDADA` em `CUSTOS`) custaria **N células por nota** — uma por item — e
alargaria a aba mais pesada do sistema, escrevendo na mesma faixa dos dados
fiscais. Aqui é **1 linha por nota**, e sobra espaço para guardar quem validou e
quando.

**`TOTAL_NA_VALIDACAO` e `LINHAS_NA_VALIDACAO` são o coração da frente.** Uma nota
conferida hoje pode ser editada amanhã: valor corrigido, item excluído, linha nova
no mesmo número. Guardando o total e a contagem **do momento do visto**, a tela
compara com o estado atual e mostra três situações:

| Situação | Quando |
|---|---|
| **pendente** | sem visto |
| **validada** | com visto, e total **e** contagem batem — mostra quem e quando |
| **⚠ alterada** | com visto, mas a nota mudou depois dele |

Sem esses dois campos o controle **envelhece em silêncio**, e um controle que
mente é pior que nenhum.

**Dois cuidados no comparador:**

- **Tolerância de um décimo de centavo** (`0.005`) no total. Comparar float por
  igualdade exata marcaria notas como alteradas por ruído de arredondamento, e um
  alerta que dispara sozinho é tão ruim quanto um que não dispara. Teste nos dois
  lados do limite: `100.001` **não** alerta, `100.01` alerta.
- **Revalidar atualiza o registro** em vez de duplicá-lo. É assim que alguém diz
  "olhei de novo, agora está certo" e tira o alerta. Sem isso, uma nota corrigida
  ficaria marcada como alterada **para sempre**.

**Limite honesto da detecção, registrado:** ela compara total e número de linhas,
não o conteúdo item a item. Trocar `100 + 200` por `150 + 150` mantendo as duas
linhas passa como "validada". Há teste cobrindo esse caso — não para celebrá-lo,
mas para que a limitação esteja escrita e ninguém a descubra num fechamento.

### A tela

Mestre-detalhe: as notas em cima, e clicar numa abre os **lançamentos dela**
embaixo. Os filtros são **os mesmos de Custos** (Mês/Ano multi, Dia, Categoria,
Subcategoria multi, Fornecedor, Tag com `(sem tag)`, Nº Nota, Item), mais
**Validada: não / sim / alteradas**. Validação **em lote** pela seleção por
checkbox, com "selecionar todas do recorte" — conferir 30 notas uma a uma no
fechamento não se sustentaria.

> **Semântica do filtro, que vale saber:** uma nota agrupa lançamentos que podem
> ter categorias, subcategorias e itens diferentes. Então "categoria = CMV"
> significa **notas que têm alguma linha em CMV** — e o detalhe segue mostrando a
> nota **inteira**, não só as linhas que casaram, porque conferir meia nota contra
> o papel não serve para nada.

**A tela não edita custo**, por decisão: duplicaria a tela de Custos. Cada nota
tem um **"ver em Custos"** que cai já filtrado nela — e para isso a tela de Custos
passou a aceitar `?nota=`, no mesmo padrão de `mes`/`dia`/`item` que o calendário
de Recorrentes já usava. (Sem esse acréscimo o link existiria e não filtraria
nada.) É um `Link` do router, não um `<a href>`: um href recarregaria o app
inteiro e refaria todas as chamadas da sessão.

**O visto não é anônimo**, e `VALIDADO_POR` **não vem do corpo da requisição**:
sai do token (`req.user.email`). Senão quem chamasse a API poderia atribuir o
visto a outra pessoa.

### O módulo reservado se pagou

A Fase 3 reservou `notas.validacao` no catálogo **antes de a tela existir**. Esta
frente só **tirou a marca de `reservado`** — nenhum usuário já cadastrado precisou
ser reeditado para ganhar o módulo, e a lista de permissões não teve retrabalho.
É o custo que o documento de definição previa para inverter a ordem das fases, e
ele foi evitado de propósito.

### Changelog técnico — 1.9 Fase 2 (por arquivo)

**Backend**

| Arquivo | O que mudou |
|---|---|
| `src/utils/nota-chave.js` | **Novo** — `chaveNota` (linha crua da planilha) e `PLACEHOLDER`, com o aviso cruzado do espelho. |
| `src/services/notas.js` | **Novo** — `agrupar` (colapsa lançamentos em notas, inclusive as sem número), `listar` (cruza com a aba e classifica nas três situações), `validar` (recalcula total/linhas **aqui**, lote numa escrita, revalidação atualizando) e `invalidar` (apaga, sem histórico). |
| `src/routes/notas.js` | **Novo** — `GET /`, `POST /validar`, `POST /invalidar`. `por` sai do token. |
| `src/services/sheets.js` | Aba `NOTAS_VALIDACAO` em `TABS`. |
| `src/utils/modulos.js` | `notas.validacao` deixou de ser `reservado`. |
| `src/app.js` | Monta `/api/notas` com o recurso `notas`. |
| `test/notas.test.js` | **Novo** — 34 asserções. |
| `test/modulos.test.js` | O bloco do módulo de notas passou a afirmar que ele **não** é mais reservado, e que quem valida **não grava custo**. |

**Frontend**

| Arquivo | O que mudou |
|---|---|
| `src/pages/Notas.jsx` | **Novo** — a tela mestre-detalhe, os 9 filtros, o lote, as três situações com explicação no `title`, e o detalhe com total da nota. |
| `src/api/resources.js` | `notasApi` (listar/validar/invalidar). |
| `src/utils/notas.js` | Aviso do espelho no `chaveNota`, apontando para o arquivo do backend. |
| `src/pages/Custos.jsx` | Passou a aceitar `?nota=` na URL, para o "ver em Custos" cair filtrado. |
| `src/utils/navegacao.js`, `src/App.jsx` | Seção "Notas" (✅) e rota `/notas`. |

### Validação

- **192/192** em `npm test --prefix backend` (eram 158; **+34**).
  - A chave da nota nos **dois** formatos, incluindo o placeholder `—`.
  - Agrupamento: linhas colapsando, notas sem número agrupando por fornecedor +
    data, datas diferentes **não** colapsando, e **reconciliação** (somar as notas
    reproduz a soma dos lançamentos, e as linhas todas são contadas).
  - As três situações, com os **três** caminhos para "alterada" (valor corrigido,
    linha excluída, linha nova), os dois lados da tolerância de centavo, e a
    revalidação limpando o alerta.
  - `validar`: total e contagem **recalculados no servidor** mesmo quando o cliente
    manda números (teste passa `total: 99999` e confere que gravou o real), lote
    numa escrita só, chave repetida não duplicando, e chave inexistente reportada
    em vez de gravada.
  - `invalidar`: apaga, em lote, e desmarcar o que não estava marcado não é erro.
- `node --check` OK em todo `backend/src`; `vite build` OK — **1283 módulos**.
- **NÃO exercitado:** nenhuma tela aberta; a aba `NOTAS_VALIDACAO` **não** foi
  criada na planilha (nenhum boot foi feito nesta frente).

### Pendências desta frente

- **Teste manual:**
  1. Abrir a tela e conferir que as notas aparecem agrupadas — e que **lançamentos
     sem nº** aparecem como nota, com o fornecedor e a data.
  2. Validar uma nota e conferir **na planilha** que foi gravada **uma** linha, com
     seu e-mail em `VALIDADO_POR`.
  3. 🔴 **Editar o valor de um item dessa nota em Custos** e voltar: ela tem de
     aparecer como **⚠ mudou após o visto**, e o `title` deve mostrar o total
     antigo. É o teste que prova que o controle não mente.
  4. **Revalidar** e conferir que o alerta sai e a planilha segue com **uma** linha.
  5. Validar **em lote** (selecionar todas do recorte) e conferir a contagem.
  6. **Remover o visto** e conferir que a linha **desaparece** da planilha
     (decisão 4).
  7. O **"ver em Custos"** deve cair já filtrado pelo número da nota.
  8. Com um usuário de **perfil leitura** que tenha o módulo: a tela abre, mas sem
     checkbox nem botões de validar.
- **Linhas de validação órfãs** (achado em 19/10, ao montar o roteiro de teste).
  A identidade da nota inclui o **nº** e a **data**. Editar um desses dois campos
  num lançamento já validado faz dele uma nota **diferente**: a nova aparece como
  pendente (correto) e o visto antigo fica **órfão** — some da tela, porque
  `listar()` só percorre notas derivadas de CUSTOS, mas a linha **permanece** na
  aba. Nada fica errado nos números e nenhuma nota é marcada como validada
  indevidamente; o custo é acúmulo invisível de linhas e de células. Editar
  **valor, quantidade ou item** não tem esse efeito (a identidade não muda) — é o
  caso comum. Conserto previsto: varrer as linhas sem nota correspondente na
  próxima validação. Não feito nesta versão.
- **Três abas novas na planilha** ao todo na 1.9 (`CATEGORIA`, `USUARIOS`,
  `NOTAS_VALIDACAO`). Só a primeira existe hoje; as outras duas são criadas no
  próximo boot. Cada aba consome células da cota de 10M — o medidor em
  Configurações segue sendo a forma de acompanhar.
- **Bump de versão e publicação** das três fases — a decisão de comunicação segue
  aberta (uma 1.9.0 com tudo, ou 1.9.0/1.9.1/1.9.2).
