import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import test from 'node:test'
const api=await readFile(new URL('../src/lib/api.ts',import.meta.url),'utf8')
const chat=await readFile(new URL('../src/components/ChatPanel.tsx',import.meta.url),'utf8')
test('the workspace and day planner share the authenticated streaming API',()=>{
  assert.match(api,/\$\{API_URL\}\/ai\/chat/)
  assert.match(chat,/streamAIChat\(/)
  assert.match(chat,/Составь план дня/)
  assert.doesNotMatch(chat,/\/chat\/history|\/chat\/stream|auto_execute_actions:\s*true/)
})
