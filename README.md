# 💰 InterCopy Finances (Fluxar)

Aplicativo de **gerenciamento financeiro pessoal** desenvolvido para controle de receitas, despesas e organização financeira, com interface moderna e foco em usabilidade.

O projeto foi construído utilizando **Next.js**, **React**, **Tailwind CSS**, **ShadCN UI** e **Supabase**, aplicando boas práticas de desenvolvimento frontend e integração com serviços em nuvem.

---

## 🚀 Funcionalidades
- Cadastro e visualização de receitas e despesas
- Organização financeira por categorias
- Interface responsiva e moderna
- Login e dados no Supabase, com cada usuário vendo só os próprios dados (RLS)

---

## 🛠️ Tecnologias Utilizadas
- **Next.js**
- **React**
- **Tailwind CSS**
- **ShadCN UI**
- **Supabase (login, banco Postgres, tempo real e imagens)**
- **Node.js**

---

## 📦 Como executar o projeto localmente

Precisa de Node.js e Docker (para o Supabase local).

```bash
git clone https://github.com/Eliabe01/Fluxar.git
cd Fluxar
npm install
npx supabase start            # sobe o Supabase local e cria as tabelas
cp .env.example .env.local    # preencha com a URL e a publishable key mostradas acima
npm run dev                   # http://localhost:9002
```

## 🗄️ Configurar o Supabase de produção

1. Crie um projeto em [supabase.com](https://supabase.com/dashboard).
2. Crie as tabelas: cole [o SQL da migração](supabase/migrations/20261226000000_fluxar_schema.sql) no **SQL Editor** e execute, ou rode `npx supabase link` e `npx supabase db push`.
3. Em **Authentication > URL Configuration**, defina a *Site URL* com o endereço do app e adicione `https://SEU-APP/**` às *Redirect URLs*. Sem isso, os links de confirmação e de recuperação de senha não abrem o app.
4. Na Vercel, cadastre `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` e `GEMINI_API_KEY` e publique de novo.
5. Crie sua conta no app. Se só você for usar, desligue depois o cadastro de novos usuários nas configurações de **Authentication**.

O app não usa a chave secreta (`service_role`) do Supabase. Não a coloque no repositório nem em variáveis `NEXT_PUBLIC_*`.
