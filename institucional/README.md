# AndCheck institucional

Página institucional estática da landing page do AndCheck, em português do Brasil. O painel e a demonstração usam exemplos fictícios. Não há CRM, formulário de captação, rastreamento, banco de dados ou dependências externas.

## Identidade do aplicativo

Tokens de `src/app/globals.css`: fundo `#F2F3F5`, texto `#1B1F27`, cartões `#FFFFFF`, primária `#2A2F38`, destaque `#C84F0A`, barra `#171B22`, borda `#D6DAE0`. O escudo no hexágono é a referência da barra lateral (`src/components/layout/sidebar.tsx` e equivalente mobile), não um novo logo. O favicon reutiliza o SVG oficial de `public/icons/andcheck-icon.svg`, sem alterar as cores do ícone. A fonte Inter é a mesma versão usada pelo app, incorporada no HTML (licença em `INTER-LICENSE.txt`). Os estados seguem a hierarquia do `src/lib/semantic-tones.ts`.

## Prévia

Abra `index.html` no navegador ou sirva apenas esta pasta com `python -m http.server 4173`. A página funciona sem instalação. A demonstração inclui cadastro, inspeção e liberação. A última etapa mostra uma prévia fictícia da consulta por QR Code, com TAG, status e validade. O botão no cabeçalho aponta para o login em produção.

## Publicação separada

- Mantenha o app existente em `app.andcheck.com.br`.
- Configure um novo projeto de hospedagem estática com raiz em `institucional/`, servindo o `index.html` diretamente, sem rodar o build do aplicativo.
- Aponte `andcheck.com.br` somente depois de revisar o DNS e verificar se já existe conteúdo no domínio principal. Não altere o DNS de `app.andcheck.com.br`, nem as configurações do banco ou autenticação do app.
- A versão de produção permite indexação. Depois de publicar, confirme que `https://andcheck.com.br/` e `https://andcheck.com.br/andcheck-compartilhamento.png` respondem por HTTPS. Se o endereço definitivo mudar, atualize a URL canônica, `og:url` e `og:image` no HTML.
- **Ver exemplo interativo** abre o exemplo interativo. **Solicitar demonstração** abre o compositor de e-mail para o endereço comercial validado: contato@andcheck.com.br. O rodapé também mostra esse endereço. Não há envio automático pela página.
