import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// Identificador da versão publicada: vai dentro do app e num arquivo version.json fora do cache.
// O app compara os dois e, se houver versão nova no servidor, limpa o cache e recarrega.
const VERSAO = String(Date.now())
const versaoJson = {
  name: 'versao-json',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ versao: VERSAO }) })
  }
}

// Build de produção sem o endereço e a chave pública do Supabase gera um site que não abre:
// para o build aqui, em vez de publicar um zip quebrado.
const exigirSupabase = {
  name: 'exigir-supabase',
  apply: 'build',
  configResolved(config) {
    const env = loadEnv(config.mode, process.cwd(), 'VITE_')
    if (!env.VITE_SUPABASE_URL || !env.VITE_SUPABASE_ANON_KEY) {
      throw new Error('Falta VITE_SUPABASE_URL ou VITE_SUPABASE_ANON_KEY (.env.local). O site gerado não abriria.')
    }
  }
}

export default defineConfig({
  // CSS minificado para Safari 15: sem isso o Vite reescreve min-width/max-width como (width>=...), que o iPhone só entende a partir do iOS 16.4.
  build: { chunkSizeWarningLimit: 600, cssTarget: ['chrome111', 'safari15', 'ios15'] },
  define: { __VERSAO__: JSON.stringify(VERSAO) },
  plugins: [
    exigirSupabase,
    versaoJson,
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['marca/*.webp', 'icons/icon-64.png', 'icons/icon-192.png', 'icons/badge-96.png'],
      includeManifestIcons: false,
      manifest: {
        name: 'Quiropraxia Dr. Pablo Andrade',
        short_name: 'Dr. Pablo',
        description: 'Seu acompanhamento com o Dr. Pablo Andrade.',
        lang: 'pt-BR',
        start_url: '/p',
        scope: '/',
        display: 'standalone',
        background_color: '#FFFFFF',
        theme_color: '#0A383A',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        // Dados de saúde nunca ficam em cache: só o app (HTML/JS/CSS) é cacheado.
        navigateFallback: '/index.html',
        runtimeCaching: [],
        // Leitura de movimento (cerca de 20 MB): baixada só por quem faz os testes com a câmera.
        globIgnores: ['avisos-sw.js'],
        // Aviso do lembrete de exercício (notificação).
        importScripts: ['avisos-sw.js'],
        // Versão nova assume na hora (sem esperar o usuário fechar todas as abas).
        skipWaiting: true,
        clientsClaim: true,
        cleanupOutdatedCaches: true
      }
    })
  ]
})
