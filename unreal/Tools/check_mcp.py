"""Verify the target editor before any MCP tool call. Uses Python stdlib."""
import json, urllib.request

url='http://127.0.0.1:8001/mcp'
headers={'Accept':'application/json, text/event-stream','Content-Type':'application/json'}
def rpc(method, params, ident=None):
    payload=dict(jsonrpc='2.0',method=method,params=params)
    if ident is not None: payload['id']=ident
    req=urllib.request.Request(url,json.dumps(payload).encode(),headers)
    with urllib.request.urlopen(req,timeout=12) as r:
        if r.headers.get('Mcp-Session-Id'): headers['Mcp-Session-Id']=r.headers['Mcp-Session-Id']
        if ident is not None:
            data=json.load(r)
            if 'error' in data: raise RuntimeError(data['error'])
            return data['result']
info=rpc('initialize',{'protocolVersion':'2025-06-18','capabilities':{},'clientInfo':{'name':'HimmelCheck','version':'1'}},1)
target=info['_meta']['com.epicgames.unrealengine/instance']
print(info['serverInfo'],target)
if target.get('projectName')!='Himmel': raise RuntimeError('Wrong project on 8001')
rpc('notifications/initialized',{})
print([t['name'] for t in rpc('tools/list',{},2)['tools']])
