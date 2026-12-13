@echo off
setlocal
node -e "const base='http://127.0.0.1:'+Number(process.env.FLOWQA_PORT||4271); (async()=>{const h=await fetch(base+'/health').then(r=>r.json());if(h.app!=='FlowQA')throw Error('Wrong port');const s=await fetch(base+'/api/shutdown',{method:'POST',headers:{'X-FlowQA':'1'}}).then(r=>r.json());if(!s.ok)throw Error(s.error);console.log('FlowQA stopped.')})().catch(e=>{console.error(e.message);process.exitCode=1})"
if errorlevel 1 pause
