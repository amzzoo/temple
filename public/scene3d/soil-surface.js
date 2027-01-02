// 土面颗粒。沿用 ground-tiling 的世界坐标与远处退细节思路。
// 调用处传入本场景已有的粗细噪声，避免重复查贴图。只调土色，不改光影。
export const SOIL_SURFACE = `
vec3 soilSurface(vec3 color, vec2 p, float weight, float coarse, float lump, float grain) {
  float footprint = max(length(dFdx(p)), length(dFdy(p)));
  float mid = 1.-smoothstep(.055,.19,footprint);
  float fine = 1.-smoothstep(.018,.075,footprint);
  float blend = weight*(1.-smoothstep(.20,.48,footprint));
  float pits = smoothstep(.61,.88,grain*.78+lump*.22);
  float ridges = smoothstep(.62,.84,lump*.73+coarse*.27);
  float silt = (coarse-.5)*.22 + (lump-.5)*.34*mid + (grain-.5)*.48*fine;
  float marks = .16*ridges*mid-.52*pits*fine;
  vec3 tint = vec3(.98,.965,.94) + vec3(1.,.93,.74)*silt + marks;
  return color*mix(vec3(1.),tint,blend);
}
`;
