# AndCheck institucional

Página institucional estática da landing page do AndCheck, em português do Brasil. O painel e a demonstração usam exemplos fictícios. Não há CRM, rastreamento, banco de dados ou dependências externas.

## Identidade do aplicativo

Tokens de `src/app/globals.css`: fundo `#F2F3F5`, texto `#1B1F27`, cartões `#FFFFFF`, primária `#2A2F38`, destaque `#C84F0A`, barra `#171B22`, borda `#D6DAE0`. Os arquivos `andcheck-logo.png`, `andcheck-escudo.png` e `favicon.ico` reproduzem os ativos aprovados do aplicativo e ficam junto do HTML para a hospedagem estática. A fonte Inter é a mesma versão usada pelo app, incorporada no HTML (licença em `INTER-LICENSE.txt`). Os estados seguem a hierarquia do `src/lib/semantic-tones.ts`.

## Prévia

Abra `index.html` no navegador ou sirva apenas esta pasta com `python -m http.server 4173`. A página funciona sem instalação. A demonstração inclui cadastro, inspeção e liberação. A última etapa mostra uma prévia fictícia da consulta por QR Code, com TAG, status e validade. O botão no cabeçalho aponta para o login em produção.

O vídeo “Do cadastro ao QR Code” fica em `videos/`, junto da capa usada pelo player. Ele é servido com a própria página e inicia quando o visitante aciona o player.

## Publicação separada

- Mantenha o app existente em `app.andcheck.com.br`.
- Configure um novo projeto de hospedagem estática com raiz em `institucional/`, servindo o `index.html` diretamente, sem rodar o build do aplicativo.
- Aponte `andcheck.com.br` somente depois de revisar o DNS e verificar se já existe conteúdo no domínio principal. Não altere o DNS de `app.andcheck.com.br`, nem as configurações do banco ou autenticação do app.
- A versão de produção permite indexação. Depois de publicar, confirme que `https://andcheck.com.br/` e `https://andcheck.com.br/andcheck-compartilhamento.png` respondem por HTTPS. Se o endereço definitivo mudar, atualize a URL canônica, `og:url` e `og:image` no HTML.
- **Ver exemplo interativo** leva à demonstração por etapas. **Solicitar teste guiado de 7 dias** leva ao formulário de contato, que não envia nada sozinho: ao enviar, abre o compositor de e-mail para contato@andcheck.com.br com nome, empresa, contato e número de andaimes já preenchidos. O botão de WhatsApp abre https://wa.me/5598991023609. Não há CRM, rastreamento nem banco de dados.
- A seção "Consulta pelo QR Code" usa `celular-moldura.png` (recorte reduzido de `celular`) como moldura; o conteúdo de cada tela é HTML.
- O FAQ de segurança não cita backup nem LGPD de propósito: só incluir depois de definir plano de backup, política de privacidade e canal de atendimento ao titular.
