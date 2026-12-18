const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const html = fs.readFileSync('dist/index.html','utf8');
const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('const sharedGame'))[1];
function launch(search, state = null) {
  const calls = [];
  const history = {state, replaceState(s, _, url){this.state=s; calls.push(url)}};
  vm.runInNewContext(script, {
    history, location:{pathname:'/arcade/',search},
    openWorld(key,action,reload=false){calls.push([key,action,reload]); history.state={arcadeRoom:key,action}}
  });
  return calls;
}
for(const name of ['subway','rift','dirt','sprint','horse','jetski']){
  const key = name === 'dirt' ? 'sprint' : name;
  for(const action of ['play','demo']){
    const qs='?'+action+'='+name;
    assert.deepEqual(launch(qs), ['/arcade/',[key,action,false],'/arcade/'+qs]);
    assert.deepEqual(launch(qs,{arcadeRoom:key,action}), [[key,action,true]]);
  }
}
for(const qs of ['', '?play=unknown', '?demo=subway&play=rift', '?video=subway']) assert.deepEqual(launch(qs),[]);
console.log('PASS shared play, demo, refresh and hub links');
