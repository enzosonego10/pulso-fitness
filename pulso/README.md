# PULSO

Aplicativo Expo / React Native para Android e iOS.

## Recursos deste primeiro corte

- Biblioteca pesquisável de 500 exercícios importados do CSV; campos ausentes permanecem vazios.
- Criação de fichas escolhendo exercícios.
- Persistência local de fichas e sessão em andamento.
- Registro de carga, repetições e séries.
- Cronômetro calculado por timestamps, retomado após reabrir o app.
- Paleta PULSO e navegação inferior com cinco áreas.

Este corte funciona localmente no aparelho. Login, sincronização Supabase, IA, importação de ficha textual, notificações e histórico persistido ainda não estão conectados. A tela não deve ser tratada como versão completa de produção.

## Executar

```sh
npm ci
npx expo start
```

## APK no GitHub Actions

O workflow `.github/workflows/android-apk.yml` faz build de release sem assinatura de loja e publica o arquivo como artifact `pulso-android-apk`. Envie o repositório ao GitHub e execute o workflow em **Actions → Build PULSO Android APK → Run workflow** (ou faça push de alterações em `pulso/`). Baixe o APK na página da execução.

O APK não foi gerado nesta máquina: não há remoto Git configurado nem Android SDK local. A geração exige uma execução do workflow no GitHub.

## Banco Supabase

`supabase-schema.sql` e `supabase-seed.sql` são cópias do esquema e carga iniciais em `../supabase/`. Ainda precisam ser aplicados em um projeto Supabase real e conectados ao app por configuração de ambiente.
