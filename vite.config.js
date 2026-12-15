import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

// Dev-only: the Plate Builder icon review page (#/lab/plate-builder/icons)
// saves its comments to a file in the repo, so they can be read straight
// from disk. Not part of `vite build`; the deployed page falls back to
// localStorage only.
const REVIEW_FILE = path.resolve('scripts/plate-builder-art/review-comments.json')
const iconReviewSaver = {
  name: 'plate-icon-review-saver',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.split('?')[0].endsWith('/__plate-icon-review')) return next()
      if (req.method === 'GET') {
        res.setHeader('Content-Type', 'application/json')
        res.end(fs.existsSync(REVIEW_FILE) ? fs.readFileSync(REVIEW_FILE) : '{"comments":[]}')
        return
      }
      if (req.method === 'POST') {
        let body = ''
        req.on('data', (c) => { body += c })
        req.on('end', () => {
          try {
            const data = JSON.parse(body)
            // Claude writes replies (`reply`/`repliedAt`, also per icon under
            // `members[visual]`) and 'addressed' statuses into the file
            // directly, while an open page may hold an older copy. Merge field
            // pairs by timestamp so neither side's newer change is lost:
            // text by repliedAt, status by statusAt (Claude's 'addressed'
            // counts as of its repliedAt).
            const onDisk = fs.existsSync(REVIEW_FILE) ? JSON.parse(fs.readFileSync(REVIEW_FILE, 'utf8')).comments || [] : []
            const byId = Object.fromEntries(onDisk.map((c) => [c.id, c]))
            const stAt = (o) => (o?.statusAt && (!o.repliedAt || o.statusAt > o.repliedAt) ? o.statusAt : o?.repliedAt || o?.statusAt || '')
            const merge = (page = {}, disk = {}) => {
              const out = { ...page }
              if ((disk.repliedAt || '') > (page.repliedAt || '')) { out.reply = disk.reply; out.repliedAt = disk.repliedAt }
              if (stAt(disk) > stAt(page)) { out.status = disk.status; if (disk.statusAt) out.statusAt = disk.statusAt }
              return out
            }
            data.comments = (data.comments || []).map((c) => {
              const d = byId[c.id]
              if (!d) return c
              const out = merge(c, d)
              const keys = new Set([...Object.keys(c.members || {}), ...Object.keys(d.members || {})])
              if (keys.size) out.members = Object.fromEntries([...keys].map((k) => [k, merge(c.members?.[k], d.members?.[k])]))
              return out
            })
            fs.writeFileSync(REVIEW_FILE, JSON.stringify(data, null, 2) + '\n')
            res.end('{"ok":true}')
          } catch (e) {
            res.statusCode = 400
            res.end(JSON.stringify({ error: String(e) }))
          }
        })
        return
      }
      next()
    })
  },
}

// https://vite.dev/config/
export default defineConfig({
  // GitHub Pages serves a project site (not a user/org site) at
  // https://<user>.github.io/<repo>/ -- every asset URL Vite emits needs
  // this prefix or they'd all 404 one directory level too high once
  // deployed there. Applies to `npm run dev` too, not just `vite build`'s
  // output -- the dev server 302-redirects a bare "/" request to
  // "/spice-nest-curriculum/" to match, so local dev now runs at that path
  // rather than the server root (bookmark/type the full path, or just
  // follow the redirect).
  base: '/spice-nest-curriculum/',
  plugins: [react(), iconReviewSaver],
  // Plate Builder food drawings (hundreds: one per food per serving amount)
  // ship as files, loaded on demand, instead of being inlined into the JS.
  build: {
    assetsInlineLimit: (file) => (file.includes('/assets/plate-builder/foods/') ? false : undefined),
  },
})
