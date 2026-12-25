# WinkX — Beta 0.1.0

**SCAN. IDENTIFY. DRIVE.**

App PWA mobile-first inspirada no estilo de scanner de carros do universo GTA 6: aponta a câmara a um veículo na rua, identifica o carro e lê a matrícula.

🌐 **Online (GitHub Pages):** https://xalanify.github.io/winkx/

## Estado desta versão

- **Versão:** 0.1.0 beta
- **Foco:** telemóvel / PWA (Android e iPhone), com fallback para desktop
- **IA local no dispositivo:** MobileViT (Transformers.js) para classificar o veículo + Tesseract.js (OCR) para ler a matrícula
- **Cor dominante:** análise de píxeis no browser
- **IA cloud opcional:** chave da API Gemini (Google AI Studio) guardada apenas no dispositivo, para identificar marca, modelo, ano e matrícula com mais detalhe
- **Privacidade:** sem contas; as fotos e o histórico ficam no dispositivo

## Funcionalidades

- Fluxo de instalação PWA:
  - Em telemóvel fora do modo app, aparece logo o ecrã **Instala o WinkX**
  - **iPhone/Safari:** instruções passo a passo (Partilhar → Adicionar ao Ecrã Principal)
  - **Android/Chrome/Edge:** botão nativo de instalação quando disponível + instruções do menu
  - Dentro do PWA (modo standalone) o ecrã de instalação não aparece
- Pedido de permissão de câmara com estados de erro e alternativa de foto da galeria
- Scanner com HUD de enquadramento, linha de scan e botão SCAN
- Resultado visual com:
  - classe/categoria do veículo
  - cor dominante
  - matrícula em formato português (editável se o OCR falhar)
  - nível de confiança da IA
  - leitura WinkX e motor usado
- Histórico local dos scans
- Página Sobre com informação da versão
- Botão de exemplo para testar o scan sem carro por perto

## Limitações conhecidas (beta)

- A IA local classifica a **categoria** do veículo e a **cor**, não marca/modelo exatos. Para marca/modelo/ano, adiciona uma chave Gemini nas definições.
- O OCR lê matrículas portuguesas quando estão visíveis e legíveis; em condições fracas de luz pode falhar (podes corrigir manualmente).
- A consulta automática a bases de dados de matrículas portuguesas (ex.: MatriculAZ) não está integrada nesta beta — exige chave/API própria.
- O primeiro scan carrega o modelo de visão (~23 MB, fica em cache no dispositivo).

## Desenvolvimento local

```bash
npm install
npm run dev
# abre http://localhost:5174/winkx/
```

Build de produção:

```bash
npm run build
npm run preview
# abre http://localhost:4173/winkx/
```

## Estrutura

```
winkx/
├─ public/                 # ícones PWA, imagem de exemplo, robots
├─ src/
│  ├─ App.jsx              # scanner, gate PWA, resultado, histórico, definições
│  ├─ lib/
│  │  ├─ vision.js         # IA local (MobileViT + OCR + cor)
│  │  ├─ gemini.js         # IA avançada opcional (Gemini)
│  │  ├─ platform.js       # deteção iOS/Android/PWA standalone
│  │  └─ history.js        # histórico local
│  └─ styles.css           # design mobile-first
└─ public/                 # ícones, robots e foto de exemplo
```

## Publicação (GitHub Pages)

O site é publicado a partir do branch **`gh-pages`** (build de produção em `dist/`).
Para atualizar o site:

```bash
npm run build
# copiar dist/ para o branch gh-pages e fazer push
```

## Stack

React 18 · Vite 5 · vite-plugin-pwa · Transformers.js (`@xenova/transformers`) · Tesseract.js · lucide-react
