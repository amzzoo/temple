// 山坡的背光面少接收地面反光，长视线上的空气多散射蓝光。
// 仅处理两寺原有的外围地形。颜色、视程和游戏内的高度分界是画面设计。
export function ridgeLight(shader, point, sun, plateau) {
  const light = 'vec3(' + sun.toArray().map(v => v.toFixed(5)).join(',') + ')';
  const mask = plateau
    ? 'smoothstep(80.,108.,length(p.xz))*smoothstep(5.,24.,p.y)'
    : 'smoothstep(65.,94.,max(p.x,abs(p.z)))*smoothstep(10.,30.,p.y)';
  shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
  {
    vec3 p = ${point};
    float mountain = ${mask};
    if (mountain > 0.) {
      vec3 N = inverseTransformDirection(normalize(vNormal),viewMatrix);
      float sunward = smoothstep(-.16,.74,dot(N,${light}));
      vec3 shaded = ${plateau ? 'vec3(.19,.26,.42)' : 'vec3(.21,.39,.41)'};
      vec3 sunny = ${plateau ? 'vec3(.89,.76,.62)' : 'vec3(.74,.92,.73)'};
      vec3 slope = outgoingLight * mix(shaded,sunny,sunward);
      float distanceToEye = length(cameraPosition-p);
      float opticalDepth = max(distanceToEye-65.,0.) * ${plateau ? '.0012' : '.0032'};
      opticalDepth *= mix(1.25,.45,smoothstep(18.,70.,p.y));
      vec3 air = vec3(.21,.34,.52);
      outgoingLight = mix(outgoingLight, mix(air,slope,exp(-opticalDepth)),mountain);
    }
  }
  #include <opaque_fragment>`);
}
