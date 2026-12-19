import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import { handleAdminAuthRoute, verifyAdminSession } from './server/adminAuth'

function localCmsPlugin(): Plugin {
  return {
    name: 'local-cms-plugin',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const urlPath = (req.url || '').split('?')[0]
        if (urlPath.startsWith('/__local-cms/auth/')) {
          const handled = await handleAdminAuthRoute(urlPath, req, res)
          if (handled) return
        }
        next()
      })

      server.middlewares.use('/__local-cms/save', (req, res) => {
        const session = verifyAdminSession(req)
        if (!session.authenticated) {
          res.statusCode = 401
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized: Admin login required.' }))
          return
        }
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end('Method Not Allowed')
          return
        }
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
        })
        req.on('end', () => {
          try {
            const parsed = JSON.parse(body)
            const targetPath = path.resolve(process.cwd(), 'src/data/siteContent.json')
            fs.mkdirSync(path.dirname(targetPath), { recursive: true })
            fs.writeFileSync(targetPath, JSON.stringify(parsed, null, 2), 'utf-8')
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, savedTo: 'src/data/siteContent.json' }))
          } catch (err) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: String(err) }))
          }
        })
      })

      server.middlewares.use('/__local-cms/upload', (req, res) => {
        const session = verifyAdminSession(req)
        if (!session.authenticated) {
          res.statusCode = 401
          res.setHeader('Content-Type', 'application/json')
          res.end(JSON.stringify({ ok: false, error: 'Unauthorized: Admin login required.' }))
          return
        }
        if (req.method !== 'POST') {
          res.statusCode = 405
          res.end('Method Not Allowed')
          return
        }
        let body = ''
        req.on('data', (chunk) => {
          body += chunk
        })
        req.on('end', () => {
          try {
            const { filename, dataUrl } = JSON.parse(body) as { filename: string; dataUrl: string }
            const match = dataUrl.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/)
            if (!match) {
              throw new Error('Invalid image dataUrl')
            }
            const ext = match[1] === 'jpeg' ? 'jpg' : match[1].replace('+xml', '')
            const safeBase = filename.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 48) || 'photo'
            const outName = `${safeBase}-${Date.now()}.${ext}`
            const uploadsDir = path.resolve(process.cwd(), 'public/uploads')
            fs.mkdirSync(uploadsDir, { recursive: true })
            fs.writeFileSync(path.join(uploadsDir, outName), Buffer.from(match[2], 'base64'))
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: true, url: `/uploads/${outName}` }))
          } catch (err) {
            res.statusCode = 400
            res.setHeader('Content-Type', 'application/json')
            res.end(JSON.stringify({ ok: false, error: String(err) }))
          }
        })
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localCmsPlugin()],
  server: {
    watch: {
      ignored: ['**/public/images/**', '**/public/uploads/**', '**/.local-admin/**'],
    },
  },
  build: {
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-router-dom'],
          'three-vendor': ['three'],
          'motion-vendor': ['lenis', 'lucide-react'],
        },
      },
    },
  },
})
