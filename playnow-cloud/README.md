# PlayNOW

Portal independente para descobrir experiências Roblox. Inclui pesquisa, biblioteca simples, favoritos guardados localmente, histórico recente, cronómetro manual de sessão e instalação como PWA.

## Como funciona

- As ligações de experiências abrem em https://www.roblox.com.
- A autenticação acontece apenas na Roblox. O PlayNOW não recolhe palavras-passe, cookies ou tokens.
- Quando a conta e o dispositivo são elegíveis, a Roblox pode disponibilizar a opção Web Play na página da experiência.
- O cronómetro é local e manual: começa quando o utilizador abre um jogo pelo PlayNOW e só termina quando carrega em «Terminar sessão». Não deteta o estado real do jogo.
- Favoritos, histórico recente e cronómetro ativo ficam guardados no armazenamento local do navegador.
- A PWA guarda a interface principal para abrir o PlayNOW offline; abrir experiências Roblox requer ligação à internet.

## Aplicação instalável

- manifest.webmanifest define o nome, o ícone e a apresentação em janela autónoma.
- sw.js guarda os ficheiros públicos da interface e atualiza a cache quando existe ligação.
- O botão de instalação usa o pedido do navegador quando este está disponível e apresenta instruções alternativas nos restantes casos.
- A instalação não instala o Roblox nem permite executar jogos offline.

## Requisitos do Roblox Web Play

A documentação oficial indica Google Chrome atualizado em Windows, Mac e Android, com disponibilização gradual e requisitos específicos do dispositivo e da conta. iPhone/iPad ainda não estão suportados pelo Web Play.

https://en.help.roblox.com/hc/en-us/articles/56268653893524-Play-Roblox-in-Your-Web-Browser-Web-Play-Beta

## Privacidade e limites

- Nunca pedir a palavra-passe Roblox no PlayNOW.
- Não incorporar nem modificar o cliente Roblox.
- O Web Play não pode ser forçado nem desbloqueado pelo PlayNOW.
- Este site não é um serviço de cloud gaming; a execução, quando disponível, é feita pela Roblox no dispositivo do utilizador.

## Build

- npm run check
- npm run build

O resultado da build é escrito em dist/.
