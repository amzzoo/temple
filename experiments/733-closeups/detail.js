// 局部坐标随每一片叶、瓣和垫单独变换。按屏幕像素滤除远处密纹。
const leaf=`
  float x=abs(vPattern.x), y=vPattern.y;
  float mid=1.-smoothstep(.012,.06+fwidth(x),x);
  float b=(y-.26*x-.085*x*x)*10.;
  float ribs=1.-smoothstep(.01,.1+fwidth(b),abs(fract(b+.5)-.5));
  float vis=1.-smoothstep(.23,.66,fwidth(b));
  float k=(.78+.26*y+.21*mid-.22*ribs*vis)*(.93+.07*cos(x*12.));
  diffuseColor.rgb*=mix(vec3(1.),vec3(k*.9,k,k*1.04),vPattern.z);
`;
const petal=`
  float x=vPattern.x,y=vPattern.y;
  float band=(x*(1.08-.31*y)+.032*sin(8.*y))*11.;
  float stripe=1.-smoothstep(.014,.108+fwidth(band),abs(fract(band+.5)-.5));
  float k=(.58+.56*y+.13*pow(abs(x),2.))*(1.-.23*stripe*(1.-smoothstep(.21,.64,fwidth(band))));
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*k+vec3(.17,.081,.059)*pow(y,4.),vPattern.z);
`;
const cloth=`
  vec2 p=vPattern.xy;
  float r=length(p),a=atan(p.y,p.x+.00001);
  vec2 w=vec2(p.x+p.y,p.x-p.y)*105.;
  float yarn=(sin(w.x*6.283)*cos(w.y*3.142)+sin(w.y*6.283)*cos(w.x*3.142))*.13;
  float border=1.-smoothstep(.004,.012+fwidth(r),abs(r-.883-.023*sin(a*36.)));
  float line=1.-smoothstep(.003,.011+fwidth(r),abs(r-.937));
  float jacquard=smoothstep(.74,.97,cos(r*52.+.8*cos(12.*a))*cos(12.*a));
  vec3 silk=diffuseColor.rgb*(1.+.14*jacquard+yarn*(1.-smoothstep(.16,.6,length(fwidth(w)))));
  diffuseColor.rgb=mix(diffuseColor.rgb,mix(silk,vec3(.95,.54,.135),.75*max(border,line)),vPattern.z);
`;
export function decorate(material,kind){
  const body={silver:leaf,lotus:petal,silk:cloth}[kind];
  if(!body)return;
  material.customProgramCacheKey=()=> '733-'+kind;
  material.onBeforeCompile=s=>{
    s.vertexShader='attribute vec3 pattern; varying vec3 vPattern;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPattern=pattern;');
    s.fragmentShader='varying vec3 vPattern;\n'+s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n{'+body+'}\n');
  }
}
