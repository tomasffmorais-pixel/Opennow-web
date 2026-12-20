# PlayNOW Cloud — infraestrutura e bloqueios reais

## Objetivo da primeira versão

Uma única sessão de cada vez, a partir de um browser moderno, com o cliente Roblox oficial a correr sem modificações num computador remoto. O PlayNOW não deve recolher palavras-passe Roblox nem guardar cookies/tokens da Roblox.

## Decisão técnica

Preferir, para a primeira prova de conceito, um servidor físico dedicado com GPU NVIDIA e Windows 10/11 instalado diretamente no hardware. Isto evita a camada de hipervisor. Uma VM também pode ser avaliada, mas só se a GPU física estiver atribuída diretamente à VM por PCIe passthrough. Roblox documenta a exigência para o caso de deteção de VM: https://en.help.roblox.com/hc/en-us/articles/24275616578708-Anti-cheat-Messages

## Investigação de fornecedor (não contratado)

HOSTKEY publica servidores GPU dedicados em centros de dados europeus. A página de gaming lista, entre outros, um servidor RTX 3080 de 8 vCPU/64 GB RAM/512 GB NVMe por €199/mês, marcado como pré-encomenda; a mesma página lista outras configurações e cobrança horária: https://hostkey.com/gpu-dedicated-servers/cloud-gpu-gaming/

A FAQ do fornecedor diz que a GPU do servidor dedicado é exclusiva e que se pode instalar um sistema operativo à escolha: https://hostkey.com/documentation/faq/billing/new_order_gpu/

O fornecedor também vende servidores Windows separados e descreve licenciamento Windows Server nesses produtos, mas isto não confirma que a licença Windows 10/11 ou Windows Server adequada ao Roblox esteja incluída no SKU GPU. Antes de qualquer contratação, um responsável adulto tem de confirmar diretamente com o fornecedor:
- disponibilidade real do modelo e região;
- se aceita instalar e licenciar Windows 10/11 64-bit num servidor GPU dedicado;
- se a GPU é diretamente atribuída ao sistema físico (não uma GPU partilhada/vGPU);
- drivers de vídeo e codificação por hardware;
- limites de tráfego, latência para os Açores e regras de utilização;
- preço final com IVA, renovação, caução, cancelamento e suporte.

Contabo GPU VPS foi excluído como primeira opção: a documentação atual especifica Ubuntu 24.04 como a única imagem disponível e diz que Windows não é suportado: https://docs.contabo.com/docs/servers-hosting/gpu-vps/

Nenhuma conta ou subscrição foi criada.

## Streaming para browser em avaliação

Candidato de software: https://github.com/sweets9/moonlight-web-stream-oidc

A documentação do projeto descreve um cliente web para streaming a partir de Sunshine, WebRTC, opções TURN para NAT restritivo, autenticação nativa OpenID Connect com PKCE e fallback WebSocket. É uma implementação comunitária pequena e não foi auditada nem testada neste projeto. Antes de produção é obrigatório validar versão, licenças (GPL-3.0), dependências, autenticação, isolamento e compatibilidade com o host Windows.

Não expor diretamente o painel ou os endpoints de controlo do host à Internet. A versão de produção requer:
- HTTPS/WSS e OIDC/PKCE;
- sessões de curta duração e credenciais temporárias;
- host de streaming isolado, sem acesso ao sistema de gestão;
- firewall com allowlist, limites de taxa e registos sem segredos;
- TURN próprio ou serviço equivalente para redes/NAT que não aceitem ligação directa;
- teste externo de segurança antes de aceitar outros utilizadores.

## Estado atual

- Site PlayNOW Cloud publicado no Render.
- API de controlo publicada no Render Frankfurt.
- API reporta 0 GPU workers, 0 sessões e recusa `POST /api/v1/sessions` com HTTP 503.
- Não existe um host Windows/GPU provisionado.
- Não existe um gateway WebRTC configurado.
- Não existe uma sessão Roblox real testada.

Esta recusa é intencional: não simular disponibilidade nem encaminhar utilizadores para um host inexistente.

## Sequência restante

1. Responsável adulto confirma disponibilidade, licença Windows e custos do servidor GPU.
2. Provisionar um servidor com GPU dedicada física (ou VM com passthrough validado).
3. Instalar Windows compatível, drivers oficiais NVIDIA, Roblox oficial e host Sunshine.
4. Validar o cliente Moonlight Web/OIDC numa rede privada primeiro.
5. Implementar autenticação, proxy seguro e TURN sem expor o host diretamente.
6. Ligar o worker ao endpoint de capacidade; só então considerar ativar o arranque de sessão.
7. Testar uma única sessão real a partir de Portugal, incluindo latência, input, áudio, vídeo e encerramento limpo.

## Limites de segurança

Não modificar o Roblox, não esconder a virtualização, não contornar anti-cheat, não recolher credenciais Roblox e não publicar portas de controlo do host sem autenticação.