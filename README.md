# PlayNOW

Portal independente para descobrir experiências Roblox e abrir as respetivas páginas oficiais.

## Funcionalidades
- Catálogo inicial de experiências.
- Pesquisa e filtros por categoria.
- Favoritos guardados localmente no navegador.
- Lançador por ID, link de experiência ou pesquisa na Roblox.
- Layout responsivo para desktop e telemóvel.

## Limites de integração
O PlayNOW não incorpora nem executa o motor Roblox. Cada botão de jogo abre a página oficial da experiência. Quando o Web Play estiver disponível para a conta, o navegador e o dispositivo, o utilizador poderá escolher **Jogar no navegador** na página Roblox.

O PlayNOW não pede, recebe ou guarda palavras-passe nem tokens Roblox. O início de sessão é sempre efetuado diretamente na Roblox.

## Desenvolvimento
Requer Node.js 20 ou superior.

```bash
npm run check
npm run build
```

O resultado da build é criado em `dist/`.

## Deploy Render
- Build command: `npm run check && npm run build`
- Publish directory: `dist`
- Runtime: static site
