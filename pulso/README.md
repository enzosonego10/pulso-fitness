# PULSO

Aplicativo Expo / React Native para Android e iOS.

## Recursos deste primeiro corte

- Biblioteca pesquisável de 500 exercícios importados do CSV; campos ausentes permanecem vazios.
- Criação de fichas escolhendo exercícios.
- Persistência local de fichas e sessão em andamento.
- Registro de carga, repetições e séries.
- Cronômetro calculado por timestamps, retomado após reabrir o app.
- Paleta PULSO e navegação inferior com cinco áreas.
- Biblioteca geral de exercícios em modo consulta e seletor independente dentro da criação de fichas.
- Atalho de retorno no seletor, botão Voltar Android com histórico de telas e saída ao pressionar duas vezes na tela inicial.
- Criação por prompt com revisão da sugestão, apoiada por Edge Function que valida IDs contra o catálogo.

O app usa Supabase Auth com sessão persistida pelo SDK e permite criar conta/entrar pela aba Perfil. A Edge Function `generate-workout` valida a sessão, consulta apenas exercícios existentes no catálogo e valida os IDs antes de responder. A IA só fica operacional depois de configurar `OPENAI_API_KEY` em Edge Function Secrets no Supabase. O build recebe `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` via ambiente; a chave publicável tem RLS e não é uma chave de servidor.

Login e sessão Supabase estão conectados. Fichas e sessões deste corte ainda usam armazenamento local; sincronização dessas informações, importação de ficha textual, notificações e histórico persistido seguem pendentes.

## Executar

```sh
npm ci
npx expo start
```

## APK no GitHub Actions

O workflow `.github/workflows/android-apk.yml` faz build de release sem assinatura de loja e publica o arquivo como artifact `pulso-android-apk`. Envie o repositório ao GitHub e execute o workflow em **Actions → Build PULSO Android APK → Run workflow** (ou faça push de alterações em `pulso/`). Baixe o APK na página da execução.

O APK é compilado pelo GitHub Actions em `.github/workflows/android-apk.yml`; o workflow publica `app-release.apk` como artefato da execução.

## Banco Supabase

`supabase-schema.sql` e `supabase-seed.sql` são cópias do esquema e carga iniciais em `../supabase/`. Eles foram aplicados no projeto Supabase PULSO; o seed carregou os 500 exercícios originais.
