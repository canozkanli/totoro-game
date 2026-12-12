import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Script} from 'node:vm'
import {build} from '../standalone.mjs'

test('standalone version embeds all art and executable code in order without server credentials',()=>{
  const html=build()
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m=>m[1])
  assert.equal(scripts.length,8)
  for(const source of scripts) new Script(source)
  assert.ok(!/<script[^>]*src=|rel="stylesheet"/.test(html))
  assert.ok(!html.includes('OPENAI_API_KEY'))
  for (const img of ['lake','valley','river','nori','moss']) {
    const bytes=readFileSync(new URL('../public/art/'+img+'.webp',import.meta.url))
    assert.ok(scripts[0].includes(bytes.toString('base64')))
  }
  assert.ok(scripts.at(-1).includes('requestAnimationFrame(animate)'))
})

test('game and controls refer to unique, existing HTML elements',()=>{
  const markup=readFileSync(new URL('../public/index.html',import.meta.url),'utf8')
  const game=readFileSync(new URL('../public/game.js',import.meta.url),'utf8')
  const ids=[...markup.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  assert.equal(ids.length,new Set(ids).size)
  for(const [,name] of game.matchAll(/\$\('([^']+)'\)/g)) assert.ok(ids.includes(name),name)
  for(const [,name] of markup.matchAll(/<use href="#([^"]+)"/g)) assert.ok(ids.includes(name),name)
})
