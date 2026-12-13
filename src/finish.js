import * as T from 'three'

// A tileable, seeded patina in world coordinates keeps the grain at the
// same scale on long beams, small fasteners and the Blender assembly.
export function foundryFinish(){
  let seed=743
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const N=1024, field=new Float32Array(N*N)
  for(let n=4;n<=N;n*=2){
    const cells=Float32Array.from({length:n*n},rand)
    const sample=(x,y)=>cells[(x%n)+(y%n)*n]
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){
      const a=i*n/N,b=j*n/N,x=Math.floor(a),y=Math.floor(b),u=a-x,v=b-y
      field[j*N+i]+=((1-v)*((1-u)*sample(x,y)+u*sample(x+1,y))+v*((1-u)*sample(x,y+1)+u*sample(x+1,y+1))-.5)
    }
  }
  const pixels=new Uint8Array(N*N*4)
  for(let i=0;i<N*N;i++){
    const gray=Math.min(255,Math.max(0,128+field[i]*54+(rand()-.5)*72))
    pixels.set([gray,gray,gray,255],4*i)
  }
  const grime=new T.DataTexture(pixels,N,N)
  grime.wrapS=grime.wrapT=T.RepeatWrapping
  grime.generateMipmaps=true
  grime.minFilter=T.LinearMipMapLinearFilter
  grime.magFilter=T.LinearFilter
  grime.anisotropy=8
  grime.needsUpdate=true
  // Avoid evaluating the direct lighting BRDF when a point light is
  // behind the surface or beyond its finite range.
  const lights=T.ShaderChunk.lights_fragment_begin.replace(
    /(getPointLightInfo\([\s\S]*?)(RE_Direct\( directLight,[^;]+;)/,
    '$1if(directLight.visible && dot(geometryNormal,directLight.direction)>0.0){$2}'
  )
  return mat=>{
    mat.onBeforeCompile=shader=>{
      shader.uniforms.patina={value:grime}
      shader.vertexShader='varying vec3 hallPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 hallVertex=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          hallVertex=instanceMatrix*hallVertex;
        #endif
        hallPos=(modelMatrix*hallVertex).xyz;`)
      shader.fragmentShader='varying vec3 hallPos; uniform sampler2D patina;\n'+shader.fragmentShader
        .replace('#include <color_fragment>',`
          #include <color_fragment>
          vec2 projected=vec2(hallPos.x+.54*hallPos.z,hallPos.y-.71*hallPos.z);
          vec2 grain=vec2(hallPos.x-.73*hallPos.z,hallPos.y+.45*hallPos.z);
          float grit=texture2D(patina,projected*.31).r*.63+texture2D(patina,grain*.81).r*.37;
          float stain=texture2D(patina,projected*vec2(.19,.035)).r;
          diffuseColor.rgb*=.22+grit*.89+stain*.31;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.039,.021),smoothstep(.68,.95,grit*.65+stain*.35)*.8);`)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+(grit-.55)*.54,.18,.84);`)
        .replace('#include <lights_fragment_begin>',lights)
        .replace('#include <normal_fragment_maps>',`
          #include <normal_fragment_maps>
          // Dampen surface relief in the distance to avoid sparkling highlights.
          float relief=(grit-.5)*.105*(1.-smoothstep(3.,16.,length(vViewPosition)));
          normal=normalize(normal+relief*vec3(.38,.79,-.46));
        `)
        .replace('#include <fog_fragment>',`
          #include <fog_fragment>
          float haze=smoothstep(-1.,14.,-hallPos.y)*smoothstep(1.,20.,vFogDepth);
          float smoke=texture2D(patina,projected*.024).r;
          float layer=exp(-abs(hallPos.y-2.)*.19)*smoothstep(3.,28.,vFogDepth);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.32,.43,.61),layer*(.08+.19*smoke));
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.22,.34,.51),haze*(.56+.36*smoke));
          gl_FragColor.rgb*=.98+.04*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));`)
    }
    return mat
  }
}

export function catwalkMaterials(){
  const finish=foundryFinish()
  const metal=(color,metalness=.38)=>finish(new T.MeshStandardMaterial({color,metalness,roughness:.36}))
  const steel=metal(0x303745), edge=metal(0x596278), gold=metal(0xe4a63e), black=metal(0x141928)
  const bulb=new T.MeshBasicMaterial({color:0xffe9bb})
  return {finish,metal,steel,edge,gold,black,bulb}
}
