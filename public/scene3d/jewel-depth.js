// 宝地的透色层（设计）。只用地纹原色、已有的大尺度噪声和观察角。
// 不对纹样求导，细金线在移动时不会因二阶差分多出一道锯齿。
// 反射、发光、足下变化、接触暗仍在各处原来的着色器里单独计算。
export const JEWEL_DEPTH = `
vec3 jewelDepth(vec3 pigment, float facing, float grainValue) {
  // 线性空间的第二层透色。纯白保持白，掠视时过渡回原色，让倒影占主导。
  vec3 tint=clamp(pigment,0.,1.);
  float depth=smoothstep(.035,.32,abs(facing))*(.45+.36*grainValue);
  return pigment*mix(vec3(1.),tint,depth);
}
`;
