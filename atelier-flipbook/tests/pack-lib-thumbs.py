import json,io,base64,sys,glob
from PIL import Image
d=sys.argv[1]; idx={}
for j in sorted(glob.glob(d+'/index-*.json')): idx.update(json.load(open(j)))
out={}
for k,f in idx.items():
    im=Image.open(d+'/'+f).convert('RGB'); w,h=im.size; s=min(w,h)
    im=im.crop(((w-s)//2,(h-s)//2,(w-s)//2+s,(h-s)//2+s)).resize((128,128),Image.LANCZOS)
    b=io.BytesIO(); im.save(b,'WEBP',quality=72); out[k]='data:image/webp;base64,'+base64.b64encode(b.getvalue()).decode()
js="/* VFX All-in-One · lib-thumbs.js: the Library's previews of every example, made when the version is built (tests/make-lib-thumbs.js, then tests/pack-lib-thumbs.py). */\n(window.AF = window.AF || {}).libThumbsBuiltin = "+json.dumps(out,separators=(',',':'))+";\n"
open(sys.argv[2],'w').write(js); print(len(out), len(js))
