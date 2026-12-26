import test from 'node:test'
import assert from 'node:assert/strict'
import {check,findings} from './policy.mjs'
const a={key:'a',fixed:true},b={key:'b',fixed:false}
test('incomplete scans fail closed',()=>assert.throws(()=>findings({})))
test('no change without an available fix; refuse any new or fixable high findings',()=>{
 assert.equal(check([b],[b],false),0)
 assert.throws(()=>check([a,b],[b,{key:'new',fixed:false}],true))
 assert.throws(()=>check([{...a,level:'HIGH'}],[{...a,level:'HIGH'}],false))
})
test('only actual improvements pass maintenance',()=>{
 assert.equal(check([a,b],[b],true),1)
 assert.throws(()=>check([a],[a],true))
 assert.throws(()=>check([a],[b],true))
 assert.throws(()=>check([b],[],true))
 assert.throws(()=>check([], [{...a,level:'HIGH'}],false))
})
