import {build}from'vite';import path from'node:path';
await build({configFile:false,root:process.cwd(),logLevel:'warn',build:{outDir:path.resolve(process.argv[2],'nano-site'),emptyOutDir:false,rolldownOptions:{input:path.resolve('diagnostics/nano.html')}}});
