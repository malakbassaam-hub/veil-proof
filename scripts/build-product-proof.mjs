import fs from 'node:fs/promises'
import path from 'node:path'
import {build} from 'vite'
const root=path.resolve('..'),html=await fs.readFile('index.html','utf8')
await fs.writeFile('diagnostics/product-proof.html',html.replace('</body>','<script type="module" src="./product-proof.js"></script></body>'))
await build({build:{outDir:path.join(root,'proof-site'),emptyOutDir:false,rollupOptions:{input:{app:path.resolve('index.html'),proof:path.resolve('diagnostics/product-proof.html')}}}})
await fs.copyFile('diagnostics/storage-audit.js',path.join(root,'proof-site/diagnostics/storage-audit.js'))
await fs.writeFile(path.join(root,'proof-site/diagnostics/storage-audit.html'),'<title>VEIL PROOF P0 - STORAGE AUDIT</title><body><script type="module" src="./storage-audit.js"></script></body>')
console.log('Built actual application plus pass-through runtime observer; no model call made.')
