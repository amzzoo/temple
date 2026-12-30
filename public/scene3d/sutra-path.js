// Local eye-level movement. Never send a gallery coordinate to the shared room.
export function surface(id,x,z) {
  if (id===0) return .215;
  if (id===28 && Math.abs(x)<3.7 && z>.76 && z<7.24) return .083+.18*Math.round((z-1)/.48);
  return .08;
}

// Order is the Blender collection order, eight gates on each side.
// Use the model transform so the menu, walk-in point and camera always agree.
export function districts(layout){
  return layout.filter(([key])=>key==='citadel').map(([,x,,z,,a],i)=>{
    const at=r=>[x+Math.sin(a)*r,z+Math.cos(a)*r];
    const pos=at(6.29), [ex,ez]=at(10.72), [cx,cz]=at(-.92);
    const n=i%8+1, side=Math.floor(i/8);
    const shot=[['南','东','北','西'][side]+'方第'+n+'城',['South','East','North','West'][side]+' '+n,
      [cx,2.23,cz],[ex,8.13,ez],'城门正对通往主城的环道，入门可见内院和王座。方位编号用于导航，分城没有另拟城名。',[15,17,21]];
    return {shot,pos,yaw:a};
  });
}
export function walkingArea(id,layout,entry) {
  const obstacles=[];
  function block(x,z,w,d=w,yaw=0) {
    const c=Math.cos(yaw),s=Math.sin(yaw);
    obstacles.push((px,pz)=>{
      const u=(px-x)*c-(pz-z)*s,v=(px-x)*s+(pz-z)*c;
      return Math.abs(u)<w+.22 && Math.abs(v)<d+.22;
    });
  }
  const radii={attendant:.33,king:.42,indra:.35,brahma:.34,celestial:.33,hearer:.32,
    lotus:.45,lily:.45,aqua:.45,sunlotus:.45,seat:1.86,seated:.97,maitreya:.99,naga:.46,
    guardianSeat:.46,server:.49,meal:.34,teacher:.36,disciple:.31,whiskBearer:.38,gemPillar:.66,
    celestialSeat:.36,cushion:.44,prince:.36,lord:.36,crane:.28,groveTree:.3,divineTree:.43,
    peacock:.37,parrot:.15,vajra:.36,canopy:.09,banner:.19};
  for(const [key,x,y,z,k,a] of layout) {
    if (id===1&&key==='citadel'){
      const local=(u,v,w,d)=>block(x+u*Math.cos(a)+v*Math.sin(a),z-u*Math.sin(a)+v*Math.cos(a),w,d,a);
      for(const side of [-1,1]){
        local(3.94*side,0,.17,4);
        local(2.49*side,3.91,1.52,.31);
      }
      local(0,-3.93,4,.17);
      local(0,-1.89,2.51,1.94);
      continue;
    }
    if (key.startsWith('gardenSeat')) block(x,z,1.15*k,.797*k,a);
    if (key.startsWith('singer')) block(x,z,.37*k);
    if (key==='palm')block(x,z,k*.164);
    if (key==='mandapa')for(let n=0;n<8;n++){
      const b=a+n*Math.PI/4;
      block(x+Math.sin(b)*1.86*k,z+Math.cos(b)*1.86*k,.14*k);
    }
    if (key==='hill') {block(x,z,4.7*k);continue;}
    if(y>1.76) continue;
    if (key.startsWith('king') && key!=='king') block(x,z,.42*k);
    if (key in radii) block(x,z,radii[key]*k);
    if(key==='throneCorners') block(x,z,1.61*k);
    if(key.startsWith('highHall')) {
      block(x,z,5.23,2.747);
      const n=Number(key.slice(-1));
      block(x,z+2.87+.4*n,1.57,.168+n*.41);
    }
    if(key==='pool') block(x,z,4.58*k,3.58*k,a);
    if(key==='wall'||key==='rail') block(x,z,3.56*k,(key==='wall'?.34:.08)*k,a);
    if(key==='watercourse') block(x,z,.64*k,5*k,a);
    if(key==='gatehouse'||key==='pavilion') {
      const gate=key==='gatehouse';
      for (const u of [-1,1]) for (const v of gate?[0]:[-1,1]){
        const dx=u*(gate?2.21:3.81)*k,dz=v*2*k;
        block(x+dx*Math.cos(a)+dz*Math.sin(a),z-dx*Math.sin(a)+dz*Math.cos(a),
          (gate?.6:.43)*k,(gate?.66:.43)*k,a);
      }
    }
  }
  function free(x,z) {
    if (!Number.isFinite(x+z) || (id===1 ? Math.max(Math.abs(x),Math.abs(z))>44.1 : Math.hypot(x,z)>10.29)) return false;
    if (id===28 && Math.abs(x)<3.94 && z>=7.14) return false;
    return !obstacles.some(fn=>fn(x,z));
  }
  const start = id===28?[1.17,6.78]:id===0?[0,3.84]:id===2?[0,8.51]:id===23?[0,7.47]:
    id===24?[0,8.03]:id===1?[0,8.35]:id===30?[-1.45,8.03]:id>=6&&id<=8?[1.764,8.023]:[0,8.02];
  const [sx,sz]=entry?.pos||start;
  const pos={x:sx,z:sz};
  function move(dx,dz) {
    if (!Number.isFinite(dx+dz)) return;
    // Subdivide even a long frame, slide along walls, prevent a sideways jump off the stairs.
    const steps=Math.ceil(Math.hypot(dx,dz)/.07);
    for (let j=0;j<steps;j++) {
      for (const prop of ['x','z']) {
        const h=surface(id,pos.x,pos.z), before=pos[prop];
        pos[prop]+=(prop==='x'?dx:dz)/steps;
        if (!free(pos.x,pos.z)||Math.abs(surface(id,pos.x,pos.z)-h)>.2) pos[prop]=before;
      }
    }
  }
  return {pos,free,move,get ground(){return surface(id,pos.x,pos.z);}};
}

// Views are [Chinese label, English label, target, camera, account, references].
export const guides={
  0:[
    ['持国天王 · 宝冠','Crown',[7.86,2.889,0],[6.331,2.798,.416],'白面、琵琶为汉地持国天王造像特征。殿前为东方所领天众。',[3,19]],
    ['东 · 持国','East',[8,1.94,0],[2.34,2.15,1.1],'以东为持国天王方。四王分守四方，甲胄与持物沿用造像表现。',[3,4]],
    ['南 · 增长','South',[0,1.94,8],[1.1,2.16,2.34],'南方增长天王。王后层叠的七道宝栏取意于《长阿含经》对四天王宫的记载。',[3,4]],
    ['西 · 广目','West',[-8,1.94,0],[-2.34,2.15,-1.1],'西方广目天王。殿侧花池取意于《起世经》所载四天王天水生花。',[3,17]],
    ['北 · 多闻','North',[0,1.94,-8],[-1.1,2.16,-2.34],'北方多闻天王。经中另述毗沙门天王出游时有五夜叉随护，此处取驻殿时。',[3,15]],
  ],
  1:[
    ['三十三城','All cities',[0,1,0],[0,127,23],'中央善见城，四方各八城。《起世经》述帝释与三十二小天王宫殿，四方各八城依《法华经文句纂要》。街道间距和宫顶样式为示意。',[15,17,21]],
    ['帝释 · 殊胜殿','Palace',[0,2.64,-3.35],[1.86,2.866,2.02],'帝释居于中央。殿前天众分列，城门外道路通向四方。',[1,15,17]],
    ['南门外','Gate',[0,1.85,10],[2.142,2.18,17.264],'宝栏、垂铃与多重墙基环城。经中的七重围护以七道宝色石带缩写。由城门向外可步行至分城。',[15]],
    ['园池与宝树','Garden',[15.1,.744,15.63],[10.47,3.094,20.87],'中央城外有四苑与池，池岸四面设阶。此处取一组园池为近观，莲色与园路按游览尺度安排。',[1,17]],
    ['圆生树','Tree',[7,3.32,-7],[4.912,3.711,-.608],'依《俱舍论》，圆生树在东北，以花香遍及天宫著称。树冠、色彩和周围距离按画面缩小。',[1]],
    ['西南一隅','Southwest',[-6,1.86,6],[-1.02,2.12,1.07],'《俱舍论》把善法堂列在西南。另可进入「善法堂」，近看《起世经》记载的堂中座次。',[1,15]],
  ],
  2:[
    ['林间水岸','Forest pool',[.87,.87,-9.46],[3.64,2.23,-5.98],'《正法念处经》分述夜摩诸地的河池、莲华与林鸟。白鸟与石岸水流展示此意，鸟种及水道为造景选择。',[5,22]],
    ['池心高峰','Peak',[0,3.14,0],[2.21,3.978,6.79],'角峰出于池中，七层栏分取金、银、毗琉璃、青宝、砗磲、赤莲华宝与金刚妙宝的颜色。',[5,1]]],
  3:[
    ['弥勒 · 白毫','Maitreya',[0,3.238,-3.23],[.655,3.289,-1.38],'《上生经》叙弥勒眉间白毫与天冠。眼睑与唇形参照古代佛教造像。',[6]],
    ['座角四华','Four lotuses',[0,2.1,-3.55],[.19,2.54,3.73],'师子座的四角各生一朵莲华。座旁侍者执白拂，弥勒眉间有白毫光。',[6]],
    ['宝帐悬铃','Canopy',[0,4.21,-3.55],[-.57,2.91,.77],'宝铃悬在帐上，罗网覆帐。仰看交错的网线、垂珠与铃舌。',[6]],
    ['水上梁栋','Water rising',[5.971,2.646,.25],[2.99,2.67,3.98],'渠中水向上涌到屋梁，八色水线在高处展开。沿渠可见水从地面升起。',[6]],
    ['琉璃渠','Channel',[6,.3,-1],[5.84,1.98,4.41],'经中写园里有八色琉璃渠，水上涌至梁栋之间。这里用并排的八道色带表现渠中宝色。',[6]],
  ],
  4:[['自化','Creation',[0,1.53,4.27],[3.1,1.63,4.66],'最外一圈的天众各自化现所受用的妙境。以渐次显现的莲华与小宝阁示意，物形是造景选择。',[1]]],
  5:[
    ['摩尼宝藏殿','Jeweled hall',[0,2.53,-7.18],[1.025,2.522,-1.591],'《华严经·十地品》开篇，佛在他化自在天王宫摩尼宝藏殿，与大菩萨众俱。殿前列座取会众之意。',[20]],
    ['他化','Others',[0,1.56,3.88],[3.27,1.66,4.18],'内圈化现，外圈受用。莲华与宝阁向外移动，表现与乐变化天的区别。',[1]]],
  23:[
    ['龙王行供','Serving',[-.49,2.068,-2.12],[2.14,2.459,3.782],'佛与众安坐后，龙王亲自斟酌供养。画面取进食前的一刻，器形与色彩为示意。',[9]],
    ['两列席座','Guests',[0,1,-.09],[0,2.84,6.35],'菩萨和比丘各依次就座。经文没有在此指定两列的朝向，模型留出中道以便行走。',[9]],
    ['金网珠璎','Pearls',[0,4.365,-2.56],[-.431,2.73,2.027],'大殿以绀琉璃和紫磨金交饰，幢幡、宝珠、璎珞与栏楯环绕，众色花如雪飘散。',[9]],
  ],
  24:[
    ['四彩莲华','Lotuses',[.1,.38,1.3],[.3,2.12,6.43],'青、黄、赤、白四种莲华，各放同色光。池底的金沙和四边阶道依《阿弥陀经》表现。',[10]],
    ['白鹤与宝树','Cranes',[4.71,.925,5.82],[1.736,1.567,7.787],'《阿弥陀经》列举白鹤等鸟，并说明是佛为宣说法音而化现。树枝间的珠网另参《观经》第四观。',[10,14]],
    ['三尊华座','Three seats',[0,2,-7.07],[0,2.52,.56],'《观经》第八观中，中央宝像两旁各有一座大莲华，观世音、大势至分坐两侧。这里只示座位关系。',[14]],
  ],
  25:[
    ['二佛分座','Shared seat',[0,5.52,0],[.37,5.36,5.66],'取塔门已开、多宝如来分半座给释迦牟尼佛之后。两佛同坐一座，四众得以在空中瞻礼。',[11]],
    ['金绳八道','Eight paths',[0,.08,0],[.18,2.969,4.07],'变净佛土时，琉璃地以金绳分界八道，宝树下设座。这里只示意八个方向，未画尽来集诸佛。',[11]],
  ],
  28:[
    ['三阶之次','Procession',[0,2.31,3.65],[.16,4.13,-4.35],'面向行列看，佛在中阶。菩萨走在队伍右边，声闻在左边。经文列出三种宝材，未指定哪一种居中。',[9]],
    ['宝盖与天华','Parasols',[1.63,3.08,3.27],[-2.937,3.138,7.11],'帝释在前引导，梵天在空中持盖，诸天散华。经文说海水隐而不现，这一幕不作水下光效。',[9]],
  ],
  29:[
    ['七头会处','Assembly',[0,2.28,1.36],[-1.323,2.42,6.69],'「七头」是集会处的名称。绀青琉璃地上有一宝柱，柱下安置鞞摩质多罗阿修罗王座。',[16]],
    ['七重城壁','Seven walls',[0,2.63,-12],[9.6,15.14,-22.583],'设摩婆帝宫城有七重城壁，四面开门。保留七重与四向，门数、墙高及间距按近景视野压缩。',[16]],
  ],
  30:[
    ['宝柱与帝座','Throne',[0,2.27,1.38],[1.68,2.05,6.46],'《起世经》将善法堂置于善见城内，堂中一柱，柱下为帝释设座。此景依该经单独展开。',[15]],
    ['四王入会','Four kings',[0,.748,0],[.17,20.346,2.67],'《典尊经》说四王各当方位向内而坐。东王向西，南王向北，西王向东，北王向南。四王另坐于两列小天王外。',[18,15]],
    ['梵童子','Brahmā as a youth',[-3.76,5.681,2.63],[.34,5.88,5.897],'般遮翼讲述会中先有异光，大梵王现童子形，头有五髻，在天众上方空中而坐。',[18]],
    ['左右十六座','Thirty-two',[0,.41,.42],[1.68,14.71,7.635],'左右各十六小天王座。各侧排成两列，每列八席，方便近看。经中说诸天聚此审议法义。',[15]],
  ],
};

guides[0].push(
  ['四方六城','Six cities',[0,1.4,0],[.1,49,14.21],'东为贤上，南为善见，西为周罗善见。北方毗沙门王有可畏、天敬、众归三城。远景排列与城楼样式为示意。',[12]],
  ['北方三城','Northern cities',[0,1.6,-16.4],[.13,10.38,-3.6],'从多闻天王殿上方看北方三城。经中还写众归城北有园林。北方三城仅供眺望。',[12]]);
guides[1].push(['真金地','Gold ground',[3.98,.067,6.26],[2.49,2.76,7.867],'《俱舍论》卷十一写善见城以真金为地，触感柔软，随足高下。此处表现地色与杂宝边饰，步行面仍为平地。',[1]]);
for(const [j,dir,en,park,pair] of [
  [0,'南','South','画乐','昼、善昼'],[1,'东','East','麤涩','贤、善贤'],
  [2,'北','North','大喜','喜、大喜'],[3,'西','West','杂','善见、顺善见']]){
  const a=j*Math.PI/2, pt=(x,y,z)=>[x*Math.cos(a)+z*Math.sin(a),y,z*Math.cos(a)-x*Math.sin(a)];
  guides[1].push([dir+' · '+park+'园',en+' garden',pt(7.19,.71,18.9),pt(7.4,2.39,14.73),
    '《长阿含经》卷二十记'+park+'园中有两座石垛，名为'+pair+'，柔软如天衣。园名和石名另有异译。模型缩小尺度，并将石垛移至御道一侧。',[12,15]]);
}
guides[3].push(['幢上如意珠','Wish jewels',[-3.676,3.21,5.416],[-1.239,2.38,8.83],'《上生经》列五大神。这里取第四位喜乐雨如意珠、珠住幢幡上。冠服和珠形为示意。',[6]]);
guides[4].push(['声与香 · 自化','Scent',[.01,2.22,3.819],[1.878,2.369,5.345],'卷三十九比较六天，化乐天一段提到言语、闻声与闻香。以细线标示香气，在同一天人身前显现。花形与颜色为示意。',[23,1]]);
guides[5].push(
  ['金刚藏入定','Vajragarbha',[-1.096,1.548,-4.127],[.437,1.913,-2.084],'《十地品》记金刚藏菩萨承佛神力入定。取结跏静坐的一刻，服色和坐次未见于本段。',[20]],
  ['声与香 · 他化','Shared scent',[.04,2.155,3.93],[1.63,2.193,5.522],'卷三十九并论化乐与他化自在的闻声、闻香。这里把香气随花阁送到外圈，指示受用从何而来。法会另在后殿。',[23,1]]);
guides[23].push(['师子座层褥','Silk bedding',[.83,.872,-2.7],[1.681,1.553,-.61],'殿上主座铺天缯作褥，经文的四百八十里指座高。这里在座前露出层叠织物的边缘，颜色和层数作了简化。',[9]]);
guides[24].push(['孔雀与鹦鹉','Birds',[-3.97,.85,6.84],[-1.904,1.12,8.94],'经中说白鹤、孔雀、鹦鹉等出和雅音，令听者念佛、念法、念僧。鸟羽纹样和开屏姿态为造景选择。',[10]]);
guides[25].push(['宝网悬铃','Net of bells',[5.81,3.617,5.81],[2.44,3.422,5.27],'变净佛土一段先写金绳分界八道，又写网幔覆上、悬诸宝铃。此处把宝网悬在树间，方便从下面看铃舌。',[11]]);
guides[28].push(['龙后散璎','Dragon queens',[1.83,4.816,2.56],[-.588,4.359,3.89],'龙后在虚空中现半身，手执珠璎垂散佛上。此处取垂下珠串的一刻，衣冠和珠串的长度为示意。',[9]]);
for(const i of [29,30]){
  guides[i].push(['琉璃地与铃网','Lapis and bells',[4.83,1.39,9.28],[3.54,1.78,6.06],
    (i===29?'七头会处用绀青琉璃，外围有金银铃网。':'善法堂用青琉璃，外围有铃网。')+'经文说地柔软细滑，堂外有七重多罗行树。网纹压缩成七层，地面只表现色泽。',[i===29?16:15]]);
}
guides[31]=[
  ['莲鬘彩衣','Lotus wreath',[1.21,1.814,2.951],[.41,1.821,1.35],'天女从林中来，以莲华鬘庄严头部，穿种种色衣，围绕天子。近看额前的莲瓣和耳饰。',[22]],
  ['枝间宝铃','Branch bells',[3.32,3.73,7.99],[2.646,2.52,4.264],'经中说树枝具足宝铃，林中有鸟出妙声。宝铃沿每株树的枝梢垂下，树种与鸟种未作指定。',[22]],
  ['金地与银色地','Ground colors',[5.77,.24,.62],[3.668,6.41,4.827],'此地有如火中真金的地色，另有如银玻璃色的地段。这里把银色地放在两侧莲池边，分界的位置随造景安排。',[22]],
  ['围绕与乐具','Musicians',[2.952,1.367,1.224],[1.119,1.566,.36],'段中有歌咏与乐具，未列具体器名。小鼓和铜钹仅示手持乐具的姿态。场景未配乐。',[22]],
];

// These views depict the words of the sources through light and composition.
// The decorative architecture is never used as evidence for a physical layout.
const forms=[
  ['梵侣同住','Companions','《楞严经》说离欲而为梵侣，画面取同处相伴之意。初禅三类的座次与高差为示意。'],
  ['梵行律仪','Conduct','经中从乐于随顺律仪说梵辅。取相向而立的群像，表现共同遵行。'],
  ['大梵高座','Brahmā','《俱舍论》卷八还记另一种说法，大梵住在梵辅天内的高台阁。这里用升高的台座提示这一差别。',[0,2]],
  ['寂湛生光','First light','依《楞严经》对少光天的描述，光从身边微微显现。明暗变化仅用于观览。'],
  ['琉璃映照','Reflections','以多重光轮之间的映照表现光明相续、照耀十方，取琉璃澄明之意。'],
  ['乘空而行','In the air','《起世经》叙述世界复成时，光音天众以喜悦为食，自身发光，乘空而行。此处取天众离地、身旁现光。',[2,8,7]],
  ['圆光成音','Radiance','此景以同心波纹表现圆光成音。经文以此说明少净天，画面没有为它设定乐曲。'],
  ['身心轻安','Ease','经中以清净延展无际、身心轻安说明无量净天。远近台阁间的空阔是画面取意。'],
  ['圆净','Purity','《楞严经》从世界与身心都臻圆净说遍净天，画面以同色的光连接近处和远处。'],
  ['第四静虑','Fourth absorption','卷八把无云天列在第四静虑之首。卷十一所载身量在此处由前数加倍后再减三。天幕为造型选择。',[0,1]],
  ['舍离苦乐','Equanimity','《楞严经》以苦乐俱舍、净福性生说明福生天。平稳的光色用来表现舍心。'],
  ['两种分途','Two paths','《楞严经》在福爱天后叙述两条途径。以净光、福德圆明而住的是广果天，另一支为无想天。'],
  ['无争','Concord','五不还天之一。以相向而立的天众表现苦乐两灭、不再交争。'],
  ['无热恼','Stillness','五不还天之一。《楞严经》从研交无地立名。冷色光没有作为经文记载的实景。'],
  ['精见无碍','Clarity','依《楞严经》所述精见现前、陶铸无碍。两部经论对善现与善见的排列不同。',[0,2]],
  ['十方圆澄','Clear sight','以澄澈的远景表现经文所说十方圆澄、垢尘尽沉。此处减去空中浮尘。'],
  ['色的边际','Limit of form','经中以色性穷尽、进入无边际说明色究竟。画面把最后一重光轮向外展开。'],
];
forms.forEach(([zh,en,note,refs],n)=>{
  const id=n+6, k=1.05+n*.086, y=n<3?.84+n*.58+1.12*k:.09+1.726*k;
  const z=n<3?-3.55:-2;
  guides[id]=[[zh,en,[0,y,z],[2.58*k,y+.326*k,z+5.283*k],note,refs||[2]]];
});
guides[26]=[['舍心圆融','Equanimity',[0,2.91,-1],[3,3.72,8.26],'福爱天列在福生之后。这里以光环交融表现舍心圆融，光环的数量取决于构图。',[2]]];
guides[27]=[['心虑止息','Stillness',[0,2.91,-1],[3,3.72,8.26],'《楞严经》把无想与广果分作两路。这里停下天众和微光的动画，示意心虑止息。',[2]]];

// Drag anywhere to look. Tap on the ground or hold a direction on the touch pad.
export function walkingControls(canvas,camera,held,on) {
  let walk=null, look=null, target=null, yaw=0, pitch=0, elapsed=0, last=0;
  const clear=()=>{look=null;target=null;held.clear();};
  on(window,'blur',clear);
  on(document,'visibilitychange',clear);
  function enable(id,layout,entry) {
    clear();
    walk=walkingArea(id,layout,entry);
    yaw=entry?.yaw||0; pitch=id===25?.423:id===28?-.293:id===24?-.17:.068;
    elapsed=last=0;
  }
  function press(k) {
    if (!walk||held.has(k))return;
    // Keep taps shorter than one rendered frame responsive.
    const f=Number(k==='w')-Number(k==='s'),r=Number(k==='d')-Number(k==='a');
    target=null;
    walk.move((r*Math.cos(yaw)-f*Math.sin(yaw))*.094,(-f*Math.cos(yaw)-r*Math.sin(yaw))*.094);
    held.add(k);
  }
  function frame(t) {
    const dt=last?Math.min(.105,(t-last)*.001):0;
    last=t;
    const pos=walk.pos, x0=pos.x,z0=pos.z;
    const f=held.has('w')-held.has('s'), r=held.has('d')-held.has('a');
    const speed=2.78*dt;
    if(f||r){
      target=null;
      const k=speed/Math.hypot(f,r);
      walk.move((r*Math.cos(yaw)-f*Math.sin(yaw))*k,(-f*Math.cos(yaw)-r*Math.sin(yaw))*k);
    } else if(target){
      const dx=target.x-x0,dz=target.z-z0;
      const dist=Math.hypot(dx,dz);
      if(dist<.05) target=null;
      else {
        const k=Math.min(1,speed/dist);
        walk.move(dx*k,dz*k);
        if(dt && x0===pos.x && z0===pos.z) target=null;
      }
    }
    elapsed+=Math.hypot(pos.x-x0,pos.z-z0);
    const y=walk.ground+1.585+.024*Math.sin(elapsed*6.3);
    camera.position.set(pos.x,y,pos.z);
    camera.lookAt(pos.x-Math.sin(yaw)*Math.cos(pitch),y+Math.sin(pitch),pos.z-Math.cos(yaw)*Math.cos(pitch));
  }
  function down(e) {
    look={id:e.pointerId,x:e.clientX,y:e.clientY,moved:0};
    target=null;
  }
  function pan(e) {
    if(look?.id!==e.pointerId) return;
    const dx=e.clientX-look.x,dy=e.clientY-look.y;
    yaw-=dx*.005;
    pitch=Math.max(-1.37,Math.min(1.41,pitch-dy*.004));
    look.moved+=Math.hypot(dx,dy);
    look.x=e.clientX;look.y=e.clientY;
  }
  on(canvas,'pointerup',e=>{
    if(!walk||look?.id!==e.pointerId||look.moved>7)return;
    const b=canvas.getBoundingClientRect();
    const v=camera.position.clone().set((e.clientX-b.left)/b.width*2-1,1-(e.clientY-b.top)/b.height*2,.5);
    v.unproject(camera).sub(camera.position).normalize();
    if(v.y>=-.015)return;
    const d=Math.min(19,1.585/-v.y);
    target={x:camera.position.x+v.x*d,z:camera.position.z+v.z*d};
  });
  return {enable,frame,press,down,pan,stop(){walk=null;clear();},get active(){return !!walk;},
    get position(){return walk?{...walk.pos}:null;}};
}
