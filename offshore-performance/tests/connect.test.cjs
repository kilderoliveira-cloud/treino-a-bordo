// Dados exclusivamente sintéticos; não representa conexão com Apple Saúde.
const assert = require('node:assert/strict');
require('../connect.js');
const {parse,same,suggest} = globalThis.OffshoreConnect;
const w=(id,end)=>({id,activity:'TESTE SINTÉTICO',start:new Date(Date.parse(end)-1800000).toISOString(),end,durationSec:1800});
const a=w('a','2020-01-01T12:00:00Z'),b=w('b','2020-01-01T14:00:00Z');
const x=parse(JSON.stringify({schema:'offshore-connect/v1',source:'healthkit',workouts:[a,b]})).workouts;
const h=[{id:'s1',date:'2020-01-01T12:05:00Z'},{id:'s2',date:'2020-01-01T14:10:00Z'}];
assert.equal(suggest(x,h).length,2);
assert.equal(suggest(x,[...h,{id:'s3',date:'2020-01-01T12:05:00Z'}]).length,1);
assert.equal(suggest([x[0],x[0]],h).length,0);
assert.equal(suggest([x[0]], [{...h[0],appleWorkout:x[0]}]).length,0);
assert.equal(suggest([x[0]], [{...h[0],date:'2020-01-01T12:16:00Z'}]).length,0);
assert.equal(suggest([x[0],w('c','2020-01-01T12:10:00Z')],[h[0]]).length,0);
assert(same(x[0],x[0]));
assert.equal(x[0].avgHeartRateBpm,null);
assert.throws(()=>parse(JSON.stringify({schema:'offshore-connect/v1',source:'healthkit',workouts:[{...a,durationSec:-1}]})));
console.log('OK: validação, ausência de métricas, duplicidade e sugestões inequívocas');
