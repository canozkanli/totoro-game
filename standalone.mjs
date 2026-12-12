// Export the static game as one offline HTML file. Only read the public directory.
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

const read=(path,enc='utf8') => readFileSync(new URL('public/'+path,import.meta.url),enc)
export function build() {
  const data={}
  for (const name of ['moss','nori','river','valley','lake']) {
    data[name]='data:image/webp;base64,'+read('art/'+name+'.webp','base64')
  }
  const scripts=[]
  const style=read('style.css').replaceAll(/url\(art\/(\w+)\.webp\)/g,(_,name)=>'var(--'+name+')')
  const html=read('index.html')
    .replace('art/leaf.svg','data:image/svg+xml;base64,'+read('art/leaf.svg','base64'))
    .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+style+'</style>')
    .replace(/<script defer src="([a-z0-9./-]+)"><\/script>/g,(_,src)=>{
      scripts.push('<script>\n'+read(src).replaceAll(/<\/script/gi,'<\\/script')+'\n</script>')
      return ''
    })
  const notice=['LICENSE','web3.min.js.LICENSE.txt','COPYING','COPYING.LESSER']
    .map(name=>read('vendor/'+name)).join('\n')
  const credit='Web3.js 1.10.4 source: https://github.com/web3/web3.js/tree/3ebb811b42473efe37c1a9c5f924d3258deefc13'
  const art='<script>window.WalkArt='+JSON.stringify(data)+
    '; for (const [key,uri] of Object.entries(window.WalkArt)) document.documentElement.style.setProperty("--"+key,"url("+uri+")")</script>'
  return html.replace('</body>',()=>[art,...scripts,
    '<script type="text/plain" id="licenses">',credit,notice,'</script>','</body>'].join('\n'))
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const target=resolve(process.argv[2] || 'The-Little-Prince.html')
  writeFileSync(target,build())
  console.log('Wrote '+target)
}
