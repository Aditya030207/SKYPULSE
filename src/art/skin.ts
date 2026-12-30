import { REALISM_CONFIG as cfg } from "../realism";
import * as T from "three";

// Real-time approximation of subsurface scattering. Broaden the red
// diffuse lobe around the terminator and scatter backlight through thin
// parts of the face. Use the same lights and visibility as Three's BRDF.
export function scatter(material: T.MeshStandardMaterial, beard = false) {
  material.roughness = material.map ? 0.53 : 0.67;
  material.customProgramCacheKey = () => "skin-" + beard + "-" + !!material.map;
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
        float along=clamp((uvSkin.x-.012)/.042,0.,1.);
        vec2 browPoint=vec2(.011+.044*along,${beard ? ".121" : ".123"}+.007*sin(along*3.15)-.0007*along);
        vec2 hairline=(uvSkin-browPoint)/vec2(.003,.0033-.0018*along*along);
        tone*=1.-.67*exp(-dot(hairline,hairline));
        tone-=vec3(.078,.068,.043)*exp(-dot(jaw,jaw));
        float speck=fract(sin(dot(floor(tissue.xy*1310.),vec2(18.43,6.723)))*6482.);
        tone+=.048*(speck-.5)*(1.-smoothstep(.0006,.002,length(fwidth(tissue))));
        float whiskers=${beard ? "1." : "0."}*(1.-smoothstep(.037,.056+uvSkin.x*.45,uvSkin.y));
        float lips=length((uvSkin-vec2(0.,.043))/vec2(.025,.009));
        tone*=1.-whiskers*vec3(.35,.27,.21)*smoothstep(.86,1.43,lips)*(.43+speck);
        // Soft occlusion around the orbital rim, sides of the nose and
        // nasolabial folds. Keep pore detail in head space as the rig turns.
        float lid=length((uvSkin-vec2(.031,.106))/vec2(.016,.01));
        float orbit=length((uvSkin-vec2(.033,.108))/vec2(.025,.018));
        float fold=uvSkin.x-.019-.39*(.071-uvSkin.y);
        float wrinkle=exp(-pow(abs(fold)*450.,2.))*exp(-pow(abs(.053-uvSkin.y)*66.,2.));
        tone*=1.-.18*exp(-pow(3.3*abs(lid-.86),2.))-.084*wrinkle;
        tone-=vec3(.048,.068,.049)*exp(-pow(abs(orbit-.83)*5.,2.))*(1.-smoothstep(.093,.11,uvSkin.y));
        float grain=fract(sin(dot(floor(tissue.xy*414.),vec2(15.24,61.512)))*5271.);
        vec2 fleckArea=(uvSkin-vec2(.038,.084))/vec2(.026,.015);
        float freckles=smoothstep(.923,.997,grain)*exp(-dot(fleckArea,fleckArea));
        tone*=1.-.28*freckles*(1.-smoothstep(.001,.003,length(fwidth(tissue))));
        float beardEdge=smoothstep(.045,.066,uvSkin.x);
        float growth=(1.-smoothstep(.029+.49*uvSkin.x,.048+.53*uvSkin.x,uvSkin.y))*smoothstep(.9,1.45,lips);
        tone*=1.-${beard ? cfg.portrait.beardDensity.toFixed(4) : "0."}*growth*(.55+speck+beardEdge*.25);
        tone*=mix(vec3(1.),vec3(1.03,.81,.84),1.-smoothstep(.45,1.,lips));
        diffuseColor.rgb*=mix(vec3(1.),tone,face);
      `,
        );
  };
}

export function cornea(material: T.MeshStandardMaterial, sky?: T.Texture) {
  material.metalness = 0;
  material.customProgramCacheKey = () => "cornea-" + material.name;
  material.roughness = material.name === "iris" ? 0.17 : 0.32;
  if (material.name === "whites") material.color.set(0xb8a99d);
  if (sky) {
    material.envMap = sky;
    material.envMapIntensity = material.name === "iris" ? 0.39 : 0.22;
  }
  material.onBeforeCompile = (shader) => {
    if (material.name === "iris") {
      shader.vertexShader =
        "varying vec2 polar;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n polar=(vec2(abs(position.x),position.y)-vec2(.031,.1076))/.00635;",
        );
      shader.fragmentShader =
        "varying vec2 polar;\n" +
        shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
        float ring=length(polar);
        float phi=atan(polar.y,polar.x);
        float spoke=sin(phi*41.+2.*sin(83.*phi+ring));
        diffuseColor.rgb*= (.49+.15*spoke)*(.92-.75*smoothstep(.76,1.04,ring))*(1.-.49*polar.y);
        diffuseColor.rgb+=vec3(.17,.07,.011)*(1.-smoothstep(.42,.71,ring));`,
        );
    }
    // Rounded optical normals over the inset, almond-shaped geometry.
    shader.vertexShader =
      "varying vec3 ocular;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
      vec3 centre=vec3(sign(position.x)*.031,.108,-.074);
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
      "complexion",
      "iris",
      "whites",
      "catchlight",
      "pupil",
      "brow",
      "lashes",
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
    if (z > -0.065) continue;
    // Top lid covers the upper edge of the iris even at rest.
    const eyelid = Math.exp(-(((x - 0.031) / 0.014) ** 4));
    if (material === "complexion" || material === "lashes") {
      const shift =
        0.00114 *
        eyelid *
        T.MathUtils.smoothstep(y, 0.105, 0.112) *
        (1 - T.MathUtils.smoothstep(y, 0.114, 0.122));
      p.setY(i, y - shift);
      smile.setY(i, y - shift);
    }
    if (material === "complexion") {
      const cheek = Math.exp(
        -(((x - 0.023) / 0.016) ** 2 + ((y - 0.043) / 0.013) ** 2),
      );
      smile.setY(i, p.getY(i) + 0.0031 * cheek);
      smile.setX(i, p.getX(i) + Math.sign(p.getX(i)) * 0.0014 * cheek);
      const above =
        T.MathUtils.smoothstep(y, 0.104, 0.11) *
        (1 - T.MathUtils.smoothstep(y, 0.112, 0.125));
      const arch = Math.exp(-(((x - 0.031) / 0.013) ** 4));
      closed.setY(i, y - 0.0101 * above * arch);
      closed.setZ(i, z - 0.0014 * above * arch);
    } else if (material === "brow") {
      smile.setY(
        i,
        y +
          (p.getX(i) > 0 ? 0.001 : 0.002) *
            Math.exp(-(((x - 0.026) / 0.018) ** 2)),
      );
    } else if (material === "lashes") {
      closed.setY(i, y - 0.0096 * Math.exp(-(((x - 0.031) / 0.013) ** 4)));
    } else {
      const pupil = material !== "whites";
      if (pupil) {
        p.setX(
          i,
          (p.getX(i) - Math.sign(p.getX(i)) * 0.031) * 1.06 +
            Math.sign(p.getX(i)) * 0.031,
        );
        p.setY(i, y + 0.0006);
        p.setZ(i, z - 0.00024);
        smile.setX(i, p.getX(i));
        smile.setY(i, p.getY(i));
        smile.setZ(i, p.getZ(i));
      }
      closed.setY(i, 0.105 + 0.03 * (y - 0.105));
      closed.setZ(i, z + 0.007);
    }
  }
  g.morphAttributes.position = [closed, smile];
  mesh.updateMorphTargets();
  return true;
}
