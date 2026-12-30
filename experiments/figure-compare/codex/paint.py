"""Original colour atlas for #698. Run with Python 3 and Pillow."""
from PIL import Image, ImageDraw, ImageOps
from math import sin, cos, pi
from pathlib import Path
S = 3
atlas = Image.new('RGB', (1024, 1024))
ink, black, red, dark, gold, lit, bronze = '#3a2020','#1c1821','#ba3326','#701d1a','#e5a647','#ffe29a','#894420'
blue, jade, white, skin = '#133652','#15877a','#f6ecd4','#d78a5d'
def begin(top, bottom):
    global im, d
    im=Image.new('RGB',(256*S,256*S))
    d=ImageDraw.Draw(im)
    def rgb(s): return bytes.fromhex(s[1:])
    for i in range(im.height):
        v=i/(im.height-1)
        d.line((0,i,im.width,i),tuple(round(a*(1-v)+b*v) for a,b in zip(rgb(top),rgb(bottom))))
def put(index):
    tile=im.resize((248,248),Image.Resampling.LANCZOS)
    x=index%4*256; y=index//4*256
    atlas.paste(tile,(x+4,y+4))
    for i in [0,247]:
        atlas.paste(tile.crop((i,0,i+1,248)).resize((4,248)),(x+(252 if i else 0),y+4))
        atlas.paste(atlas.crop((x,y+4+i,x+256,y+5+i)).resize((256,4)),(x,y+(252 if i else 0)))
def pts(a): return [(round(x*S),round(y*S)) for x,y in a]
def poly(a,c): d.polygon(pts(a),c)
def line(a,c,w=2): d.line(pts(a),c,max(1,int(w*S)),joint='curve')
def dot(x,y,r,c,b=None):
    b=r if b is None else b
    d.ellipse(((x-r)*S,(y-b)*S,(x+r)*S,(y+b)*S),c)
def bar(y,h,c): d.rectangle((0,y*S,256*S,(y+h)*S),c)
def jewel(x,y,r,color=jade):
    for k,c in [(1,ink),(.94,gold),(.79,lit),(.72,bronze),(.64,black),(.55,color)]:
        dot(x,y,r*k,c)
    dot(x-.16*r,y-.22*r,.16*r,white,.10*r)
def border(y):
    bar(y,15,ink);bar(y+1,11,bronze);bar(y+2,7,gold);bar(y+3,2,lit)
    for i in range(8,256,16):
        dot(i,y+7,3,ink);dot(i,y+6,2.4,lit)
def half():
    im.paste(ImageOps.mirror(im.crop((0,0,128*S,256*S))),(128*S,0))
# 0. Facial planes, foreshortened along the cheeks. Painted in front projection.
begin('#ba623e','#e79c6d')
dot(128,122,107,'#e7a373',122);dot(128,110,83,'#efb27e',109)
poly([(0,0),(256,0),(256,105),(236,112),(220,77),(195,53),(148,44),(128,50),(83,41),(39,73),(21,121),(0,132)],black)
poly([(0,63),(34,68),(22,139),(18,175),(4,178),(0,166)],black)
line([(16,70),(10,120),(12,149)],'#58403b',3)
poly([(20,93),(63,80),(109,100),(111,121),(97,136),(47,132),(29,122)],'#c77850')
poly([(19,135),(39,129),(94,139),(80,153),(52,168),(37,169)],'#dd895d')
poly([(34,137),(71,134),(91,139),(52,146)],'#f3b982')
poly([(38,86),(57,74),(80,78),(115,99),(107,105),(79,96),(55,89)],'#ab5c40')
# raised upper lid, separate ink lash line, iris and catchlight
poly([(44,103),(62,102),(82,106),(100,115),(106,121),(92,127),(69,125),(55,117)],'#844333')
poly([(47,105),(66,104),(85,108),(101,119),(93,123),(75,123),(60,116)],'#ffedd0')
dot(80,113,10.8,ink);dot(80,113,8,black);dot(82,118,3,bronze,1.6);dot(76,110,2.6,'#fffadc')
line([(36,98),(51,103),(66,103),(82,106),(95,112),(105,121)],black,4.4)
line([(46,97),(65,96),(86,101),(101,111)],'#904435',1.8)
line([(52,119),(69,128),(87,130),(97,128)],'#aa563c',1.75)
poly([(23,85),(39,75),(55,69),(72,70),(103,86),(118,88),(110,99),(97,99),(69,85),(53,81),(38,83)],black)
line([(32,81),(57,73),(72,75),(103,91)],'#553127',2.1)
line([(106,78),(118,86),(120,93)],'#ac603d',1.8)
line([(110,116),(108,138),(99,150),(105,157),(122,160)],'#b96b46',2)
poly([(114,146),(120,115),(128,109),(128,152)],'#ffca92')
dot(113,154,7,'#713224',3);line([(94,153),(79,172),(74,189)],'#bf7050',2)
poly([(86,187),(110,179),(123,180),(128,182),(128,197),(108,196)],'#b24934')
line([(90,187),(110,186),(128,188)],'#67291d',2.6)
line([(111,192),(124,193),(128,193)],'#f49c70',2.3)
# short moustache curling up at the ends
poly([(127,166),(119,162),(106,164),(89,174),(74,176),(62,171),(58,165),(61,178),(73,184),(88,183),(116,174),(127,175)],'#392125')
line([(122,166),(109,168),(89,178),(76,179)],'#674036',1.7)
line([(56,175),(60,183),(77,188),(90,185)],'#462327',1.2)
poly([(95,223),(112,229),(128,227),(128,256),(68,256),(52,217),(77,230)],'#603128')
line([(107,203),(119,207),(128,207)],'#b86648',2.8)
half();put(0)
# 1. Circlet and three chased leaf plates
begin('#ce8630',bronze)
for k,c in [(1,ink),(.95,gold),(.90,lit),(.86,bronze),(.81,dark),(.73,red)]:
    poly([(128+(x-128)*k,142+(y-142)*k) for x,y in [(128,-12),(244,83),(200,225),(128,270),(56,225),(12,83)]],c)
for i in range(2):
    line([(128,230),(107,199),(65,181),(53,157),(67,133),(85,144),(76,155)],lit,6)
    line([(53,100),(77,76),(104,97),(86,116),(77,106)],gold,7)
    half()
for y,r in [(51,12),(190,15)]: jewel(128,y,r,blue)
jewel(128,128,48);border(231);put(1)
# 2. Lamellar gold with punched rivets and cords
begin(blue,ink)
for j in range(8,-1,-1):
    y=j*32
    for i in range(-1,9):
        x=i*32+16*(j%2)
        poly([(x-16,y-14),(x+16,y-14),(x+16,y+10),(x+9,y+21),(x,y+25),(x-13,y+17)],ink)
        poly([(x-14,y-14),(x+14,y-14),(x+14,y+10),(x+8,y+17),(x,y+21),(x-14,y+11)],bronze)
        poly([(x-12,y-10),(x+12,y-10),(x+11,y+9),(x,y+16),(x-12,y+9)],gold)
        line([(x-13,y+9),(x,y+18),(x+12,y+10)],lit,2)
        line([(x-8,y-2),(x-8,y+7)],'#ffcb70',4)
        dot(x+3,y+4,3,dark);dot(x+2,y+3,1.8,lit)
border(0);border(241);put(2)
# 3. Gilt bronze. UV subregions double as flat swatches.
begin(lit,bronze)
for x in range(256):
    v=(.5+.5*cos(x*pi/64-1.2))**2
    line([(x,0),(x,256)],(int(187+66*v),int(102+105*v),int(34+85*v)),1.1)
border(0);border(241);put(3)
# 4. Eagle mask, curved beak and cheek feathers
begin(blue,'#26656b')
for i in range(5):
    x=8+i*18
    poly([(x,106),(x+24,117),(x+70,182),(x+65,237-i*4),(x+3,150)],bronze)
    line([(x,116),(x+14,154),(x+65,208)],lit,5)
dot(62,108,57,ink);dot(62,108,51,gold);dot(62,108,46,red)
dot(72,104,34,white);dot(78,103,29,ink);dot(82,105,12,jade);dot(72,96,7,white)
poly([(0,12),(28,29),(71,34),(109,55),(128,88),(128,128),(85,88),(44,75),(11,51)],bronze)
line([(5,29),(30,43),(71,49),(104,69),(126,102)],lit,11)
poly([(94,143),(110,117),(128,110),(128,244),(110,209)],gold)
line([(108,138),(113,191),(128,233)],lit,6)
half();jewel(128,43,30,red);put(4)
# 5. Mirror medallions
begin(ink,black)
for r,c in [(127,bronze),(119,lit),(114,gold),(106,bronze),(101,blue),(82,black),(78,red),(73,dark)]:dot(128,128,r,c)
for k in range(24):
    a=k*pi/12
    def at(r,t=0):return 128+r*cos(a+t),128+r*sin(a+t)
    dot(*at(93),5,lit)
    if k%2: continue
    poly([at(24,-.22),at(57,-.18),at(72),at(57,.18),at(24,.22)],gold)
    line([at(39),at(66)],lit,4)
jewel(128,128,39,jade);put(5)
# 6. Chest lacing. Back and front share a textile
begin(dark,'#8e2720')
for x in range(0,257,32):
    for y in range(0,257,32):
        poly([(x-11,y),(x,y-10),(x+11,y),(x,y+10)],'#bc472b');dot(x,y,3,gold)
for x in [48,208]:
    line([(x,0),(128,256)],ink,28);line([(x,0),(128,256)],gold,21);line([(x,0),(128,256)],blue,13)
for y in (32,90,148,206):jewel(128,y,16)
border(0);border(241);put(6)
# 7. Pleated trousers
begin('#c7a583',white)
for x in range(16,256,32):
    poly([(x,0),(x+6,32),(x-4,112),(x+4,219),(x+14,256),(x-4,256),(x-12,126)],'#b0997e')
    line([(x+6,5),(x+2,128),(x+13,227)],white,5)
border(240);put(7)
# 8,9. Silk ribbons
for ix,colors in [(8,[blue,'#186e60','#37a27e','#97cf86']),(9,['#956138','#e0b878','#f9e9bd','#fff8dd'])]:
    begin(colors[1],colors[0])
    for x in range(128):
        v=sin(x*.059)**2
        a,b=[bytes.fromhex(s[1:]) for s in colors[1:3]]
        line([(x,0),(x,256)],tuple(int(i+(j-i)*v) for i,j in zip(a,b)),1.2)
    for x,c,w in [(3,ink,6),(12,gold,12),(13,lit,4),(26,colors[0],6),(38,colors[3],4),(61,colors[2],10)]:line([(x,0),(x,256)],c,w)
    half();put(ix)
# 10. Fitted vambraces and greaves
begin(blue,'#125365')
for x in range(0,257,32):
    line([(x,0),(x,256)],black,9);line([(x,0),(x,256)],gold,5)
    for y in range(22,244,35):dot(x+16,y,5,gold);dot(x+15,y-1,3,lit)
for y in (0,45,198,241):border(y)
jewel(128,128,48,red);put(10)
# 11. Skin and the shadows between fingers
begin('#f4b67c','#b36040')
# Top half stays plain for ears, neck and palms. Lower half wraps the closed fist.
for i in range(4):
    y=128+i*32
    line([(0,y+2),(42,y),(136,y+2),(188,y+6),(232,y+3),(255,y+1)],'#88462e',3)
    line([(16,y+9),(71,y+7),(150,y+8),(203,y+12)],'#efac77',5)
    dot(74,y+17,19,'#da8d64',8)
    dot(72,y+15,16,'#f3b684',7)
    line([(126,y+13),(131,y+22)],'#a55938',2)
    line([(136,y+12),(141,y+19)],'#ad613e',1.5)
put(11)
# 12. Black hair and 13. red-and-gold flanking panels
begin(black,'#402525')
for i in range(18):line([(i*16,0),(i*16-16,91),(i*16,170),(i*16+12,256)],'#52312a',3)
put(12)
begin(red,dark)
for x in (14,242):line([(x,0),(x,256)],gold,23);line([(x,0),(x,256)],lit,6)
for i in range(4):
    y=i*64+32
    for x in (62,194):
        line([(x,y-21),(x+21,y),(x,y+21),(x-21,y),(x,y-21)],gold,4)
    jewel(128,y,27,blue if i%2 else jade)
border(0);border(241);put(13)
# 14. Tower
begin(dark,red)
for x in (32,96,160,224):
    d.rectangle(((x-19)*S,72*S,(x+19)*S,212*S),gold)
    dot(x,74,19,gold)
    d.rectangle(((x-13)*S,77*S,(x+13)*S,207*S),blue);dot(x,77,13,blue)
    dot(x,115,10,lit);dot(x,160,11,gold,28)
for y in (0,18,215,241):border(y)
put(14)
# 15. Deep blue and scarlet bands for the skirt
begin(blue,black)
for y in (0,121,241):border(y)
for y in (47,88,164,205):
    for x in range(8,256,32):
        poly([(x-16,y),(x,y-19),(x+16,y),(x,y+19)],bronze)
        jewel(x,y,12,red)
put(15)
atlas.save(Path(__file__).with_name('atlas.jpg'),quality=92,subsampling=0,optimize=True)
