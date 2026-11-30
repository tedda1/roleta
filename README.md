# Roleta Constelação · Convenção 2026

Roleta de brindes para a confraternização **OncologyGroup — "A nossa força é brilhar juntos"**,
feita para rodar numa **tela touch** (totem) em um PC desconhecido, **sem internet**.

**Fluxo do participante:** a tela inicial mostra só o campo de CPF (com teclado numérico na tela).
Quando o CPF é confirmado:

- **3D**, com várias entradas (Administrador > **Entrada 3D**, ou `?entrada=cadentes|helice|serpente|raios|estrela`):
  - **Estrelas cadentes (padrão, ~4,5 s; ~3,2 s no leve):** a câmera **viaja pelo espaço** junto com uma
    revoada de **9 estrelas cadentes, uma para cada cor da logo** (riscos de velocidade, constelações passando,
    acendendo e se ligando às cadentes). No fim a câmera se afasta, as cadentes fecham uma espiral e,
    ao se juntarem, **formam a roleta** (flash, onda de choque, face revelada de dentro para fora,
    aro acendendo nas cores da logo, pinos, ponteiro caindo).
  - **Coreografias das cadentes** (mesma viagem, outro desenho): **Hélice** (saca-rolhas em volta da
    rota), **Serpente** (fila ondulando à frente, que se enrola em sequência) e **Raios de estrela**
    (anel emoldurando a vista; no fim as 9 chegam retas de 9 direções e desenham uma estrela).
  - **Estrela viajante (~5 s; ~3,5 s no leve):** o cartão do CPF vira uma estrela que viaja pelo
    espaço, explode numa supernova e vira a roleta.
  - No instante em que a roleta se forma toca um **som** sintetizado, à escolha (Administrador >
    **Som da roleta**, ou `?som=`): *Acorde brilhante*, *Sinos*, *Cristal mágico*, *Impacto cósmico*
    e *Fanfarra*. Trocar o som já toca o novo; o botão **▶ Ouvir som** repete.
  - **Música de fundo** "Constelação", sintetizada na hora (sem arquivo, sem direitos autorais):
    Ré maior, 100 BPM, pad, arpejo cintilante com eco, baixo, batida leve de festa e brilhos.
    Volume em Administrador > **Música de fundo** (desligada/baixa/média/alta) ou `?musica=`;
    baixa sozinha durante o giro e nos efeitos fortes. No totem começa sozinha (o `INICIAR.cmd`
    libera o autoplay); num navegador comum, no primeiro toque. Som do evento desligado = sem música.
  - **Efeitos sonoros:** teclas do CPF, viagem das cadentes (ar subindo e cintilações),
    sininho quando uma constelação acende, "whoosh" ao soltar a roleta, comemoração no resultado
    e um assobio baixinho quando uma cadente de fundo cruza o céu.
  - **Fundo do espaço:** nebulosas nas cores da paleta/logo e a Via Láctea (com faixas de poeira),
    geradas uma vez na GPU ao abrir (`src/palco3d/ceu.ts`), mais estrelinhas concentradas na faixa.
    As constelações têm linhas finas e suaves (com um brilho que corre por elas) e estrelas com
    raios em cruz; as fitas coloridas são faixas de seda com núcleo, fios e pulsos de luz; e de vez
    em quando uma **estrela cadente** cruza o fundo (`src/palco3d/enfeites.ts`).
  - A animação de entrada **sempre vai até o fim** (tocar na tela não pula).
- **2D:** o cartão "descola" da tela e a roleta "levanta" em perspectiva via CSS (~1,3 s).

**Girar:** não há botão — o participante **arrasta a roleta com o dedo, no sentido horário,** e solta (um lance rápido ou
um arrasto de ~1/10 de volta). A roleta **só gira no sentido horário**: arrastar para trás não a move, e um traço de luz sutil com setinhas ao lado da roleta mostra o sentido. O giro dura de **7 a 11 s** (≈8,5 s), conforme a força do lance. Ao parar, a **fatia vencedora acende**, o ponteiro pulsa e uma
explosão de estrelas cadentes nas cores da logo sai do ponteiro. O **centro da roleta é a logo da empresa** num medalhão claro (`public/marca/logo-oncologygroup.webp`),
no 2D e no 3D. Depois do resultado, volta para a tela de CPF.

- **Versão 2D com detalhes 3D** (`/`): roleta em canvas com perspectiva, espessura, aro metálico, brilho e céu da identidade visual. Leve: só anima `transform`.
- **Versão 3D interativa** (`/3d/`): three.js; a roleta "descola" da tela e ganha volume, câmera viva com parallax, agarrar-e-lançar com o dedo, faíscas ao tocar o céu e revelação com estrelas que formam uma estrela. Se o PC não aguentar, cai sozinha para o 2D sem perder nada.
- **Diagnóstico** (`/diagnostico/`): roda no PC do evento e diz se use 2D ou 3D.
- **Teste 3D** (`/teste-3d/`): a versão 3D com **dados de exemplo**, num banco separado (nunca mexe no
  evento real). Abre sozinha com 8 brindes e traz uma barra de controles: *CPF de teste*, *Girar*,
  *Automático* (joga sem parar, ótimo para ver a roleta encolher e medir desempenho), *Reiniciar brindes*,
  troca 2D/3D, modo leve e um medidor de quadros por segundo. PIN do administrador da demonstração: `1234`.

## Design da roleta

A mesma roleta redonda, com outra aparência (face, aro, pinos e ponteiro, no 2D e no 3D).
Escolha em Administrador > **Design da roleta** (ou `?tema=`; na tela de teste, botão **Design**):

| Design | Como é |
|---|---|
| **Constelação** (`constelacao`, padrão) | O original: azuis da paleta, estrelas no aro, fitas de luz |
| **Neon** (`neon`) | Fundo quase preto, cada fatia contornada por um tubo de neon na cor da logo, nomes brilhando |
| **Gala dourada** (`ouro`) | Fatias alternando ouro e azul profundo (pérola quando o número é ímpar), divisórias e losangos dourados, aro de ouro e pinos de pérola |
| **Show de cores** (`show`) | Fatias cheias nas cores da logo, brilho de vidro, divisórias brancas, lâmpadas no aro e aro cromado |
| **Galáxia** (`galaxia`) | Cada fatia uma nebulosa (roxo, azul, verde-água) com estrelas, aro iridescente |

Código: `src/arte/temas.ts` (estilos de aro/ponteiro/metais) e `src/arte/faceTemas.ts` (faces).

## Versões do sorteio

Em Administrador > **Versão do sorteio** (ou `?versao=`; na tela de teste, botão **Versão**):

| Versão | Como é |
|---|---|
| **Roleta** (`roleta`, padrão) | A roleta 2D/3D de sempre |
| **Constelação** (`constelacao`) | Cada brinde é uma estrela em volta da logo; uma cadente percorre a constelação, acendendo estrelas e ligações, e assenta na estrela do brinde (supernova) |
| **Órbitas** (`orbitas`) | A logo é o sol; os brindes são planetas em órbitas inclinadas; o que para na mira do cometa (na frente) é o brinde |
| **Chuva de estrelas** (`chuva`) | Os brindes caem como cadentes em fila; a que fica presa na rede de luz do meio é o brinde |
| **Caça-níqueis cósmico** (`slots`) | Três rolos param em sequência, todos no brinde sorteado, na linha do prêmio |

As versões são só **palcos**: leem o mesmo ângulo da roleta, que vem da máquina de estados, então
param exatamente no brinde já sorteado e gravado. São desenhadas em canvas 2D com brilho (leves
para qualquer PC), sobre o céu 2D. O gesto é o mesmo: arrastar e soltar.

## Comemoração do resultado

Quando a roleta (ou a versão escolhida) para, cerca de 1 s depois entra uma **tela de comemoração
em tela cheia** (`src/ui/Celebracao.tsx`): chuva de confetes nas cores da logo, com dois "canhões"
nos cantos; a **foto do brinde** grande com raios de luz girando atrás (sem foto, aparece o
medalhão com a logo); o nome do brinde e o **código de retirada**; e uma **fanfarra** sintetizada
de ~7 s (a música de fundo abaixa enquanto isso). O painel do lado da roleta some no resultado.
**Concluir** volta para o CPF (ou volta sozinho em 12 s).

## Foto dos brindes e relatório

- **Foto:** Administrador > **Brindes** > botão **+ Foto** ao lado de cada brinde. A imagem é
  reduzida (até 640 px, WebP/JPEG) e guardada junto do evento (entra no backup). Aparece no
  resultado quando alguém ganha aquele brinde. **Tirar foto** remove.
- **Relatório:** Administrador > aba Evento > **Baixar relatório (planilha)**. Gera um `.xlsx`
  (abre no Excel, LibreOffice e Google Planilhas) com três abas: **Resumo** (por brinde: inicial,
  ajustes, saíram, estornados, restam, situação e total), **Entregas** (código de retirada, data,
  hora, brinde, tipo e situação) e **Por hora**. **Sem CPF.**

## Qualidade do 3D

O 3D tem três níveis (`src/palco3d/qualidade.ts`), escolhidos em **Administrador > Qualidade 3D**
(ou `?qualidade=leve|normal|alta` na URL):

| Nível | Para quê | O que muda |
|---|---|---|
| Automática (padrão) | — | GPU dedicada conhecida começa em **alta**; o resto em **normal** |
| Leve | PC fraco | Igual ao modo leve de antes (texturas 128–256 px, face 768 px, DPR 1, sem antialias, chegada ~5 s) |
| Normal | GPU integrada | Face 2048 px, brilhos 512 px, metal com matcap de estúdio 512 px, mais polígonos no aro/pinos, cor de saída correta em todos os shaders, MSAA, DPR até 1,5 |
| Alta | GPU dedicada | Tudo do normal + **bloom real** (UnrealBloomPass) com tone mapping Neutral e MSAA 4x num alvo HDR, brilhos 1024 px, anisotropia 16, DPR até 2 (com teto de 4K em pixels) |

O avaliador de desempenho continua só rebaixando: primeiro desliga o bloom, depois diminui a
resolução e, se ainda estiver lento, cai para o 2D (nunca durante o giro ou a viagem da estrela).

## Regras do sorteio

| Regra | Como é garantida |
|---|---|
| Probabilidades iguais | Cada **tipo** de brinde com estoque é uma fatia de mesmo tamanho: chance **1/N**. Sorteio com `crypto.getRandomValues` e amostragem por rejeição (sem viés). |
| Item retirado some | O estoque é derivado das jogadas; quando um tipo zera, a fatia sai e as chances viram 1/(N−1). |
| Um CPF, uma jogada | CPF validado (dígitos verificadores) e transformado em chave PBKDF2 com sal do evento; índice **único** no IndexedDB. |
| Resultado honesto | O brinde é **sorteado e gravado antes** da animação. O giro (botão ou dedo) só define força e sentido; a animação para exatamente na fatia gravada. |
| Queda de energia / recarga | Jogada gravada e não revelada volta como resultado ao reabrir. Ninguém joga duas vezes, nenhum brinde se perde. |

> `"modoSorteio": "porUnidade"` em `brindes.json` muda para chance proporcional ao estoque (ex.: 10 canecas pesam 10×).

## Cadastrar os brindes

O jeito principal é pelo **administrador** (5 toques no canto superior esquerdo ou `Ctrl+Shift+A`):

- **Sem evento aberto → "Novo evento":** nome do evento, PIN novo, modo de sorteio, som e a lista de
  brindes (comece vazio, pelo exemplo ou pelo `brindes.json`). Botão **Abrir evento**.
- **Com evento aberto → aba "Brindes":** adicionar, editar nome e texto da fatia, ±1 no estoque,
  subir/descer (ordem das fatias) e remover. Brinde que já saiu em alguma jogada não é apagado:
  fica desativado (some da roleta) e pode ser reativado.
- Textos com **teclado na tela** (letras, acentos, ç, números); teclado físico também funciona.

Opcional: `public/brindes.json` (fora do git) serve como lista inicial. Formato:

```json
{
  "evento": "Convenção 2026 · Constelação OncologyGroup",
  "pin": "202612",
  "modoSorteio": "porTipo",
  "som": true,
  "brindes": [
    { "id": "caneca", "nome": "Caneca Constelação", "rotulo": "Caneca", "quantidade": 15 }
  ]
}
```

`rotulo` é o texto curto da fatia; `nome` aparece no resultado. Até 24 tipos.

## Desenvolvimento

Requer Node 20.9+ (testado com Node 26 LTS).

```bash
npm install
npm run dev          # http://localhost:3000
npm run verificar    # lint + tipos + testes + build
```

Estrutura:

```
src/core/      regras puras e testadas: cpf, sorteio, geometria do giro, IndexedDB, máquina de estados
src/arte/      paleta, face da roleta (canvas), céu da identidade
src/palco2d/   roleta 2D
src/palco3d/   cena three.js, detecção de GPU e fallback
src/ui/        totem, painel, teclado numérico, administrador, gesto, kiosk
operacao/      servidor local (PowerShell), INICIAR.cmd e guia do dia
```

## Levar para o totem

```bash
npm run build        # gera out/ (site estático)
npm run pacote       # gera pacote-totem/ (site + INICIAR.cmd + servir.ps1 + LEIA-ME.txt)
```

Copie `pacote-totem/` para o PC do evento e dê dois cliques em `INICIAR.cmd`
(ou `INICIAR.cmd 3d`). Não precisa instalar Node. Detalhes em `operacao/LEIA-ME.txt`.

**Atenção:** os dados ficam no navegador para o endereço `http://localhost:4173`. Use sempre o
`INICIAR.cmd` (mesma porta, mesmo perfil). Nunca use `msedge --kiosk` (InPrivate apaga tudo).

Administrador: **5 toques no canto superior esquerdo** ou `Ctrl+Shift+A`, depois o PIN.

## Identidade visual

Paleta oficial do PDF (`#ffffff #6982b0 #616d85 #4c5262 #374254 #0a2248 #11203d #1c2134`);
cores das fitas da capa só como luz/acento. Títulos em **Resagokr** (coloque os `.woff2` em
`public/fonts/`; sem eles usa Jura como reserva) e textos em **Inria Serif**.

## Privacidade (LGPD)

O CPF nunca é gravado: guardamos só uma chave derivada (PBKDF2-SHA-256 com sal do evento).
Isso é **pseudonimização**, não anonimização. Ao fim do evento use *Encerrar evento e apagar dados*
e apague os backups exportados.
