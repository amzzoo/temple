// H12 · One normalized ring. Pass the existing tushita-forms module as F.
// Horizontal dimensions scale by row.r, heights by row.h.
export function tier(F, fin, level = 'hero') {
  if (level === 'far') return F.tier(fin, 12, false);
  const hero = level === 'hero', n = 16, N = 32;
  const geom = F.tier(fin, n, true);
  // F.tier appends rails and posts after the roof. Find that seam in
  // unindexed triangles rather than assuming how the cone tips are triangulated.
  const p = geom.getAttribute('position');
  const onRail = i => p.getY(i) <= .481 && p.getY(i) >= .119 &&
    Math.hypot(p.getX(i),p.getZ(i)) >= .947;
  let baseCount = p.count;
  while (baseCount >= 3 && [1,2,3].every(d => onRail(baseCount-d))) baseCount -= 3;
  if (!baseCount || baseCount === p.count || p.getY(baseCount-1)<.69 ||
      Math.abs(p.getY(baseCount)-.344)>.0001) throw Error('Unexpected tier rail layout');
  const m = new F.Form(fin), { GOLD, PEARL, WHITE, LAPIS, METAL, GEM, TINT } = F;
  const tau = Math.PI * 2, { sin, cos } = Math;
  const ice = TINT + GEM;
  const linear = v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
  const color = h => [linear(h >> 16), linear((h >> 8) & 255), linear(h & 255)];
  const gold = color(GOLD), jade = color(0x6b929f), cream = color(PEARL), deep = color(LAPIS);
  function ring(profile, kind = METAL, steps = N) {
    m.lathe(0, 0, 0, profile, steps, kind);
  }
  // Return from a projecting cornice into the recessed wall below.
  ring([[.802,.568,WHITE],[.842,.584,GOLD],[.842,.594,GOLD],[.892,.601,PEARL],[.892,.611,GOLD]], METAL, n);
  ring([[.995,.065,GOLD],[1.001,.071,PEARL],[1.001,.083,PEARL],[.992,.09,GOLD]]);
  ring([[1.031,.662,GOLD],[1.035,.666,PEARL],[1.035,.679,PEARL],[1.03,.682,GOLD]]);
  {
    // Close the balcony deck between the old base lip and the hall.
    ring([[.94,.129,PEARL],[.8,.129,WHITE]],ice,N);
    ring([[.864,.131,LAPIS],[.858,.131,LAPIS]],GEM,n);
    ring([[.93,.019,PEARL],[.927,.012,GOLD],[.911,.012,GOLD],[.904,.021,PEARL]]);
    ring([[.798,.022,PEARL],[.79,.012,GOLD],[.778,.012,GOLD],[.775,.02,GOLD]]);
  }
  function frame(a, radius) {
    const x=cos(a), z=sin(a);
    const P=(u,y,d=0)=>[x*(radius+d)-z*u,y,z*(radius+d)+x*u];
    // Front, back, left, right, top and bottom of one radial member.
    function bar(u,y,w,h,d,t,col,kind=METAL) {
      const l=u-w/2,r=u+w/2,b=y-h/2,e=y+h/2;
      const [A,B,C,D]=[P(l,b,d),P(l,e,d),P(r,e,d),P(r,b,d)];
      const [E,H,G,J]=[P(l,b,d-t),P(l,e,d-t),P(r,e,d-t),P(r,b,d-t)];
      for(const [a,b,c,f] of [[A,B,C,D],[J,G,H,E],[E,H,B,A],[D,C,G,J],[B,H,G,C],[E,A,D,J]])
        m.quad(a,b,c,f,col,col,kind);
    }
    return {P,bar};
  }
  for(let i=0;i<n;i++){
    const a=(i+.5)*tau/n, ap=.80*cos(Math.PI/n)+.006;
    const {bar,P}=frame(a,ap);
    // Window moulding follows the same springing line as the old amber glazing.
    const steps=hero?24:8, span=.40*sin(Math.PI/n);
    let prev;
    for(let j=0;j<=steps;j++){
      const t=j*Math.PI/steps;
      const v=(w,h,d)=>P((span+w)*cos(t),.42+(.14+h)*sin(t),d);
      const row=hero?[v(-.003,-.006,-.008),v(-.003,-.006,.005),v(0,.004,.006),v(.004,.022,.005),v(.006,.024,-.006)]:
        [v(-.003,-.006,.01),v(.006,.024,.01)];
      if(prev)for(let k=1;k<row.length;k++){
        const col=k===3?cream:gold;
        m.quad(prev[k-1],prev[k],row[k],row[k-1],col,col,METAL)
      }
      prev=row
    }
    bar(0,.153,.174,.021,.018,.028,gold);
    for(const s of [-1,1]){
      bar(s*(span+.0015),.288,.009,.264,.012,.015,gold);
      const x=s*.103;
      bar(x,.363,.018,.46,.029,.031,cream,ice);
      for(const y of [.164,.541])bar(x,y,.029,.035,.035,.04,gold);
      if(hero){
        for(const y of [.198,.507])bar(x,y,.021,.014,.031,.031,jade,GEM);
        bar(x,.575,.041,.035,.051,.064,cream,ice);
        bar(s*.039,.346,.002,.385,.003,.004,gold);
        for(const u of [.122,.144])bar(s*u,.364,.003,.438,.032,.006,gold);
        for(let k=0;k<5;k++)bar(s*.133,.194+.084*k,.021,.012,.033,.008,jade,GEM);
      }
    }
    if(hero){
      bar(0,.354,.002,.403,.003,.004,gold);
      bar(0,.419,.154,.012,.007,.006,gold);
      for(let k=-4;k<=4;k++){
        const x=k*.029;
        bar(x,.583,.005,.061,.093,.104,deep,GEM);
        bar(x,.603,.009,.018,.133,.091,gold);
        bar(x,.619,.013,.016,.167,.076,cream,ice);
      }
    }
  }
  for(let i=0;i<N;i++){
    const a=i*tau/N;
    const {bar,P}=frame(a,.965);
    const px=.965*cos(a),pz=.965*sin(a);
    m.lathe(px,0,pz,[[.005,.129,WHITE],[.004,.193,WHITE],[.003,.374,WHITE],[.004,.395,WHITE]],hero?8:4,ice);
    m.lathe(px,.389,pz,[[.003,0,GOLD],[.005,.017,GOLD],[.005,.026,PEARL],[.003,.029,PEARL]],hero?8:4,METAL);
    m.lathe(px,.415,pz,[[.002,0,PEARL],[.003,.016,WHITE],[.003,.033,WHITE],[.002,.05,WHITE],[0,.065,WHITE]],hero?10:4,GEM);
    bar(0,.16,.012,.057,.006,.012,gold);
    const mid=a+Math.PI/N, R=.965*cos(Math.PI/N), span=.965*sin(Math.PI/N);
    const bay=frame(mid,R);
    for(const y of [.238,.36])bay.bar(0,y,2*span,.023,.002,.004,gold);
    if(!hero)continue;
    bar(0,.376,.01,.029,.005,.01,gold);
    // An openwork panel between two balusters, following the chord of the rail.
    for(let j=-3;j<=3;j++){
      const u=j*span/4;
      bay.bar(u,.299,j===0?.003:.0018,.118,.0015,.003,j===0?gold:cream,j===0?METAL:ice);
      if(j%2===0){
        bay.bar(u,.299,.006,.067,.002,.004,gold);
        bay.bar(u,.299,.004,.045,.0025,.005,j===0?deep:jade,GEM);
      }
    }
    for(let j=-4;j<4;j++){
      const u=(j+.5)*span/4;
      for(const s of [-1,1]){
        const x=u+s*span/8;
        for(const f of [-1,1]){
          const q=(x,y)=>bay.P(x,y,.0007);
          m.quad(q(x,.299),q(u,.299+.049*f),q(u,.299+.060*f),q(x,.299+.011*f),gold,gold,METAL);
        }
      }
    }
    // The curved roof uses the same 32 facets as the source tier.
    const section=[[1.029,.70],[.93,.76],[.84,.87],[.78,1]];
    for(let j=1;j<section.length;j++){
      const point=(k,s)=>P(s*.002,Math.min(1,section[k][1]+.004),section[k][0]-.965);
      m.quad(point(j-1,-1),point(j,-1),point(j,1),point(j-1,1),gold,gold,METAL);
    }
    for(let j=-2;j<=2;j++){
      const edge=frame(mid+j*.036,.848);
      edge.bar(0,.017,.004,.006,.061,.111,j===0?gold:cream);
    }
  }
  const extra=m.done();
  for(const key of ['position','normal','color','shine']){
    const dst=geom.getAttribute(key), src=extra.getAttribute(key);
    const base=dst.array.subarray(0,baseCount*dst.itemSize);
    const data=new Float32Array(base.length+src.array.length);
    data.set(base);data.set(src.array,base.length);
    geom.setAttribute(key,new dst.constructor(data,dst.itemSize));
  }
  extra.dispose();geom.computeBoundingSphere();
  return geom
}
