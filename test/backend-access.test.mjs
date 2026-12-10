import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccessGuard} from '../lib/backend-access.mjs';
const response=()=>({headers:{},setHeader(k,v){this.headers[k]=v;},writeHead(status,headers){this.status=status;Object.assign(this.headers,headers);},end(body){this.body=body;}});
const request=(headers={},method='POST')=>({headers,socket:{remoteAddress:'test'},method});
test('public backend requires an expiring session, rejects invalid codes and blocks unapproved origins',()=>{
  let time=1;const guard=createAccessGuard({env:{PUBLIC_BACKEND:'true',APP_ACCESS_CODE:'private-test-code-12345'},now:()=>time});
  const blocked=response();assert.equal(guard.check(request(),blocked,'/api/task/tts'),false);assert.equal(blocked.status,401);
  assert.throws(()=>guard.signIn(request(),{code:'wrong'}),/incorrect/);
  const {token}=guard.signIn(request(),{code:'private-test-code-12345'});
  assert(guard.check(request({authorization:`Bearer ${token}`,origin:'https://localhost'}),response(),'/api/task/tts'));
  const denied=response();assert.equal(guard.check(request({authorization:`Bearer ${token}`,origin:'https://evil.example'}),denied,'/api/task/tts'),false);assert.equal(denied.status,403);
  time+=7200001;assert.equal(guard.check(request({authorization:`Bearer ${token}`}),response(),'/api/task/tts'),false);
});
test('allowed preflight makes no provider request and missing public protection fails closed',()=>{
  const guard=createAccessGuard({env:{PUBLIC_BACKEND:'true'}});const res=response();
  assert.equal(guard.check(request({origin:'https://localhost'},'OPTIONS'),res,'/api/status'),false);assert.equal(res.status,204);
  const fail=response();assert.equal(guard.check(request(),fail,'/api/status'),false);assert.equal(fail.status,503);
});
