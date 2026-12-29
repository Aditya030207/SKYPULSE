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
      shader.fragmentShader.replace("#include <lights_fragment_begin>", lights);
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
