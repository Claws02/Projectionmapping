import asyncio, sys, struct, os, json, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import um361x_bridge as b
n=0
def ok(c,m):
    global n; n+=1
    if not c: print("FAIL",m); sys.exit(1)
H=bytes.fromhex
# bytes printed in NEC's manuals
for got,want,m in [(b.POWER_ON,'020000000002','on'),(b.POWER_OFF,'020100000003','off'),(b.INPUT['hdmi1'],'0203000002011A22','hdmi1'),(b.INPUT['hdmi2'],'0203000002011B23','hdmi2'),
 (b.PICTURE_MUTE[True],'021000000012','pm'),(b.PICTURE_MUTE[False],'021100000013','pm0'),(b.SOUND_MUTE[True],'021200000014','sm'),(b.SOUND_MUTE[False],'021300000015','sm0'),
 (b.ECO_READ,'03B00000010 7BB'.replace(' ',''),'eco'),(b.LAMP_SECONDS,'0396000002 00019C'.replace(' ',''),'lamp'),(b.RUNNING,'00850000010187','run'),(b.INPUT_READ,'00850000010288','in'),(b.MUTE_READ,'00850000010389','mute'),(b.MODEL,'0085000001048A','model')]: ok(got==H(want),m)
async def scripted(reply):
    async def s(r,w):
        try:
            h=await r.readexactly(5); await r.readexactly(h[4]+1); w.write(reply); await w.drain(); await asyncio.sleep(.6)
        except Exception: pass
        w.close()
    srv=await asyncio.start_server(s,'127.0.0.1',0); return srv,b.Projector('127.0.0.1',srv.sockets[0].getsockname()[1],.4)
async def main():
    for reply,want in [(H('2200011000 33'.replace(' ','')),b''),]:
        s,p=await scripted(reply); ok((await p.send(b.POWER_ON))==[want],'plain ok')
    s,p=await scripted(b.frame(0xA2,0,1,0x10,2,2,0x0D)); r=(await p.send(b.POWER_ON))[0]; ok(isinstance(r,b.Refused) and 'off' in str(r),'error text')
    for bad in (H('220001100099'),b.frame(0x22,1,1,0x10,0),b'\x22\0'):
        s,p=await scripted(bad)
        try: await p.send(b.POWER_ON); ok(False,'bad answer accepted')
        except b.Offline: ok(True,'')
    try: await b.Projector('127.0.0.1',1,.4).send(b.POWER_ON); ok(False,'x')
    except b.Offline: ok(True,'')
    f=b.FakeProjector(.3); srv=await asyncio.start_server(f.serve,'127.0.0.1',0); c=b.Control(b.Projector('127.0.0.1',srv.sockets[0].getsockname()[1],.4))
    s=await c.read(); ok(s['power']=='standby' and s['model']=='UM361X' and s['lampHours']==1234 and s['lampLife']==69,s)
    try: await c.do({'cmd':'input','value':'hdmi2'}); ok(False,'x')
    except b.Refused as e: ok('off' in str(e),e)
    await c.do({'cmd':'power','on':True}); s=await c.read(); ok(s['power']=='busy',s)
    await asyncio.sleep(.35); s=await c.read(); ok(s['power']=='on' and s['input']=='hdmi1' and s['mute'] is False and s['eco']=='off',s)
    for m in ({'cmd':'input','value':'hdmi2'},{'cmd':'mute','on':True},{'cmd':'eco','value':'eco'}): await c.do(m)
    s=await c.read(); ok(s['input']=='hdmi2' and s['mute'] is True and s['eco']=='eco' and f.sound==1,s)
    for m in ({'cmd':'power','on':1},{'cmd':'raw','value':'00'},{'cmd':'input','value':['x']},{'cmd':'eco','value':None},{}):
        try: await c.do(m); ok(False,m)
        except b.Refused: ok(True,'')
    await c.do({'cmd':'power','on':False}); s=await c.read(); ok(s['power']=='busy' or s['power']=='cooling',s); await asyncio.sleep(.35); s=await c.read(); ok(s['power']=='standby',s)
    # who may connect
    br=b.Bridge(c,'12345678',8742)
    for h,w in [({'host':'127.0.0.1:8742','origin':'null'},1),({'host':'127.0.0.1:8742','origin':'file://'},1),({'host':'localhost:8742','origin':'http://localhost:8000'},1),({'host':'127.0.0.1:8742','origin':'https://evil.example'},0),({'host':'evil.example:8742','origin':'null'},0),({'host':'127.0.0.1:8742','origin':'http://localhost.evil.example'},0),({'host':'127.0.0.1:8742'},0),({'host':'127.0.0.1:8742','origin':'https://claws02.github.io'},1),({'host':'127.0.0.1:8742','origin':'http://claws02.github.io'},0),({'host':'127.0.0.1:8742','origin':'https://claws02.github.io.evil.example'},0),({'host':'127.0.0.1:8742','origin':'https://other.github.io'},0)]: ok(br.allowed(h)==bool(w),h)
    ok(br.check({'cmd':'hello','code':'12345678'}) is None,'code'); 
    for i in range(5): ok('not right' in br.check({'cmd':'hello','code':'0'}),'miss')
    ok('Wait' in br.check({'cmd':'hello','code':'12345678'}),'limit')
    print(n,'bridge checks passed')
asyncio.run(main())
