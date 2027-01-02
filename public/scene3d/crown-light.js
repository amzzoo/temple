// 成簇的常绿阔叶。冠层法线代表叶簇朝外的方向，背向太阳的一侧仍能透过一部分光。
// 两景只有一盏平行光。沿用 Three 已算过阴影的 directLight，不再采样阴影贴图。
const light = `
#include <lights_fragment_end>
#if NUM_DIR_LIGHTS == 1
{
  float nl = dot(geometryNormal, directLight.direction);
  float back = max(0., -dot(geometryViewDir,directLight.direction));
  float underside = 1.-smoothstep(-.72,.36,dot(geometryNormal,viewMatrix[1].xyz));
  float edge = 1.-smoothstep(.05,.7,nl);
  vec3 tint = vec3(.92,1.,.44);
  // 叶片朝向不齐，掠射也有透光。保留已有叶色与几何遮挡，不改正面日照。
  float through = edge*(.17+.23*max(0.,-nl)+.32*back*back);
  reflectedLight.directDiffuse += directLight.color*RECIPROCAL_PI*diffuseColor.rgb*tint*through;
  // 下部叶簇已有顶点色衰减。仅为背光叶片补入来自天空一侧的散射。
  #if NUM_HEMI_LIGHTS > 0
    vec3 skyLeaf = hemisphereLights[0].skyColor*RECIPROCAL_PI;
    // 同样朝阳的叶片也可能藏在上层枝叶之下。用太阳的实际可见度保留明暗过渡。
    float shaded = 1.-saturate(directLight.color.r/max(.001,directionalLights[0].color.r));
    float scatter = max(edge, shaded)*(.33+1.45*underside);
    reflectedLight.indirectDiffuse += diffuseColor.rgb*vec3(1.,.96,.73)*skyLeaf*scatter;
  #endif
}
#endif
`;

export function crownLight(material) {
  const compile = material.onBeforeCompile, key = material.customProgramCacheKey;
  material.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', light);
  };
  material.customProgramCacheKey = () => key.call(material) + ',crown';
  return material;
}
