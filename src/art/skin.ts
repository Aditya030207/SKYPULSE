import * as T from "three";

// Real-time approximation of subsurface scattering. Broaden the red
// diffuse lobe around the terminator and scatter backlight through thin
// parts of the face. Use the same lights and visibility as Three's BRDF.
export function scatter(material: T.MeshStandardMaterial) {
  material.roughness = 0.69;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      "varying vec3 tissue;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\ntissue=position;",
      );
    const lights = T.ShaderChunk.lights_fragment_begin.replaceAll(
      "RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );",
      `$&
     {
       float nl=dot(geometryNormal,directLight.direction);
       vec3 wrap=vec3(.39,.17,.09);
       vec3 scatter=max(vec3(0.),(nl+wrap)/(1.+wrap)-max(nl,0.));
       float thickness=smoothstep(.053,.083,abs(tissue.x))*(1.-smoothstep(.101,.17,tissue.y));
       float through=pow(max(0.,dot(geometryViewDir,-directLight.direction)),4.);
       vec3 transmit=vec3(.91,.25,.13)*through*thickness*max(0.,-nl);
       reflectedLight.directDiffuse+=RECIPROCAL_PI*directLight.color*diffuseColor.rgb*(scatter*.69+transmit);
     }`,
    );
    shader.fragmentShader =
      "varying vec3 tissue;\n" +
      shader.fragmentShader
        .replace("#include <lights_fragment_begin>", lights)
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        vec2 uvSkin=vec2(abs(tissue.x),tissue.y);
        vec2 cheek=(uvSkin-vec2(.047,.084))/vec2(.024,.015);
        vec2 eye=(uvSkin-vec2(.034,.114))/vec2(.029,.014);
        vec2 jaw=(uvSkin-vec2(.01,.029))/vec2(.057,.024);
        float face=(1.-smoothstep(-.081,-.052,tissue.z));
        vec3 tone=vec3(1.);
        tone+=vec3(.11,-.18,-.13)*exp(-dot(cheek,cheek));
        tone-=vec3(.22,.29,.23)*exp(-dot(eye,eye));
        tone-=vec3(.078,.068,.043)*exp(-dot(jaw,jaw));
        float speck=fract(sin(dot(floor(tissue.xy*1310.),vec2(18.43,6.723)))*6482.);
        tone+=.048*(speck-.5)*(1.-smoothstep(.0006,.002,length(fwidth(tissue))));
        diffuseColor.rgb*=mix(vec3(1.),tone,face);
      `,
        );
  };
}

export function cornea(material: T.MeshStandardMaterial, sky?: T.Texture) {
  material.metalness = 0;
  material.roughness = material.name === "iris" ? 0.135 : 0.32;
  if (material.name === "whites") material.color.multiplyScalar(0.6);
  if (sky) {
    material.envMap = sky;
    material.envMapIntensity = material.name === "iris" ? 1.36 : 0.41;
  }
  material.onBeforeCompile = (shader) => {
    // Rounded optical normals over the inset, almond-shaped geometry.
    shader.vertexShader =
      "varying vec3 ocular;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      vec3 centre=vec3(sign(position.x)*.032,.11,-.073);
      ocular=normalMatrix*normalize(position-centre);`,
      );
    shader.fragmentShader =
      "varying vec3 ocular;\n" +
      shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
      normal=normalize(ocular);`,
      );
  };
}

// Sculpt two expression targets from the Blender face in head-local metres.
// Keep the tear duct and the outside corner pinned as the upper lid closes.
export function expression(mesh: T.Mesh, material: string) {
  if (
    ![
      "whites",
      "iris",
      "catchlight",
      "brow",
      "lashes",
      "lip",
      "skin",
      "shadow",
    ].includes(material)
  )
    return false;
  const g = mesh.geometry,
    p = g.getAttribute("position");
  const closed = p.clone(),
    smile = p.clone();
  for (let i = 0; i < p.count; i++) {
    const x = Math.abs(p.getX(i)),
      y = p.getY(i),
      z = p.getZ(i);
    if (z > -0.066) continue;
    const t = T.MathUtils.clamp((x - 0.011) / 0.043, 0, 1);
    const crease = 0.106 + 0.006 * t - 0.005 * Math.sin(t * Math.PI);
    if (
      ["whites", "iris", "catchlight", "lashes", "brow"].includes(material) &&
      y < 0.12
    ) {
      closed.setY(
        i,
        crease + (y - crease) * (material === "lashes" ? 0.2 : 0.018),
      );
      if (material !== "lashes") closed.setZ(i, z + 0.002);
    }
    if (material === "brow" && y > 0.12)
      smile.setY(
        i,
        y + (p.getX(i) > 0 ? 0.001 : 0.003) * Math.sin(t * Math.PI),
      );
    if (y < 0.061 && y > 0.022 && x < 0.039) {
      const d = Math.exp(
        -(((x - 0.023) / 0.011) ** 2 + ((y - 0.043) / 0.011) ** 2),
      );
      smile.setY(i, y + 0.0044 * d);
      smile.setX(i, p.getX(i) + Math.sign(p.getX(i)) * 0.002 * d);
    }
  }
  g.morphAttributes.position = [closed, smile];
  mesh.updateMorphTargets();
  return true;
}
