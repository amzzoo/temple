"""Second Blender scene. Uses the mesh tools in temple.py via build-land.mjs.
Object instances are shared between tableaux in both Blender and the web viewer.
"""
bpy.ops.wm.read_factory_settings(use_empty=True)
# Functions passed in by runpy keep the first script's globals.
env = region.__globals__
scene = env['scene'] = bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
mats.clear()
sections.clear()
body.clear()
region('00  共用造像与构件')
kit = env['col']
kit.hide_render = kit.hide_viewport = True
blue, azure, ivory, rose, lilac, pearl = 0x163464,0x38b5b8,0xfff1ca,0xea6876,0x9174ce,0xbdeaff

def crown():
    pole(0,1.86,0,.21,.09,gold)
    for i in range(8):
        with at(angle=i*pi/4):
            pole(0,1.91,.165,.079,.17+.09*(i%2),gold,6,.012)
            ball(0,1.96,.22,.032,.051,.033,azure,6)

def deva(c,armor=False,naga=False,monk=False,far=False,skin=skin,flowers=False):
    for s in (-1,1):
        ball(.132*s,.1,.059,.102,.1,.19,brass)
    lathe(0,0,0,[(.13,.36),(.22,.34),(.73,.29),(.94,.212),(1.17,.18),(1.41,.297),(1.48,.225),(1.53,.121)],c,16,.73)
    for y,r in [(.18,.36),(.24,.35),(.92,.237),(.98,.234),(1.42,.31)]:
        lathe(0,y,0,[(0,r),(.029,r-.01)],gold,16,.74)
    pole(0,1.45,0,.098,.21,skin)
    portrait(1.748,.171,.218,.17,skin,'guard' if armor else 'deva',far)
    if not monk:
        ball(0,1.87,-.057,.192,.157,.189,black,16)
        if flowers:
            for j in range(9):
                with at(0,1.865,0,1,tau*j/9):
                    with at(0,0,.196,.134):blossom(rose if j%3 else ivory)
        else: crown()
    if not monk:
        for j in range(21):
            a=j*pi/20
            ball(.178*cos(a),1.488-.165*sin(a),.148+.083*sin(a),.019,.023,.021,pearl if j%3 else gold,6)
        ball(0,1.288,.219,.045,.07,.03,azure,8)
    for j in range(11):
        a=(j-5)*.266
        rod((.216*sin(a),.925,.159*cos(a)),(.345*sin(a),.235,.253*cos(a)),.013,tint(c,1.25),.022)
    for s in (-1,1):
        if not monk:
            ball(.178*s,1.658,.013,.023,.033,.019,gold,9)
            ball(.178*s,1.596,.013,.014,.046,.014,azure,9)
        shoulder=(.249*s,1.39,0)
        elbow=(.365*s,1.076,.093)
        hand=(.053*s,1.209,.317) if not armor else (.4*s,1.225,.29)
        rod(shoulder,elbow,.121,c,.094,12)
        rod(elbow,hand,.097,c,.061,10)
        ball(*hand,.071,.092,.065,skin)
        for j in range(4):
            rod((.1*s,1.5,.091),(.14*s,.19,.26-j*.043),.023,gold if j==0 else brass,.012)
        if armor:
            ball(*shoulder,.181,.134,.177,brass)
            ball(.146*s,1.31,.166,.108,.122,.069,gold)
            # Hands close around the attributes, with a visible thumb.
            for f in range(4):
                ball(.4*s,1.18+.032*f,.331,.062,.022,.039,skin,8)
            ball(.355*s,1.25,.341,.032,.054,.03,skin,9)
            for j in range(4):
                for k in range(3):
                    ball(s*(.048+k*.068),1.208-j*.056,.16-k*.017,.038,.049,.029,gold if j%2 else brass,6)
        elif not monk:
            for i in range(14):
                def silk(t): return (s*(.28+.47*sin(pi*t)),1.4-1.22*t,-.14-.28*sin(2*pi*t))
                rod(silk(i/14),silk((i+1)/14),.037,ivory,n=4)
    if naga:
        for i in range(-2,3):
            a=i*.44
            x,y=.64*sin(a),1.86+.57*cos(a)
            rod((0,1.42,-.25),(x,y,-.18),.048,azure,.121)
            ball(x,y,-.18,.142,.197,.097,azure)
            ball(x,y+.08,-.064,.102,.083,.13,gold)
            for s in (-1,1): ball(x+.052*s,y+.106,.047,.013,.019,.014,black,6)

def blossom(c):
    pole(0,.04,0,.235,.093,gold)
    for j in range(2):
        for i in range(12):
            with at(angle=(i+.5*j)*pi/6):
                inner=.12+.06*j
                tip=.67-.18*j
                for s in (-1,1):
                    sheet([(0,.06,inner),(s*.168,.164,.38),(0,.305+.118*j,tip),(0,.25,.376)],c)
                    sheet([(0,.06,inner),(s*.168,.164,.38),(0,.305+.118*j,tip),(0,.075,.39)],tint(c,.74))

for key,c in [('lotus',rose),('lily',ivory),('sunlotus',gold),('aqua',azure)]:
    with part(key): blossom(c)
for name,c in [('attendant',azure),('celestial',lilac),('indra',red),('naga',blue),('king',jade),('brahma',ivory)]:
    if name!='king':
        with part(name,unit=.00015): deva(c,False,name=='naga')
        with part(name+'Far'): deva(c,False,name=='naga',far=True)
# The attributes are a later Chinese iconographic convention, see the guide.
for j,(title,robe,tone) in enumerate([('king',0x244b84,0x7bacc5),('kingEast',jade,0xebbd91),('kingNorth',0x592b62,0xbe9065),('kingWest',0x774635,0xc8624b)]):
    with part(title,unit=.00015):
        deva(robe,armor=True,skin=tone)
        if j==0: # sword
            rod((.4,.94,.29),(.4,1.49,.29),.034,wood)
            ball(.4,.921,.29,.055,.083,.055,gold)
            box(.4,1.369,.29,.371,.073,.091,gold)
            for sign in [-1,1]:
                sheet([(.4,1.392,.33),(.4+.074*sign,1.397,.29),(.4+.061*sign,2.339,.29),(.4,2.535,.297)],ivory if sign==1 else pearl)
        if j==1: # pear-shaped lute
            with at(-.365,.978,.374,.821,-.17):
                ball(0,0,0,.309,.374,.122,brass,20)
                ball(0,.028,.043,.276,.336,.101,0xe7ad57,20)
                box(.197,.562,.03,.116,.847,.098,oak)
                for n in range(10):box(.197,.328+.058*n,.091,.145,.018,.026,gold)
                for n in range(4):
                    x=(n-1.5)*.024
                    rod((x,-.131,.151),(.197+x,.97,.118),.004,ivory,n=5)
                    ball(.197+.089*(-1)**n,.928+n*.033,.034,.046,.026,.03,gold,7)
                box(0,-.129,.147,.19,.058,.031,wood)
        if j==2: # parasol
            pole(.405,.17,.29,.026,2.17,brass)
            lathe(.405,2.327,.29,[(0,.724),(.055,.725),(.156,.51),(.298,.103)],jade,20)
            for m in range(16):
                with at(.405,2.327,.29,1,tau*m/16):
                    rod((0,.294,.082),(0,0,.718),.011,gold)
                    rod((0,0,.717),(0,-.142,.717),.008,gold)
                    ball(0,-.156,.717,.028,.044,.028,ivory,7)
            pole(.405,2.59,.29,.083,.21,gold,9,.009)
        if j==3:
            def snake(t):return (.397+.133*sin(2.8*t),.46+.246*t,.298+.092*cos(2.8*t))
            for n in range(50):rod(snake(n*.126),snake((n+1)*.126),.026+.004*n/5,jade if n%8 else gold,n=9)
            x,y,z=snake(6.3)
            ball(x,y,z,.098,.129,.096,jade,14)
            ball(x,y-.028,z+.087,.073,.037,.068,0x8ac493,12)
            for u in (-1,1):ball(x+.054*u,y+.036,z+.078,.017,.018,.012,gold,8)

def tathagata():
    buddha()
    for i in range(4):
        pts=[(.437,1.413-.047*i,.238),(.28,1.299-.047*i,.341),(.12,1.223-.053*i,.37),(-.093,1.09-.057*i,.344),(-.294,.984-.034*i,.26)]
        for a,b in zip(pts,pts[1:]): rod(a,b,.016,brass,.013)
    for j in range(3):
        for n in range(16):
            a=pi*(n+.5*(j%2))/8
            r=.344-.032*j
            ball(r*sin(a),2.124+.086*j,-.05+r*cos(a)*.97,.048,.062,.054,0x25354e,6)

with part('seated',unit=.00012):
    tathagata()
with part('maitreya',unit=.00012):
    tathagata()
    with at(0,-.54,0,1.44): crown()
with part('disc'):
    for i in range(56):
        def xy(j,r): return (r*cos(j*pi/28),r*sin(j*pi/28),0)
        for r in (1,1.1): rod(xy(i,r),xy(i+1,r),.018,gold,n=4)
        rod(xy(i,1.11),xy(i,1.32 if i%2 else 1.23),.021,ivory,.004,4)
with part('terrace'):
    box(0,-.69,0,21,1.22,21,blue,.97)
    box(0,-.146,0,21.36,.22,21.36,gold)
    box(0,-.079,0,21.07,.11,21.07,azure)
with part('islet'):
    lathe(0,0,0,[(-2.1,1.43),(-.79,4.79),(-.21,5.33),(-.03,5.47)],jade,20,.79)
    pole(0,-.09,0,5.38,.074,gold,20)
with part('canopy'):
    pole(0,0,0,.044,3.87,brass)
    lathe(0,3.8,0,[(0,.96),(.096,.98),(.28,.67),(.43,.1)],gold,16)
    for j in range(12):
        with at(angle=j*pi/6):
            rod((0,3.81,.92),(0,3.48,.92),.018,ivory)
            ball(0,3.46,.92,.063,.084,.063,rose,6)
    finial(0,4.12,0)
with part('base'):
    lathe(0,0,0,[(-1.72,4),(-.77,10),(-.26,11),(-.05,11.16),(0,11.16)],blue,48)
    for r in [7.8,8,10.77,11.15]: pole(0,-.04,0,r,.05 if r>11 else .065+(11-r)*.004,gold,48)
    pole(0,.018,0,10.67,.019,0x558694,48)
    pole(0,.04,0,7.88,.009,0x41607b,48)
with part('seat'):
    for i,c in enumerate([gold,blue,brass,azure,gold]):
        pole(0,i*.134,0,1.94-i*.12,.145,c,24)
with part('rail'):
    for j in range(8):
        x=j-3.5
        pole(x,0,0,.061,1.15,ivory,8)
        ball(x,1.17,0,.098,.134,.098,gold,8)
    for h in (.19,.38,.91): box(0,h,0,7,.091,.1,gold)
    for i in range(14): box(-3.25+i*.5,.63,0,.064,.5,.06,azure)
with part('pavilion'):
    for s in (-1,1):
        for z in (-2,2):
            x=s*3.81
            lathe(x,0,z,[(0,.52),(.29,.52),(.51,.28),(.82,.29),(4.67,.206),(4.95,.4),(5.2,.4)],azure)
            for h in (.29,.66,4.65,4.85): pole(x,h,z,.345,.091,gold)
            for i in range(9):
                ball(x+s*.47,4.73-.136*i,z,.056,.083,.056,pearl,6)
            box(x-s*.42,3.76,z,.49,2.66,.09,0xaf3149)
            box(x-s*.42,2.6,z,.52,.113,.11,gold)
        for i in range(17):
            x=-3.7+.46*i
            y=4.94-.56*abs(sin(pi*i/8))
            ball(x,y,2.06*s,.09,.118,.09,ivory,6)
    box(0,5.21,0,9,.39,5.16,blue)
    box(0,5.41,0,9.16,.1,5.32,gold)
    roof(10.7,7,5.51,1.86,gold,brass)
    roof(7.6,4,7.03,1.47,azure,gold)
    finial(0,8.48,0)
with part('stair'):
    for i in range(13):
        for j,c in enumerate([gold,pearl,azure]):
            box((j-1)*2.46,-.084+i*.09,6-i*.48,2.43,.247+i*.18,.483,c)
            box((j-1)*2.46,.025+i*.18,6-i*.48+.21,2.42,.044,.05,brass)
with part('wall'):
    box(0,.79,0,7,1.58,.6,gold)
    for i in range(-3,4): box(i,1.81,0,.53,.45,.65,brass)
with part('hill'):
    lathe(0,0,0,[(-9,3),(-5,5),(-.41,4),(0,4.46)],0x77628d,12)
    pole(0,0,0,4.46,.21,gold,12)
with part('summitRails'):
    # The seven different balustrades on the peak rising from the pool, T721, fascicle 40.
    for j,c in enumerate([gold,pearl,azure,0x315aad,ivory,rose,0xbefaff]):
        r=1.612-j*.064
        for h in (.057,.137):
            for q in range(24):
                a,b=q*pi/12,(q+1)*pi/12
                rod((r*sin(a),j*.155+h,r*cos(a)),(r*sin(b),j*.155+h,r*cos(b)),.027,c,n=5)
    for j in range(24):
        with at(angle=j*pi/12):
            rod((0,0,1.579),(0,1.149,1.134),.028,brass)
            ball(0,1.167,1.13,.046,.055,.046,pearl,6)
with part('divineTree'):
    tree(7,'gold')
with part('pool'):
    box(0,-.21,0,9,.31,7,gold)
    box(0,-.045,0,8.79,.081,6.79,0x41babe)
    for i in range(4):
        with at(angle=i*pi/2):
            for j,c in enumerate([gold,pearl,azure,ivory]):
                box(0,.077*j,(3.52+i%2)+.24*j,3.67,.092,.248,c)
with part('jewel'):
    lathe(0,0,0,[(-.7,.02),(-.21,.52),(.16,.51),(.74,.025)],azure,7)
    pole(0,-.024,0,.535,.063,gold,7)
with part('meru'):
    for i in range(4):
        pole(0,-18+i*4.5,0,11-i*1.2,4.59,[0x436985,0x927454,0x527979,0xb48247][i],12,8-i*1.2)
        pole(0,-13.59+i*4.5,0,9.7-i*1.2,.16,gold,12)
    pole(0,0,0,8,.2,gold,16)

# Smaller figures at the assemblies are seated on their own thrones.
def listener(c,regal=True,knots=False):
    for s in (-1,1):
        ball(s*.16,.167,.071,.21,.123,.201,c,10)
        rod((s*.308,.16,.162),(-s*.107,.193,.247),.087,tint(c,1.2),.062)
    lathe(0,0,0,[(.15,.201),(.32,.157),(.55,.225),(.597,.179),(.645,.087)],c,12,.8)
    for i in range(3):
        rod((.155,.583-.039*i,.117),(-.146,.365-.034*i,.094),.016,gold if regal else brass)
    pole(0,.597,0,.069,.147,skin)
    portrait(.786,.128,.154,.128,skin)
    for s in (-1,1):
        rod((s*.181,.528,0),(s*.25,.293,.059),.092,c,.073)
        rod((s*.25,.293,.059),(s*.055,.345,.225),.071,c,.048)
        ball(s*.041,.347,.228,.058,.036,.041,skin)
    if regal:
        ball(0,.893,-.046,.144,.104,.126,black)
        if knots:
            for n in range(5):
                a=n*tau/5
                ball(.084*sin(a),.972,.084*cos(a)-.029,.041,.054,.041,black,9)
        else:
            with at(0,-.47,0,.74): crown()

for key,c in [('prince',jade),('lord',0x8c2342),('celestialSeat',0x5762a2),('hearer',0xac5425)]:
    with part(key,unit=.0001): listener(c,key!='hearer')
with part('guardianSeat'):
    listener(0x843234)
    for side in (-1,1):
        ball(side*.213,.559,0,.11,.074,.101,brass)
        ball(side*.114,.491,.135,.059,.074,.036,gold)
with part('brahmaYouth'):
    listener(0x8e5c85,knots=True)
with part('disciple'): deva(0xa54624,monk=True)
with part('teacher'):
    deva(0xbc5f20,monk=True)
    ball(0,1.873,-.033,.197,.166,.202,0x25354e,16)
    ball(0,2.011,-.034,.092,.099,.095,0x25354e)
    ball(0,1.78,.167,.012,.015,.011,ivory,6)
    for i in range(36):
        def halo(j): return (.457*cos(j*pi/18),1.737+.457*sin(j*pi/18),-.26)
        rod(halo(i),halo(i+1),.023,gold)
with part('whiskBearer'):
    deva(rose)
    rod((0,1.02,.318),(.37,1.674,.41),.022,brass)
    rod((.046,1.192,.317),(.16,1.26,.356),.051,skin,.039)
    for i in range(9):
        a=tau*i/9
        rod((.37,1.68,.41),(.462+.073*cos(a),1.78,.522+.064*sin(a)),.026,ivory)
        rod((.462+.073*cos(a),1.78,.522+.064*sin(a)),(.565+.147*cos(a),1.264,.74+.08*sin(a)),.033,ivory,.008)
with part('server'):
    deva(blue,naga=True)
    lathe(0,1.157,.399,[(0,.077),(.127,.137),(.21,.124),(.259,.053),(.31,.049),(.36,.073)],gold)
    rod((0,1.36,.481),(0,1.501,.641),.04,brass,.024)
with part('meal'):
    box(0,.17,0,.76,.068,.367,brass)
    for s in (-1,1): box(.283*s,.083,0,.058,.166,.292,wood)
    for i in range(3):
        lathe((i-1)*.244,.204,0,[(0,.046),(.031,.062),(.09,.11),(.1,.11)],0x334561 if i==1 else gold,10)
        ball((i-1)*.244,.301,0,.095,.034,.095,[rose,pearl,0x88c13b][i],8)
with part('cushion'):
    for j,c in enumerate([brass,blue,gold,rose]):
        box(0,.04+j*.078,0,.94-.026*j,.08,.94-.026*j,c)
    for s in (-1,1): ball(.326*s,.18,.451,.051,.07,.03,azure,6)
with part('throneCorners'):
    box(0,.178,0,3.16,.344,3.16,blue)
    box(0,.331,0,3.21,.083,3.21,gold)
    for s in (-1,1):
        for t in (-1,1):
            lathe(s*1.42,.342,t*1.52,[(0,.325),(.114,.284),(.277,.34)],gold)
with part('gemPillar'):
    lathe(0,0,0,[(0,.78),(.22,.78),(.34,.59),(.71,.49),(1,.38),(7,.34),(7.2,.57),(7.58,.61),(7.86,.32),(8.46,.06)],blue,12)
    for h,r in [(.23,.77),(.71,.54),(.95,.44),(1.14,.445),(6.84,.419),(7.32,.62),(7.58,.62)]:
        pole(0,h,0,r,.107,gold)
    for i in range(12):
        with at(angle=tau*i/12):
            rod((0,1,.386),(0,6.95,.347),.028,brass)
            for j in range(5):
                y=1.29+1.09*j
                sheet([(0,y,.399),(.092,y+.44,.388),(0,y+.87,.379),(-.092,y+.44,.388)],azure if (i+j)%2 else pearl)
    ball(0,8.29,0,.346,.473,.346,azure)
    finial(0,8.66,0)
def chime(x,y,z,k=1):
    with at(x,y,z,k):
        lathe(0,0,0,[(-.25,.158),(-.19,.139),(-.076,.101),(0,.061)],gold,8)
        pole(0,-.325,0,.014,.314,brass,5)
        ball(0,-.328,0,.046,.047,.046,rose,6)
def beads(x1,x2,y,z,dip,n):
    def pt(i):
        t=i/n
        return (x1+(x2-x1)*t,y-dip*4*t*(1-t),z)
    for i in range(n):
        rod(pt(i),pt(i+1),.014,brass,n=4)
        ball(*pt(i),.044,.057,.044,ivory if i%2 else azure,5)
    chime(*pt(n/2))
with part('garland'):
    for i in range(4):
        x=-3.6+1.8*i
        beads(x,x+1.8,0,0,.49,10)
        beads(x,x+1.8,0,.04,.235,10)
        chime(x,0,0,.78)
    chime(3.6,0,0,.78)
with part('silkCanopy'):
    for j in range(4):
        with at(angle=j*pi/2):
            box(0,0,2.23,4.54,.113,.134,gold)
            for i in range(3):
                x=-2.22+i*1.48
                beads(x,x+1.48,-.058,2.24,.245,12)
            for i in range(10):
                x=-2.23+i*.446
                sheet([(x,0,2.23),(x+.45,0,2.23),(0,.883,0)],0x912945 if i%2 else 0xba4c57)
                rod((x,0,2.23),(0,.9,0),.021,gold)
            for i in range(1,6):
                rod((-2.2,0,2.2-i*.72),(2.2,0,2.2-i*.72),.017,gold)
            rod((2.23,0,2.23),(2.23,-.83,2.23),.019,pearl)
            chime(2.23,-.83,2.23)
    finial(0,.84,0)
with part('banner'):
    pole(0,0,0,.059,5.28,gold,8)
    pole(0,0,0,.232,.32,brass,8,.144)
    finial(0,5.19,0)
    rod((-.52,5.01,0),(.52,5.01,0),.043,gold)
    for i in range(18):
        def cloth_pt(x,j):
            return (x+.126*sin(.36*j),4.99-.173*j,.15+.106*cos(.48*j+x))
        for a,b,c in [(-.396,-.333,gold),(-.333,.333,0xbc3651),(.333,.396,gold)]:
            sheet([cloth_pt(a,i),cloth_pt(b,i),cloth_pt(b,i+1),cloth_pt(a,i+1)],c if i%7 else gold)
    for x in (-.493,.493):
        rod((x,5.01,0),(x,4.43,0),.018,ivory)
        chime(x,4.43,0,.75)
with part('gatehouse'):
    for s in (-1,1):
        box(2.21*s,1.356,0,1.12,2.712,1.29,blue,.89)
        for j in range(3): box(2.21*s,.19+1.109*j,0,1.26,.151,1.46,gold)
        for z in (-.42,.42): pole(s*2.213,2.7,z,.123,1.12,red)
    box(0,2.791,0,6,.334,1.68,brass)
    roof(6.62,2.77,3.82,1.52,azure,gold)
    beads(-2,2,2.632,.532,.336,20)
with part('groveTree'):
    lathe(0,0,0,[(0,.323),(.243,.221),(3,.138),(3.42,.22)],brass,9)
    for j in range(15):
        a=j*2.4
        with at(0,3,0,1,a):
            h=.44+.289*(j%4)+.113*cos(j*2.367)
            p=(0,h*.89,.83)
            q=(0,h-.44-.23*cos(j),1.53+.16*sin(j))
            rod((0,0,0),p,.066,gold,.034)
            rod(p,q,.036,gold,.014)
            for side in (-1,1):
                sheet([(0,0,0),(.224*side,h*.61,.53),p],0x1d9981)
                sheet([p,(.226*side,h*.8,1.09),q],0x62c5ac if j%2 else jade)
                sheet([(0,0,0),p,(.226*side,h*.8,1.09),(.224*side,h*.61,.53)],0x39a7b7)
            ball(.06,h*.87-.227,.772,.101,.139,.092,rose if j%2 else gold,6)
            ball(*q,.061,.093,.061,pearl,6)
with part('crane'):
    for s in (-1,1):
        rod((s*.065,.011,0),(s*.074,.457,.049),.017,wood)
        rod((s*.065,.014,0),(s*.08,.014,.135),.016,black)
        ball(.13*s,.543,0,.06,.118,.276,pearl)
        for j in range(4): rod((.136*s,.50,.04),(.068*s,.434+.045*j,-.443),.064,black,.006)
    ball(0,.54,0,.166,.159,.326,ivory)
    for p,q in [((0,.59,.16),(0,.735,.31)),((0,.735,.31),(0,.984,.234)),((0,.984,.234),(0,1.167,.313))]:
        rod(p,q,.054,ivory,.045)
    ball(0,1.169,.34,.084,.079,.113,ivory)
    ball(0,1.239,.351,.055,.025,.067,red)
    for s in (-1,1): ball(s*.071,1.176,.38,.016,.014,.017,black,6)
    rod((0,1.152,.417),(0,1.135,.646),.04,oak,.004)
with part('watercourse'):
    for j in range(8):
        c=[0x277cb9,0x30adaa,0x7ed199,0xf7dc7c,0xec9836,0xf1768a,0x835ac6,0x4167a6][j]
        box(-.49+j*.14,.07,0,.14,.075,10,c)
    for s in (-1,1):
        box(s*.599,.09,0,.084,.13,10.15,gold)
        for j in range(31): ball(s*.599,.163,j*.327-4.9,.04,.053,.04,pearl,5)
with part('gemfloor'):
    # Hairline tessellation, petals and a band of inlaid jewels.
    for i in range(48):
        with at(angle=tau*i/48):
            for r in [3.66,6.24,8.63,10.42]:
                rod((0,.067,r),(r*sin(pi/24),.067,r*cos(pi/24)),.017,brass,n=4)
            for j in range(2):
                z=3.69+5*j
                for s in (-1,1):
                    sheet([(0,.064,z),(s*.197,.064,z+.98),(0,.064,z+1.65),(s*.083,.064,z+.98)],gold if j else azure)
            sheet([(0,.064,6.4),(.188,.064,7.28),(0,.064,8.3),(-.188,.064,7.28)],0x2c6c7a if i%2 else 0x598598)
with part('petal'):
    for s in (-1,1): sheet([(0,0,-.086),(.05*s,.01,.032),(0,.026,.098),(0,-.02,.03)],ivory if s==1 else 0xf6abba)
with part('shrine'):
    # Open lower chamber. The paired images share a single seat.
    for i in range(4):
        box(0,.113+i*.155,0,7.14-i*.28,.168,5.73-i*.28,[blue,gold,jade,brass][i])
    for s in (-1,1):
        for z in [-1.93,1.93]:
            pole(2.75*s,.633,z,.171,3.69,red)
            for h in [.65,.91,3.82,4.03]: pole(2.75*s,h,z,.22,.129,gold)
        box(s*2.65,2.31,0,.112,3.376,3.751,blue)
        box(s*3.49,2.39,1.93,1.373,3.46,.109,red)
        for h in [.762,2.348,3.99]: box(s*3.49,h,2.01,1.397,.126,.1,gold)
        wheel(s*3.49,3.12,2.06,.429,gold)
        wheel(s*3.49,1.58,2.06,.421,gold)
    box(0,2.347,-1.936,5.46,3.5,.11,0x51233a)
    box(0,.797,0,4.73,.29,2.47,gold)
    box(0,.973,0,4.53,.113,2.43,red)
    for j in range(3):
        y=4.14+j*1.58
        with at(0,y,0,1-.176*j):
            if j>0: box(0,-.58,0,5.54,1.62,4,red)
            box(0,.152,0,6.2,.31,4.63,blue)
            roof(8.32,6.2,.313,1.04,gold if j%2 else jade,brass)
            for s in (-1,1):
                beads(-3.86,3.86,.214,3*s,.365,30)
                for x in (-3.89,3.89):
                    chime(x,.26,s*3)
                    box(x,-.508,s*3,.223,.829,.063,rose)
    finial(0,8.33,0)
with part('eightRoads'):
    for j in range(8):
        with at(angle=j*pi/4):
            for s in (-1,1): box(.467*s,.076,5.39,.041,.023,10.46,gold)
with part('asuraWall'):
    # Seven nested city walls with an opening on each face.
    for n in range(7):
        r=12+n*.83
        for i in range(4):
            with at(angle=i*pi/2):
                for side in (-1,1):
                    x=side*(r+1.87)*.5
                    h=1.88+.32*n
                    box(x,h*.5,r,r-1.87,h,.39,[0x125972,0x773c54,0x247c7d][n%3])
                    box(x,h,r,r-1.87,.139,.48,gold)
                    for j in range(9):
                        box(side*(2.2+(r-2.52)*j/8),h+.211,r,.443,.32,.422,brass)
for j,c in enumerate([azure,0xb05642,pearl,0xc9ecfa]):
    with part('gardenRock'+str(j)):
        for s in (-1,1):
            lathe(s*1.26,0,0,[(0,.61),(.32,.83),(.46,.54),(.52,.3)],c,7)
for j in range(3):
    with part('highHall'+str(j)):
        h=.17+.58*j
        box(0,h*.5-.023,0,10.34,h,5.45,blue,.97)
        box(0,h-.044,0,10.41,.082,5.48,brass)
        for i in range(1+3*j):
            a=(i+1)/(1+3*j)
            box(0,h*a*.5,2.87+.267*(3*j-i),3.14,a*h,.275,ivory if i%2 else gold)


# The four sets of eight walled precincts are linked to one continuous deck.
# Each reusable kit has its own gates and interior. Local +Z faces the centre.
gems=[0x268781,0x825694,0xa4484a,0x335592,0x4f7d53,0x953d6f,0x90624e,0x26759a]
def cupola(y,r,c,spire=1):
    lathe(0,y,0,[(0,r),(r*.09,r),(r*.19,r*.87),(r*.38,r*.85),(r*.67,r*.72),(r*.87,r*.46),(r*.99,r*.1)],c,16)
    for h,u in [(.07,1.012),(.205,.89),(.86,.49)]:pole(0,y+h*r,0,u*r,.052*r,gold,16)
    for j in range(12):
        with at(angle=tau*j/12):
            for (h,v),(k,w) in zip([(.17,.87),(.39,.86),(.7,.71),(.87,.46)],[(.39,.86),(.7,.71),(.87,.46),(.99,.08)]):
                rod((0,y+h*r,v*r),(0,y+k*r,w*r),.018*r,gold,n=4)
    pole(0,y+.966*r,0,r*.147,.67*r*spire,gold,9,.009)
    for i in range(3):pole(0,y+r*(1+.128*i),0,(.27-.066*i)*r,.071*r,ivory,9)
def fort_wall(w,c,h=1):
    box(0,.51*h,0,w,h,.204,c)
    for y in [.13,.88,1.02]:box(0,y*h,0,w,.056,.263,gold)
    n=round(w/.45)
    for i in range(n):
        box((i+.5-n*.5)*w/n,h*1.114,0,.206,.194,.208,ivory,.89)
with part('citadel'):
    box(0,-.055,0,8.17,.21,8.17,0xb39665)
    box(0,.03,0,7.79,.053,7.79,0x3e6571)
    box(0,.046,2.04,2.07,.048,3.93,0xc89e67)
    for a in (pi/2,pi,-pi/2):
        with at(angle=a):
            with at(0,.071,3.937):fort_wall(7.9,jade)
    for side in [-1,1]:
        with at(side*2.565,.071,3.937):fort_wall(2.74,jade)
        for z in [-3.89,3.89]:
            with at(3.89*side,.067,z):
                pole(0,0,0,.389,1.64,0x436079,8,.314)
                for y in [.19,1.18,1.63]:pole(0,y,0,.411,.09,gold,8)
                lathe(0,1.72,0,[(0,.429),(.26,.267),(.54,.012)],gold,8)
        box(1.173*side,1.09,3.896,.402,2.13,.569,brass)
        pole(1.173*side,.161,4.232,.089,1.937,ivory,8)
    for k in range(3):
        box(0,.084+k*.121,.418-k*.232,4.67-.24*k,.122,.569,gold if k==0 else ivory)
    box(0,2.148,3.92,3.261,.267,.826,gold)
    for j in range(11):box((j-5)*.262,2.42,3.92,.121,.362,.35,jade)
    box(0,2.653,3.92,3.51,.137,1.181,gold)
    for s in [-1,0,1]:
        with at(s*1.012,2.724,3.92,.464 if s else .629):
            lathe(0,0,0,[(0,.97),(.263,.834),(.628,.613),(.916,.217),(1.43,.018)],azure,10)
            pole(0,.24,0,.882,.073,gold,10)
    for j in range(9):
        x=(j-4)*.214
        h=2.02-.226*sin(pi*j/8)
        rod((x,2.071,4.28),(x,h,4.28),.012,brass,n=4)
        ball(x,h,4.28,.041,.067,.042,pearl,5)
for j,c in enumerate(gems):
    with part('residence'+str(j)):
        box(0,.204,0,4.83,.366,3.53,0xe4c986)
        box(0,.398,0,5.03,.145,3.721,gold)
        box(0,1.61,-.738,3.57,2.323,1.476,c)
        for side in [-1,1]:
            for z in [-1.34,1.34]:
                x=side*2.13
                pole(x,.463,z,.146,2.383,ivory,9,.112)
                for y in [.47,.652,2.401,2.665]:pole(x,y,z,.217,.121,gold,8)
            for i in range(4):
                pole(side*(.684+.302*i),.488,.021,.047,2.2,gold,6)
            rod((side*1.87,2.52,1.338),(side*1.357,2.773,1.338),.071,gold,n=6)
        for k in range(3):
            box(0,2.79+.169*k,0,5.41-.179*(k%2),.172,3.879-.172*(k%2),[gold,c,gold][k])
        if j%2:
            for n in range(3+j%3):
                w=4.843-n*.821
                box(0,3.372+n*.45,0,w,.427,w*.737,c,.79)
                box(0,3.57+n*.45,0,w+.114,.097,w*.78,gold)
            with at(k=.84):cupola((3.56+(2+j%3)*.45)/.84,1,c)
        else:
            cupola(3.309,1.883,c,1+.23*(j%3))
            for side in [-1,1]:
                for z in [-1.2,1.2]:
                    with at(side*1.967,3.309,z,.468):cupola(0,1,gold)
        # Delicate openwork arch around each seat.
        for m in range(15):
            a,b=pi*m/15,pi*(m+1)/15
            rod((.86*cos(a),1.624+.846*sin(a),.082),(.86*cos(b),1.624+.846*sin(b),.082),.062,gold,n=6)
        for sign in [-1,1]: pole(.86*sign,.43,.082,.056,1.213,gold,7)
with part('palm'):
    lathe(0,0,0,[(0,.185),(.36,.134),(2.02,.091),(2.48,.175)],brass,8)
    for h in [.22,.95,1.72,2.26]:pole(0,h,0,.151,.064,gold,7)
    for j in range(13):
        with at(angle=j*2.4):
            for m in range(6):
                def leaf(t,s):
                    return (s*.219*sin(t*pi),2.37+(.44+.14*(j%4))*sin(t*pi*.89)-.418*t,(1.25+.32*(j%3))*t)
                for s in [-1,1]:
                    a=m/6;b=(m+1)/6
                    sheet([leaf(a,0),leaf(b,0),leaf(b,s),leaf(a,s)],(azure,0x498e79,0x77a953,0xd8af42)[(j+(s>0))%4])
with part('sudarsana',unit=.002):
    # Causeways at the cardinal points, a circumambulatory boulevard and forked approaches.
    box(0,-1.47,0,89,2.74,89,0x344562,.999)
    box(0,-.164,0,89.4,.174,89.4,gold)
    box(0,-.089,0,89,.138,89,0x306e78)
    for j in range(4):
        with at(angle=j*pi/2):
            for r,h,w,c in [(44.43,.16,.113,gold),(43.94,.017,.18,brass),(35.51,.018,.153,gold),(32,.014,.182,ivory),(12.62,.013,.16,gold)]:
                box(0,h*.5-.011,r,2*r+w,h+.021,w,c)
            box(0,-.009,33.74,68.1,.051,3.261,0x928369)
            box(0,.006,21.247,3.416,.033,22.993,0xb19471)
            for s in [-1,1]:
                box(1.647*s,.031,21.224,.093,.033,22.836,gold)
                for m in range(4):
                    u=(m+.5)*9*s
                    box(u,.021,35,1.573,.04,2.516,0xe0b879)
                    for sign in [-1,1]:
                        for n in range(7):
                            v=(n+.5)/7
                            box(u+sign*v*1.54,.022,34.89-1.4*v,.467,.045,.347,ivory)
            for m in range(8):
                box(0,.023,12+2.66*m,2.729,.015,.027,ivory)
            for m in range(7):
                for s in [-1,1]:
                    box(6.3*s,.044,10.48+.31*m,9.3,.108,.143,[gold,ivory,azure,rose,jade,pearl,gold][m])
            for k in range(5):
                with at(0,0,13.166+4*k):
                    for s in [-1,1]:
                        for v in [-1,1]:
                            sheet([(0,.043,0),(s*.412,.043,v*.467),(0,.043,v*1.168),(-s*.068,.043,.267*v)],gold if v==s else ivory)
with part('plinthGarden'):
    # Ornamental, axial paths around the pools.
    for s in [-1,1]:
        for v in [-1,1]:
            box(s*6,.019,v*6,8.53,.084,8.53,0x367669)
            for k in range(2):
                u=(1.926+.42*k)*s
                box(u,.07,v*6,.124,.079,8.28,gold if k else jade)
                box(s*6,.071,(1.926+.42*k)*v,8.28,.079,.119,gold if k else jade)
    box(0,.033,0,3.29,.072,20.8,0xa18867)
    box(0,.031,0,20.8,.07,3.29,0xa18867)
with part('mandapa'):
    for i in range(8):
        with at(angle=i*pi/4):
            pole(0,0,1.86,.125,2.81,pearl,8)
            for h in (.1,2.454,2.714):pole(0,h,1.86,.197,.145,gold,8)
    pole(0,2.83,0,2.264,.229,gold,16)
    cupola(3.029,2.047,0x296b8b)
with part('royalCrest'):
    # Upper stories of the central hall.
    for j in range(3):
        y=j*1.242
        box(0,y,0,6.56-1.18*j,1.194,4.5-.815*j,blue)
        box(0,y+.641,0,7.76-1.39*j,.244,5.77-.936*j,gold)
        for k in range(-3+j,4-j):box(.832*k,y,2.27-.405*j,.315,.925,.127,ivory)
    cupola(3.24,1.724,gold,1.19)
with part('fountain'):
    # Eight colours, carried from the channel to the level of the eaves.
    pole(0,0,0,.531,.077,brass,16)
    for i,c in enumerate([0x48c7ed,0x1885a6,0x74ceb1,0xeeb660,0xffc5ad,0xea92bf,0xaeacf1,0x8efbf5]):
        def jet(t):
            a=i*pi/4+.243*sin(t*8)
            r=.234+.249*t+.612*t**6
            return (sin(a)*r,5.05*t-.135*t**9,cos(a)*r)
        for m in range(13):
            rod(jet(m/13),jet((m+1)/13),.032 if i%2 else .041,c,n=6)
        ball(*jet(1),.079,.086,.079,c,7)
    for n in range(7):
        pole(0,.45+n*.631,0,.061,.232,pearl,6,.012)
with part('stream'):
    for i in range(-5,6):
        def pt(t):return (.155*i+.021*sin(29*t),.043-1.24*t*t,1.191+3.423*t)
        for k in range(8):rod(pt(k/8),pt((k+1)/8),.092,[azure,pearl,0x56bce8,0x3d99bb][i%4],n=5)
        ball(*pt(1),.196,.15,.203,ivory,6)
for n in range(3):
    with part('bloom'+str(n)):
        if n==0:
            with at(k=.674):blossom(rose)
        if n==1:
            with at(k=.324):
                cupola(0,1.14,azure)
                for j in range(6):
                    with at(angle=tau*j/6):pole(0,-.826,.809,.071,.882,gold,7)
        if n==2:
            with at(k=.821):blossom(ivory)
            ball(0,.341,0,.13,.193,.13,azure,12)

# Separate settings: do not project one site's materials onto another.
with part('goldCourt'):
    box(0,.05,0,19.97,.037,19.97,0xd39b49)
    for j in range(4):
        with at(angle=j*pi/2):
            for d in [8.9,9.34,9.45]: box(0,.071,d,2*d,.005,.038,0xffdc81)
            for n in range(37):
                x=(n-18)*.48
                with at(x,.073,9.12,1,pi/4):
                    box(0,0,0,.219,.005,.219,(jade,rose,blue,ivory)[n%4])
for j,c in enumerate([0xc9984b,0xf1ba63,ivory,gold]):
    with part('gardenSeat'+str(j)):
        lathe(0,0,0,[(0,.82),(.16,1.07),(.43,1.15),(.62,.99),(.67,.71)],c,16,.69)
        for h,r in [(.12,1.031),(.384,1.16),(.508,1.101)]:
            lathe(0,h,0,[(0,r),(.033,r)],ivory if j==2 else gold,16,.69)
        for m in range(16):
            a=m*pi/8
            ball(1.112*sin(a),.28,.772*cos(a),.066,.098,.066,(jade,pearl,rose)[m%3],6)
for key,c in [('indigoCourt',0x234371),('lapisCourt',0x257da0),('cloudEarth',0xd68c38)]:
    with part(key):
        pole(0,.052,0,10.97,.019,c,72)
        if key=='cloudEarth':
            # Each silver crescent is a distinct patch bounded by a curved shore.
            for side in (-1,1):
                with at(angle=pi/2*side):
                    for i in range(-14,14):
                        def shore(t,r):return (r*sin(t),.074,r*cos(t))
                        a,b=i*pi/48,(i+1)*pi/48
                        sheet([shore(a,5.6+1.4*sin(3*a)),shore(a,10.96),
                               shore(b,10.96),shore(b,5.6+1.4*sin(3*b))],0xb7cfd7)
with part('branchBells'):
    for j in range(15):
        with at(0,3,0,1,j*2.4):
            y=.289*(j%4)+.113*cos(j*2.367)-.23*cos(j)
            z=1.53+.16*sin(j)
            rod((0,y,z),(0,y-.227,z),.013,brass)
            chime(0,y-.227,z,.735)
for j,c in enumerate([0xad284d,0x377795,0x349479]):
    for far in (False,True):
        with part('singer'+str(j)+('Far' if far else ''),unit=.00015):
            deva(c,far=far,flowers=True)
            # The scripture does not specify the instruments. A small frame drum
            # and paired bronze discs are visual interpretations.
            if j==1:
                for n in range(16):
                    a=n*pi/8
                    rod((.199*sin(a),1.17+.199*cos(a),.398),
                        (.199*sin(a+pi/8),1.17+.199*cos(a+pi/8),.398),.028,gold)
                    sheet([(0,1.17,.403),(.191*sin(a),1.17+.191*cos(a),.403),
                           (.191*sin(a+pi/8),1.17+.191*cos(a+pi/8),.403)],ivory)
            if j==2:
                for d in [-1,1]:ball(.102*d,1.201,.382,.036,.133,.124,gold,12)
with part('dragonQueen',unit=.00015):
    lathe(0,0,0,[(0,.25),(.28,.176),(.51,.292),(.604,.115)],0x21807c,16,.71)
    pole(0,.52,0,.085,.176,skin)
    portrait(.815,.166,.209,.17,skin,'deva')
    ball(0,.952,-.069,.191,.146,.182,black)
    with at(0,-.932,0): crown()
    for side in [-1,1]:
        rod((.24*side,.491,0),(.361*side,.218,.177),.126,azure,.084)
        rod((.361*side,.218,.177),(.271*side,.188,.481),.089,ivory,.054)
        ball(.271*side,.188,.481,.069,.064,.087,skin)
        for i in range(14):
            ball(side*(.27-.012*i),.169-i*.059,.522+.065*sin(i*.34),.033,.037,.035,
                 gold if i%3==0 else pearl,7)
        ball(side*.114,-.691,.459,.058,.107,.064,rose,9)
    beads(-.27,.27,.179,.52,.177,13)
with part('silkLayers'):
    for i,c in enumerate([rose,gold,blue,ivory,red,gold]):
        box(0,i*.032,0,2.51-.026*i,.035,1.71-.011*i,c)
        for j in [-1,1]:box(j*1.065,i*.032,.869,.102,.035,.035,brass)
with part('vajra',unit=.0001):
    listener(0xbc5338)
    for i in range(15):
        a=i*pi/14
        ball(.123*cos(a),.579-.111*sin(a),.124+.049*sin(a),.014,.018,.014,ivory,6)
with part('aroma'):
    for j in range(3):
        def spiral(t):
            a=5*t+j*tau/3
            return (.29*cos(a)*t,t*.86,.29*sin(a)*t)
        for m in range(14):
            rod(spiral(m/14),spiral((m+1)/14),.012,ivory if j else gold,.008,4)
with part('parrot'):
    for side in [-1,1]:
        rod((.046*side,0,0),(.047*side,.137,0),.012,brick)
        ball(.082*side,.223,-.065,.051,.116,.157,0x16805d)
        rod((.064*side,.17,-.1),(.034*side,.038,-.466),.05,0x267675,.009)
    ball(0,.214,0,.103,.138,.134,0x78ab36)
    ball(0,.359,.073,.105,.107,.106,0x9acb57)
    for side in [-1,1]: ball(.084*side,.368,.118,.018,.017,.018,black,7)
    rod((0,.356,.156),(0,.297,.244),.052,red,.013,10)
with part('peacock'):
    for i in range(29):
        a=(i-14)*.088
        x,y=sin(a),cos(a)
        p=(1.21*x,.438+1.21*y,-.41)
        rod((0,.324,-.243),p,.036,0x186e65,.091,7)
        for n,c in enumerate([gold,azure,blue]):
            r=.069-.017*n
            ball(x*1.154,.438+1.154*y,-.326+.016*n,r,r,.021,c,8)
    for side in [-1,1]:
        rod((.086*side,.016,.034),(.089*side,.366,0),.026,brass)
        ball(.149*side,.446,-.041,.097,.168,.251,jade)
    ball(0,.462,0,.191,.19,.318,0x196885)
    rod((0,.47,.21),(0,.96,.346),.126,0x234e9f,.074,12)
    ball(0,.963,.381,.108,.107,.157,0x275db1)
    for side in [-1,1]: ball(.085*side,.982,.443,.018,.019,.018,black)
    for i in [-1,0,1]:
        rod((0,1.019,.362),(.082*i,1.196,.298),.009,brass)
        ball(.082*i,1.196,.298,.032,.046,.021,jade)
    rod((0,.959,.503),(0,.919,.647),.057,brass,.005)
with part('bellNet'):
    for j in range(7):
        for n in range(6):
            p=-3+n
            def knot(x):return (x,-j*.31-.23*(1-x*x/9),0)
            mid=(p+.5,-j*.31-.155-.23*(1-(p+.5)**2/9),0)
            for x in [p,p+1]:
                rod(knot(x),mid,.011,gold if j%2 else pearl,n=4)
                if j<6:rod(mid,(x,knot(x)[1]-.31,0),.009,brass,n=4)
            if j==6:chime(*mid,.588)

layouts=[]
def place(name,x=0,y=0,z=0,k=1,angle=0):
    layouts[-1].append([name,round(x,3),round(y,3),round(z,3),round(k,3),round(angle,4)])
    ob=bpy.data.objects.new(name,kit.objects[name].data)
    ob.location=(x+dx,-z,y)
    ob.rotation_euler.z=angle
    ob.scale=(k,k,k)
    env['col'].objects.link(ob)

def ring_of(name,n,r,y=0,k=1,offset=0):
    for j in range(n):
        a=tau*j/n+offset
        place(name,r*sin(a),y,r*cos(a),k,a+pi)

def court(y,c='seated',k=1.3,raise_seat=0):
    place('pavilion',0,y,-3.8)
    place('seat',0,y,-3.55)
    place(c,0,y+.67+raise_seat,-3.55,k)
    place('disc',0,y+.67+raise_seat+1.73*k,-4.31,k*1.11)
    for s in (-1,1):
        place('attendant',s*2.53,y,-2.85,1,-s*.46)
        place('rail',s*5.1,y,-3,1,pi/2)

names='四天王天 三十三天 夜摩天 兜率天 乐变化天 他化自在天 梵众天 梵辅天 大梵天 少光天 无量光天 极光净天 少净天 无量净天 遍净天 无云天 福生天 广果天 无烦天 无热天 善现天 善见天 色究竟天 海底龙宫 七宝池 见宝塔 福爱天 无想天 三阶入海 阿修罗宫 善法堂 云处游行地'.split()
for idx,name in enumerate(names):
    dx=idx*125
    region('%02d  %s'%(idx+1,name))
    layouts.append([])
    place('base')
    if idx not in (1,2,24,25,28,29,30,31):
        place('gemfloor')
    if idx==0:
        place('meru')
        for j in range(4):
            a=j*pi/2
            x,z=8*sin(a),8*cos(a)
            place('pavilion',x,.22,z,.62,a+pi)
            place(['king','kingEast','kingNorth','kingWest'][j],x,.22,z,1.53,a+pi)
            place('garland',x+.87*sin(a),3.336,z+.87*cos(a),.69,a)
            for d in range(7):
                place('rail',(9.43+d*.217)*sin(a),.02,(9.43+d*.217)*cos(a),.65,a)
            place('disc',x+.6*sin(a),2.74,z+.6*cos(a),1.11,a)
            for s in (-1,1):
                place('banner',x+s*2.79*cos(a),.08,z-s*2.79*sin(a),.74,a)
                place('celestial',6.4*sin(a)+s*1.31*cos(a),.22,6.4*cos(a)-s*1.31*sin(a),.75,a+pi)
        ring_of('islet',4,12,.11,.85,pi/4)
        ring_of('groveTree',8,11.86,.1,1.3,pi/8)
        ring_of('pool',4,7,.275,.524,pi/4)
        for j in range(4):
            a=pi/4+j*pi/2
            for n,key in enumerate(['lotus','aqua','lily']):
                place(key,7*sin(a)+(n-1)*cos(a),.28,7*cos(a)-(n-1)*sin(a),.71)
    elif idx==1:
        place('goldCourt')
        place('sudarsana')
        place('meru',0,-1.22,0,4.26)
        place('terrace')
        court(.08,'indra',1.65)
        place('royalCrest',0,7.89,-3.8)
        place('garland',0,4.57,-1.63)
        for j in range(4):
            a=j*pi/2
            def local(key,u,v,y=.075,k=1,yaw=0):
                place(key,v*sin(a)+u*cos(a),y,v*cos(a)-u*sin(a),k,a+yaw)
            for sign in (-1,1):
                local('wall',5.9*sign,10,.067,1.01)
                local('gemPillar',2.52*sign,10.99,.074,.47)
                for m in range(4):
                    local('palm',sign*2.51,14.1+4.8*m,.06,1.04+.23*(m%2))
            local('gatehouse',0,10,.067,.79)
            local('garland',0,10.67,2.145,.369)
            local('mandapa',10,10,.078,.71)
            local('plinthGarden',18.47,18.47,.005,1.278)
            local('pool',15.12,15.626,.095,1.26,j*pi/2)
            for h,key in enumerate(['lotus','lily','aqua','sunlotus','lily']):
                local(key,15.12+3.022*sin(h*tau/5),15.626+2.14*cos(h*tau/5),.122,.99+.11*j)
            local('mandapa',25.03,23.7,.101,1.34)
            local('divineTree',23.48,14.68,.087,.95)
            for r in range(5):
                local('palm',8.33+4.84*r,29.96,.088,1.22+(j+r)%3*.225)
                local('palm',29.88,7.12+5*r,.088,1.03+.16*(r%3))
            local('crane',18,20,.15,1.04)
            for u in [5.69,8.71]: local('gardenSeat'+str(j),u,18.9,.013,1.093)
            local('celestialSeat',5.69,18.9,.749,1.03,pi*.84)
            for i in range(8):
                u=(i-3.5)*9
                local('citadel',u,40,0,1,pi)
                local('residence'+str((i+2*j)%8),u,41.82,.071,1,pi)
                local('lord' if i%2 else 'prince',u,41.08,.57,1.243,pi)
                local('banner',u-2.625,36.642,.067,.69,pi)
                local('palm',u+2.76,37.944,.09,.79+.065*(i%4))
                local('sunlotus' if j%2 else 'aqua',u-2.52,38.051,.085,.791)
            local('mandapa',39.712,39.712,0,1.68)
        place('divineTree',7,0,-7,1.28)
        place('pavilion',-6,0,6,.52)
        for sign in (-1,1):
            for u in range(3):
                place('celestialSeat',sign*2.65,.088,u*1.31+.7,1.117,-sign*1.18)
            place('groveTree',sign*6,.08,2.46,1.1)
            place('banner',sign*2.03,.085,6.98,.67)
    elif idx==2:
        ring_of('hill',6,14,1,.72)
        ring_of('pavilion',6,14,1.19,.52)
        ring_of('lotus',12,6,.06,1.62)
        place('pool',0,.146,0,1.13)
        place('hill',0,2.52,0,.38)
        place('summitRails',0,2.602,0)
        place('indra',0,2.61,0,1.15)
        ring_of('lily',8,2.66,.18,.83)
        ring_of('celestial',6,7.66,.08,1.03,pi/6)
        ring_of('groveTree',6,9.15,.08,1.1,pi/6)
    elif idx==3:
        court(.08,'maitreya')
        place('silkCanopy',0,4.587,-3.55)
        place('lotus',0,.629,-3.55,2.22)
        place('throneCorners',0,.079,-3.55)
        for side in (-1,1):
            for z in (-5.07,-2.03):
                place('sunlotus',1.42*side,.668,z,.785)
                place('gemPillar',2.25*side,.081,z,.476)
            place('whiskBearer',2.093*side,.08,-2.764,.92,-side*.646)
            place('watercourse',side*5.986,0,0)
            for j in range(5): place('groveTree',side*7.87,.08,-5+2.52*j,.84)
        for j in range(8):
            x,z=(j%4-1.5)*2.14,1+int(j/4)*2.35
            place('lotus',x,.05,z,1.31)
            place('celestialSeat',x,.296,z,1.17,pi)
        for j in range(7):
            a=(j-3)*.39
            place('jewel',7*sin(a),3.66,-7*cos(a),.47)
    elif idx in (4,5):
        ring_of('islet',3,13,.11,.81,pi)
        ring_of('pavilion',3,13,.1,.68,pi)
        for n in range(6):
            a=pi*n/3
            if idx==5 and n in (2,3,4): continue
            place('celestial',5*sin(a),.076,5*cos(a),1.15,a+pi)
            if idx==5:place('attendant',2.7*sin(a),.076,2.7*cos(a),.86,a)
        place('sunlotus',0,.06,0,2.91)
    elif idx==28:
        # Looking down from the sea's edge, the procession moves north (-z).
        place('stair',0,.043,7,1,pi)
        for j in range(3):
            for side in (-1,1):
                x=2.46*side
                n=2+3*j
                place('attendant' if side==1 else 'disciple',x,.09+.18*n,1+.48*n,1,pi)
        place('teacher',0,.09+.18*4,2.92,1.18,pi)
        place('indra',0,.09,-.736,.91,pi)
        for s in (-1,1):
            for j in range(3):
                place('brahma',s*4.17,1.9+.49*j,.57+2.61*j,.77,-s*1.57)
                place('canopy',s*3.872,2.72+.49*j,.57+2.61*j,.55)
        place('gatehouse',0,.065,-5.626,1.37)
        for s in (-1,1):
            place('banner',s*4.96,.064,-4.57)
            place('pavilion',s*9,.12,-8,.79)
            place('islet',s*9,.1,-8,.89)
    elif idx in (29,30):
        # Qishi jing V, VI. Seven Heads is the name of the place of assembly.
        sea=idx==29
        place('indigoCourt' if sea else 'lapisCourt')
        if sea: place('asuraWall')
        else:
            # Dīrgha Āgama, Mahāgovinda: the four kings face inward.
            for j in range(4):
                a=j*pi/2
                x,z=6.534*sin(a),6.534*cos(a)
                place('seat',x,.074,z,.421)
                place('guardianSeat',x,.36,z,1.384,pi+a)
            place('brahmaYouth',-3.76,4.715,2.63,1.846,.763)
        place('gemPillar',0,.08,0,1.17)
        place('seat',0,.08,1.46,.675)
        place('lord' if sea else 'prince',0,.53,1.46,1.698)
        place('silkCanopy',0,4.67,1.54,.73)
        place('disc',0,2.04,.79,.98)
        for side in (-1,1):
            for i in range(16):
                x=side*(2.764+i//8*1.587)
                z=(i%8-3.5)*1.421
                place('cushion',x,.08,z)
                place('prince' if sea else 'celestialSeat',x,.408,z,1.033,-side*pi/2)
        for i in range(4):
            a=i*pi/2
            place('gatehouse',9.29*sin(a),.06,9.29*cos(a),.84,a)
            for s in (-1,1):
                x,z=9.29*sin(a)+s*4.79*cos(a),9.29*cos(a)-s*4.79*sin(a)
                place('rail',x,.08,z,.747,a)
                place('bellNet',x,3.288,z,.842,a)
                place('gemPillar',9.29*sin(a)+s*7.42*cos(a),.06,9.29*cos(a)-s*7.42*sin(a),.41)
            if not sea:
                place('islet',14*sin(a),-.06,14*cos(a),1,a)
                place('gardenRock'+str(i),14*sin(a),-.089,14*cos(a),1,a)
        for d in range(7):
            for j in range(8):
                a=tau*j/8+pi/8
                r=10.3+d*1.25
                place('palm',r*sin(a),-.122,r*cos(a),1.32+.166*d,a)
        place('terrace',0,-.05,0,2)
        if sea: place('pavilion',14,.03,0,1.14,-pi/2)
    elif idx<23:
        j=idx-6
        level=0 if j<3 else 1 if j<6 else 2 if j<9 else 3
        rank=j if level==3 else j%3
        # Visual rank is compressed independently of the textual measures.
        figure=1.05+.086*j
        if level==0:
            court(.17+rank*.58,'brahma',figure)
            place('highHall'+str(rank),0,0,-3.8)
        else:
            place('seat',0,.09,-2,k=figure)
            place('brahma',0,.09+.67*figure,-2,figure)
            place('disc',0,2.17*figure,-3,1.28*figure)
            if level==1:
                ring_of('disc',6+rank*2,8,2,1+rank*.38)
            if level==2:
                ring_of('islet',4+rank,15,.405,.77,pi)
                ring_of('pavilion',4+rank,15,.4,.57,pi)
            if level==3:
                ring_of('hill',5,17,0,.79)
                ring_of('pavilion',5,17,.15,.58,pi/5*2)
                if j>=12:
                    place('disc',0,2.17*figure,-3.6,figure*(1.72+.13*(j-12)))
        if level==0:
            # Leave the plinth and the entrance clear.
            for t in range(5+rank):
                a=-1.684+3.368*t/(4+rank)
                place('brahma',7.324*sin(a),.09,7.324*cos(a),figure*.53,pi+a)
        else:
            ring_of('brahma',5+rank,6.5,.09,figure*.53,pi/(5+rank))
    elif idx in (26,27):
        place('seat',0,.1,-1,1.68)
        place('brahma',0,1.24,-1,1.86)
        if idx==26:
            ring_of('disc',8,8,2,1.17)
            ring_of('brahma',8,5,.1,.96)
        else:
            ring_of('brahma',4,7,.1,.94,pi/4)
            place('disc',0,4,-2.6,2.39)
    elif idx==23:
        court(.12,raise_seat=.16)
        place('silkCanopy',0,4.67,-3.55)
        place('garland',0,4.379,-1.58,1)
        place('silkLayers',0,.793,-3.55)
        place('server',-1.215,.066,-.38,1.18,2.716)
        place('meal',0,.097,-1.781,1.6)
        for s in (-1,1):
            place('rail',s*4.1,.09,5,1,pi/2)
            place('islet',s*10,.16,-6,.9)
            place('pavilion',s*10,.15,-6,.71)
            place('canopy',s*4.13,.15,.68,1.04)
            place('banner',s*3.61,.1,-1.02,.88)
            place('naga',s*5.65,.12,-3.23,.91,-s*1.42)
            for j in range(4):
                z=.226+j*1.56
                x=s*2.931
                place('cushion',x,.08,z,1.18)
                place('hearer' if s==-1 else 'celestialSeat',x,.461,z,1.27,-s*1.57)
                place('meal',s*2.103,.089,z,1,-s*1.57)
            for j in range(3):
                z=-2+j*3.06
                place('gemPillar',s*7.527,.06,z,.731)
                if j<2: place('garland',s*7.527,5.13,z+1.533,.424,pi/2)
            for j in range(5): place('aqua',s*5.69,.12,-.67+j*1.78,.97)
        place('gatehouse',0,.057,8.72,.86)
        for n in range(7):
            a=pi/2+pi*n/6
            place('islet',19*sin(a),-1.94,19*cos(a),.974)
            place('pavilion',19*sin(a),-1.94,19*cos(a),.683,pi+a)
    elif idx==24:
        place('pool',0,.13,1,1.325)
        for j,c in enumerate(['aqua','sunlotus','lotus','lily']):
            for i in range(3): place(c,2.53*j-3.9,.17,3*i-2,.94)
        place('pavilion',0,.05,-7.49)
        place('garland',0,4.54,-5.44)
        place('lotus',0,.18,-7.046,2.42)
        place('seated',0,.565,-7.046,1.48)
        for s in (-1,1):
            for j in range(7):
                z=-6.1+2.1*j
                place('groveTree',s*8.195,.08,z,1.12)
            place('rail',s*6.993,.16,1,1.292,pi/2)
            place('garland',s*8.158,3.68,-3.24,.846,pi/2)
            place('garland',s*8.158,3.68,3.05,.846,pi/2)
            place('sunlotus',s*2.63,.087,-6.91,1.69)
            place('celestialSeat',s*2.63,.503,-6.91,1.748,-s*.173)
            place('crane',s*4.581,.138,5.798,1.19,-s*1.834)
        # Seven receding rows with low railings and pearl nets on the far bank.
        for j in range(7):
            z=-11.55-j*1.86
            for i in range(-3,4):
                if i: place('groveTree',i*4.18,.046,z,1.14+j*.214)
            for s in (-1,1):
                place('garland',s*8.31,3.55+j*.516,z,1.16)
                place('rail',s*8.31,.063,z+.33,1.19)
        place('terrace',0,-.061,-11,1.57)
    elif idx==25:
        place('lapisCourt')
        place('eightRoads')
        for j in range(8):
            a=j*pi/4
            place('bellNet',8.23*sin(a),5.106,8.23*cos(a),1.13,a)
        place('shrine',0,3.36,0)
        for s in (-1,1): place('seated',s*1.129,4.401,0,.962)
        for j in range(8):
            a=tau*(j+.5)/8
            place('groveTree',8.9*sin(a),.083,8.9*cos(a),1.33)
            place('seat',7.575*sin(a),.073,7.575*cos(a),.623)
            place('seated',7.575*sin(a),.493,7.575*cos(a),.721,pi+a)
            place('celestial',5.81*sin(a),3.614,5.81*cos(a),.75,pi+a)
            place('banner',10.44*sin(a),.065,10.44*cos(a),1.37)
    if idx==0:
        # Gathered courts and palm avenues in the four cardinal quarters.
        for j in range(4):
            a=j*pi/2
            for sign in [-1,1]:
                for n in [0,1]:
                    x,z=(4.56+n*1.233)*sign,7.31+n*1.58
                    place('palm',z*sin(a)+x*cos(a),.212,z*cos(a)-x*sin(a),1.054+.157*n,a)
                x,z=sign*3.267,5.43
                place('banner',z*sin(a)+x*cos(a),.199,z*cos(a)-x*sin(a),.724,a)
            place('islet',16.08*sin(a),-.331,16.08*cos(a),1.41,a)
            place('residence'+str(2*j),16.08*sin(a),-.281,16.08*cos(a),1.69,a+pi)
            place('citadel',16.08*sin(a),-.283,16.08*cos(a),1.469,a+pi)
    if idx==2:
        # The forest pond at the base of the seven-railed peak.
        for i in range(6):
            a=i*pi/3
            for s in [-1,1]:
                u=a+s*.245
                place('palm',9.58*sin(u),.075,9.58*cos(u),1.49)
            place('stream',12.41*sin(a),1.19,12.41*cos(a),1.1,a+pi)
            b=a+pi/10
            place('crane',5.428*sin(b),.074,5.428*cos(b),.981,b)
            place('lotus',3.471*sin(a),.146,2.929*cos(a),.546)
            place('canopy',9.406*sin(a+.499),.093,9.406*cos(a+.499),1.254)
    if idx==3:
        for s in [-1,1]:
            for z in [-4.27,.24,4.31]:
                place('fountain',s*5.975,.126,z,1.026,pi if s>0 else 0)
            for z in [-5.77,-2.14,1.49,5.12]:
                place('gemPillar',s*8.49,.076,z,.702)
                place('garland',s*8.49,5.032,z+1.786,.506,pi/2)
        for n in range(7):
            a=(n-3)*.451
            place('wall',10.76*sin(a),.06,-10.76*cos(a),.701,-a)
            place('palm',11.12*sin(a),.06,-11.12*cos(a),1.609,-a)
    if idx==4:
        for j in range(6):
            a=j*pi/3
            place('mandapa',8.67*sin(a),.083,8.67*cos(a),.816,a+pi/8)
            for s in [-1,1]:
                u=a+.38*s
                place('palm',8.88*sin(u),.082,8.88*cos(u),1.268)
            place('bloom'+str(j%3),4.028*sin(a),1.963,4.028*cos(a),.785,a+pi)
            place('pool',9.02*sin(a+pi/6),.078,9.02*cos(a+pi/6),.398,a+pi/6)
    if idx==5:
        # Daśabhūmika assembly, distinct from the illustration of enjoyment in front.
        place('pavilion',0,.078,-7.763,1.072)
        place('seat',0,.08,-7.293,.888)
        place('seated',0,.691,-7.293,1.258)
        place('disc',0,2.972,-7.913,1.288)
        place('silkCanopy',0,4.981,-7.293,1.084)
        for sign in [-1,1]:
            for n in range(4):
                place('gemPillar',sign*7.281,.078,-5.949+3.828*n,.908)
                place('garland',sign*7.281,6.39,-4.029+3.828*n,.544,pi/2)
                place('lord' if n%2 else 'prince',sign*(1.945+1.187*n),.081,-5.624+n*.58,1.267,-sign*1.894)
            for z in [-4,0,4]:place('groveTree',sign*9.199,.082,z,1.16)
        for n in range(3):
            place('garland',(n-1)*4.852,6.39,5.543,.687)
        for i in [0,1,5]:
            a=tau*i/6
            place('bloom'+str(i%3),3.88*sin(a),1.885,3.88*cos(a),.679,a)
    if idx==0:
        for sign in [-1,1]:
            x=sign*11.73
            place('islet',x,-.274,-17.4,1.18)
            place('citadel',x,-.29,-17.4,1.23)
            place('residence'+str(3+sign),x,-.273,-18.61,1.31)
    elif idx==3:
        place('indra',-3.66,.08,5.497,1.04,.962)
        for x in [-4.69,-2.69]:
            place('banner',x,.08,5.415,.637)
            place('jewel',x,4.19,5.415,.52)
    elif idx in (4,5):
        for i in ([0,1,2,3,4,5] if idx==4 else [0,1,5]):
            a=i*pi/3
            place('aroma',3.81*sin(a),1.839,3.81*cos(a),.927,a)
        if idx==5:
            place('cushion',-1.096,.086,-4.127,1.39)
            place('vajra',-1.096,.546,-4.127,1.533,.493)
    elif idx==24:
        place('peacock',-4.288,.085,6.983,1.116,.721)
        for x,z in [(-3.138,6.35),(-3.566,6.772),(5.556,6.24)]:
            place('parrot',x,.084,z,1.24,-x*.363)
    elif idx==28:
        for side in [-1,1]:
            place('dragonQueen',side*1.91,4.528,2.556,1.169,-side*1.284)
    elif idx==31:
        place('cloudEarth')
        place('celestial',0,.077,0,1.08)
        for i in range(8):
            a=(i+.5)*pi/4
            place('singer'+str(i%3),3.21*sin(a),.08,3.21*cos(a),.938+.074*(i%2),a+pi)
            x,z=8.66*sin(a),8.66*cos(a)
            place('groveTree',x,.077,z,1.263,a)
            place('branchBells',x,.077,z,1.263,a)
            place('parrot',6.186*sin(a),.078,6.186*cos(a),1.1,a+.45)
        for i in range(4):
            a=i*pi/2
            r=8.247 if i else 0
            if i:
                place('pool',r*sin(a),.145,r*cos(a),.551,a)
                for n in range(7):
                    b=tau*n/7
                    place('lily' if n%2 else 'lotus',r*sin(a)+1.43*sin(b),.153,r*cos(a)+1.43*cos(b),.695)
            place('crane',5.29*sin(a+.257),.081,5.29*cos(a+.257),.839,a+pi*.63)
        ring_of('groveTree',17,10.77,.085,1.55,.11)
    cam=bpy.data.objects.new(name+' · 观',bpy.data.cameras.new(name))
    env['col'].objects.link(cam)
    cam.location=(dx+7,-19,12 if idx in (29,30) else 8)
    if idx==1:cam.location=(dx+4,-45,76)
    cam.rotation_euler=(Vector((dx,0,3))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=23
    if idx==1: scene.camera=cam
    if idx==23:
        cam.location=(dx+5,-6.85,4.9)
        cam.rotation_euler=(Vector((dx,2.3,2.045))-cam.location).to_track_quat('-Z','Y').to_euler()

scene.world=bpy.data.worlds.new('Ocean')
scene.world.color=(.17,.31,.49)
sun=bpy.data.objects.new('Key',bpy.data.lights.new('Sun','SUN'))
sun.data.energy=3.9
sun.rotation_euler=(.58,.61,-.19)
scene.collection.objects.link(sun)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            v=area.spaces.active
            v.overlay.show_overlays=False
            v.shading.color_type='MATERIAL'
            v.region_3d.view_perspective='CAMERA'
header=json.dumps(sections,separators=(',',':')).encode()
(root/'art/sutra.bin').write_bytes(struct.pack('<I',len(header))+header+body)
(root/'public/models/sutra.json').write_text(json.dumps(layouts,separators=(',',':')))
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/Sutra.blend'),compress=True)
print('next: node scripts/split-models.mjs sutra')
print('Sutra',len(sections),'meshes,',len(layouts),'tableaux')
