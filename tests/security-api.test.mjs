import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/analyze.js';
function response() { return { code: 0, status(n) { this.code=n; return this; }, json() {} }; }
test('rejects unauthorized calls, rejects invalid input, never calls provider', async () => {
  process.env.SUPABASE_URL='https://example.supabase.co'; process.env.SUPABASE_ANON_KEY='fixture'; process.env.GEMINI_API_KEY='fixture';
  const saved = globalThis.fetch;
  let calls=0;
  globalThis.fetch=async url=>{ calls++; assert.ok(url.endsWith('/auth/v1/user')); return {ok:true,json:async()=>({id:'fixture-user'})}; };
  try {
    let res=response(); await handler({method:'POST',headers:{},body:{}},res); assert.equal(res.code,401); assert.equal(calls,0);
    res=response(); await handler({method:'POST',headers:{authorization:'Bearer fixture'},body:{result:{testType:'invalid'}}},res); assert.equal(res.code,400); assert.equal(calls,1);
    for(let i=0;i<9;i++) await handler({method:'POST',headers:{authorization:'Bearer fixture'},body:{}},response());
    res=response(); await handler({method:'POST',headers:{authorization:'Bearer fixture'},body:{}},res); assert.equal(res.code,429);
  } finally { globalThis.fetch=saved; }
});
