# PULSO Web

Versão HTML estática do PULSO para testar o fluxo do aplicativo sem instalar o APK.

## Testar localmente

Na raiz do repositório, sirva a pasta `web` por HTTP:

```sh
python3 -m http.server 4173 --directory web
```

Depois, abra `http://localhost:4173`.

Os dados ficam no `localStorage` do navegador. A página usa o mesmo catálogo de exercícios de `pulso/assets/exercicios.json`, copiado para esta pasta para funcionar também no GitHub Pages.

## Fluxos disponíveis

- criação manual com séries e repetições por exercício;
- edição e exclusão de fichas;
- seleção de ficha e sessão antes de começar;
- registro opcional ou individual de séries e cargas;
- avanço visual após concluir a última série do exercício;
- finalização automática e histórico local.

O workflow `.github/workflows/deploy-web.yml` publica esta pasta no GitHub Pages sempre que houver atualização em `web/` na branch `main`.
