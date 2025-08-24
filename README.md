# BIA API - Backend

Backend Node.js para o projeto BIA (Bot Inteligente Avançado).

## 🚀 Deploy

### Railway/Render/Fly.io

1. **Crie um repositório** apenas com a pasta `server/`
2. **Configure as variáveis de ambiente** no painel do PaaS:

```env
OPENAI_API_KEY=sua_chave_openai_aqui
DID_API_KEY=sua_chave_did_aqui
DID_API_BASE=https://api.d-id.com
PORT=3001
SYSTEM_PROMPT=Você é a BIA, uma assistente virtual amigável e útil...
```

3. **Start command**: `node server.js`
4. **Configure o domínio**: `api-bia.seveadigital.com`

### VPS (Alternativa)

Se preferir um VPS único, configure o nginx:

```nginx
server { 
  server_name bia.seveadigital.com;
  location / { 
    root /var/www/bia; 
    try_files $uri /index.html; 
  }
  location /api/ { 
    proxy_pass http://127.0.0.1:3001/; 
    proxy_set_header Host $host; 
  }
}
```

## 📡 Rotas da API

- `GET /api/health` - Health check
- `POST /api/chat` - Processar mensagem e gerar resposta
- `GET /api/talk/:talkId` - Verificar status do talk da D-ID

## 🔧 Desenvolvimento Local

```bash
cd server
npm install
npm run dev
```

A API estará disponível em `http://localhost:3001`
