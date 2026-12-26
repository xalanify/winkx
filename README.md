# WinkX — Beta 0.2.0

**SCAN. IDENTIFY. DRIVE.**

App PWA mobile-first inspirada no estilo de scanner de carros do universo GTA 6: aponta a câmara a um veículo na rua (ou escolhe uma foto da galeria), identifica marca, modelo, ano, cavalos, matrícula e preço estimado.

🌐 **Online (GitHub Pages):** https://xalanify.github.io/winkx/

## Estado desta versão

- **Versão:** 0.2.0 beta
- **Foco:** telemóvel / PWA (Android e iPhone), com fallback para desktop
- **IA de visão online (por defeito, sem chave):** identifica marca, modelo, versão, ano/geração, potência, motorização, combustível, cor, matrícula e preço estimado para Portugal com referências AutoScout24, mobile.de e OLX
- **IA avançada opcional:** chave da API Gemini (Google AI Studio) guardada apenas no dispositivo; usada como motor principal quando existe
- **IA local de recurso:** MobileViT (Transformers.js) para classe + Tesseract.js (OCR) para matrícula + análise de píxeis para cor, quando a rede/IA online falha
- **Preço:** intervalo estimado pela IA + links diretos para anúncios reais em AutoScout24, mobile.de e OLX
- **Privacidade:** sem contas; as fotos e o histórico ficam no dispositivo (a foto é enviada apenas para análise de visão)

## Funcionalidades

- Fluxo de instalação PWA:
  - Em telemóvel fora do modo app, aparece logo o ecrã **Instala o WinkX**
  - **iPhone/Safari:** instruções passo a passo (Partilhar → Adicionar ao Ecrã Principal)
  - **Android/Chrome/Edge:** botão nativo de instalação quando disponível + instruções do menu
  - Dentro do PWA (modo standalone) o ecrã de instalação não aparece
- **Câmara ou galeria:** scanner ao vivo com permissão de câmara + botão **Galeria** que abre o seletor de fotos do telemóvel (sem forçar a câmara)
- Compressão automática da foto (máx. 1280 px, JPEG) antes da análise
- Resultado visual com:
  - marca, modelo e versão
  - ano e geração aproximada
  - potência (CV), motorização e combustível
  - classe/categoria e cor dominante
  - matrícula editável (IA ou OCR)
  - intervalo de preço estimado para Portugal + nota de mercado
  - links para AutoScout24, mobile.de e OLX
  - nível de confiança da IA
  - leitura WinkX e motor usado
- Histórico local dos scans
- Definições com chave Gemini opcional
- Botão de exemplo para testar o scan sem carro por perto

## Limitações conhecidas (beta)

- A IA de visão online é um serviço gratuito sem chave (com quota diária partilhada); se estiver indisponível, o WinkX usa o Gemini (se houver chave) ou a IA local.
- O preço é uma **estimativa** baseada em anúncios usados típicos em Portugal/Alemanha; varia com quilómetros, estado, equipamento e região — confirma sempre nos links dos classificados.
- O OCR lê matrículas portuguesas quando estão visíveis e legíveis; em condições fracas de luz pode falhar (podes corrigir manualmente).
- A consulta automática a bases de dados de matrículas portuguesas (ex.: MatriculAZ) não está integrada nesta beta — exige chave/API própria.
- O primeiro scan no modo local carrega o modelo de visão (~23 MB, fica em cache no dispositivo).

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
│  │  ├─ car.js            # prompt, normalização da ficha, preço e links de mercado
│  │  ├─ winkai.js         # IA de visão online gratuita (sem chave)
│  │  ├─ gemini.js         # IA avançada opcional (Gemini)
│  │  ├─ vision.js         # IA local (MobileViT + OCR + cor) e compressão de imagem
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
