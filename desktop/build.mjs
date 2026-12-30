import {build} from 'esbuild'
await build({entryPoints:['src/main.js'],bundle:true,target:['safari17','chrome120'],outfile:'dist/game.js',minify:true,legalComments:'eof',charset:'utf8'})
