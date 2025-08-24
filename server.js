const express = require('express');
const cors = require('cors');
const bodyParser = require('body-parser');
const dotenv = require('dotenv');
const OpenAI = require('openai');
const axios = require('axios');
const multer = require('multer');
const FormData = require('form-data');
const fs = require('fs');

// Carregar variáveis de ambiente
dotenv.config();

const app = express();
const PORT = process.env.PORT || 3001;

// Configuração CORS específica para o domínio
app.use(cors({ 
  origin: ['https://bia.seveadigital.com'], 
  credentials: false 
}));

// Middleware para parsing JSON
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Configuração do multer para upload de áudio
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
});

// Inicializar OpenAI
const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
});

// Rota de health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'OK', message: 'BIA API está funcionando!' });
});

// Rota para STT (Speech-to-Text)
app.post('/api/stt', upload.single('audio'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'Arquivo de áudio é obrigatório' });
    }

    // Criar stream do arquivo
    const audioStream = fs.createReadStream(req.file.path);
    
    // Enviar para OpenAI Whisper
    const transcription = await openai.audio.transcriptions.create({
      file: audioStream,
      model: "whisper-1",
      language: "pt"
    });

    // Limpar arquivo temporário
    fs.unlinkSync(req.file.path);

    res.json({
      text: transcription.text,
      status: 'success'
    });

  } catch (error) {
    console.error('Erro no STT:', error);
    
    // Limpar arquivo em caso de erro
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    res.status(500).json({ 
      error: 'Erro ao processar áudio',
      details: error.message 
    });
  }
});

// Rota para processar perguntas e gerar respostas
app.post('/api/chat', async (req, res) => {
  try {
    const { message } = req.body;
    
    if (!message) {
      return res.status(400).json({ error: 'Mensagem é obrigatória' });
    }

    // Chamar OpenAI para gerar resposta
    const completion = await openai.chat.completions.create({
      model: "gpt-3.5-turbo",
      messages: [
        {
          role: "system",
          content: process.env.SYSTEM_PROMPT || "Você é a BIA, uma assistente virtual amigável e útil. Responda de forma clara e concisa."
        },
        {
          role: "user",
          content: message
        }
      ],
      max_tokens: 150,
      temperature: 0.7,
    });

    const response = completion.choices[0].message.content;

    // Gerar áudio com ElevenLabs
    const audioResponse = await generateElevenLabsAudio(response);

    res.json({
      text: response,
      audio_url: audioResponse.audio_url,
      status: 'success'
    });

  } catch (error) {
    console.error('Erro no chat:', error);
    res.status(500).json({ 
      error: 'Erro interno do servidor',
      details: error.message 
    });
  }
});

// Função para gerar áudio com ElevenLabs
async function generateElevenLabsAudio(text) {
  try {
    const response = await axios.post(
      'https://api.elevenlabs.io/v1/text-to-speech/' + process.env.ELEVENLABS_VOICE_ID,
      {
        text: text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.5
        }
      },
      {
        headers: {
          'Accept': 'audio/mpeg',
          'Content-Type': 'application/json',
          'xi-api-key': process.env.ELEVENLABS_API_KEY
        },
        responseType: 'arraybuffer'
      }
    );

    // Salvar áudio temporariamente
    const audioFileName = `audio_${Date.now()}.mp3`;
    const audioPath = `./public/audio/${audioFileName}`;
    
    // Criar diretório se não existir
    if (!fs.existsSync('./public/audio/')) {
      fs.mkdirSync('./public/audio/', { recursive: true });
    }
    
    fs.writeFileSync(audioPath, response.data);

    return {
      audio_url: `/audio/${audioFileName}`,
      audio_path: audioPath
    };

  } catch (error) {
    console.error('Erro ao gerar áudio ElevenLabs:', error);
    throw error;
  }
}

// Servir arquivos estáticos de áudio
app.use('/audio', express.static('public/audio'));

// Rota para listar vozes disponíveis do ElevenLabs
app.get('/api/voices', async (req, res) => {
  try {
    const response = await axios.get('https://api.elevenlabs.io/v1/voices', {
      headers: {
        'xi-api-key': process.env.ELEVENLABS_API_KEY
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('Erro ao buscar vozes:', error);
    res.status(500).json({ 
      error: 'Erro ao buscar vozes',
      details: error.message 
    });
  }
});

// Middleware para rotas não encontradas
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// Middleware de tratamento de erros
app.use((error, req, res, next) => {
  console.error('Erro não tratado:', error);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

app.listen(PORT, () => {
  console.log(`🚀 BIA API rodando na porta ${PORT}`);
  console.log(`📡 CORS configurado para: https://bia.seveadigital.com`);
  console.log(`🎤 STT ativado com OpenAI Whisper`);
  console.log(`🔊 TTS ativado com ElevenLabs`);
});
