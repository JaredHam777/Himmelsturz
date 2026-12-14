import * as T from 'three'
import {alpineAtmosphere} from './storm.js'
import {snowShader} from './snow.js'

const size=2048, spacing=16, period=size*spacing, tileWidth=2048
const count=size*size

// Derive the material normals at the full DEM resolution, even on the more
// sparsely tessellated distant slopes. Alpha holds baked sun visibility.
export function decodePass(buffer){
  if(buffer.byteLength!==count*3)throw Error('Invalid alpine elevation data')
  const h=new Int16Array(buffer,0,count), light=new Uint8Array(buffer,count*2)
  const surface=new Uint8Array(count*4)
  for(let row=0;row<count;row+=size){
    for(let i=row+1;i<row+size;i++)h[i]+=h[i-1]
  }
  const mask=count-1
  for(let i=0;i<count;i++){
    const dx=(h[(i-1)&mask]-h[(i+1)&mask])/(spacing*4)
    const dz=(h[(i-size)&mask]-h[(i+size)&mask])/(spacing*4)
    const scale=127/Math.sqrt(1+dx*dx+dz*dz)
    surface[4*i]=Math.round(128+dx*scale)
    surface[4*i+1]=Math.round(128+dz*scale)
    surface[4*i+2]=(light[i]>>4)*17
    surface[4*i+3]=(light[i]&15)*17
  }
  return {h,surface}
}

const vertexShader=`
  varying vec3 summit;
  void main(){
    summit=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(summit,1.);
    // Reserve the depth range behind the airship for distant ridges.
    gl_Position.z=.99999*gl_Position.w-.24;
  }
`

const fragmentShader=alpineAtmosphere+snowShader+`
  varying vec3 summit;
  uniform sampler2D mountainFaces;
  void main(){
    vec3 sight=summit-cameraPosition;
    float distanceToEye=length(sight);
    vec3 ray=sight/distanceToEye;
    if(distanceToEye>14500.||summit.y< -680.)discard;
    vec3 p=summit;
    p.xz=mapPosition(summit.xz);
    vec4 surface=texture2D(mountainFaces,p.xz/32768.+.5+.5/2048.);
    vec2 slope=(surface.rg*255.-128.)/127.;
    vec3 normal=normalize(vec3(slope.x,sqrt(max(.002,1.-dot(slope,slope))),slope.y));
    vec3 c=alpineSurface(p,normal,surface.b,surface.a);
    c*=vec3(.63,.76,.93)+lightning*vec3(.75,.91,1.15);
    vec3 haze=alpineHaze(ray);
    float mist=1.-exp(-pow(distanceToEye*.000138,1.84));
    c=mix(c,haze,mist);
    float top=alpineCloudDepth(summit);
    c=mix(c,haze,1.-smoothstep(top-55.,top+170.,summit.y));
    c=mix(c,haze,smoothstep(9000.,14500.,distanceToEye));
    c=cloudSea(ray,c,distanceToEye);
    vec4 fog=cloudFog(ray,360.,8);
    gl_FragColor=vec4(mix(c,fog.rgb,fog.a*(.44+.56*smoothstep(.38,.94,fog.a))),1.);
    #include <colorspace_fragment>
  }
`

// Each tile shares its last sample with its neighbour.
function mountainTile(h,x0,z0){
  // Keep the entire circuit at full resolution and thin the distant rim.
  const fineX=6144,fineZ=8192
  const fine=Math.abs(x0+tileWidth/2-period/2)<fineX&&Math.abs(z0+tileWidth/2-period/2)<fineZ
  const pitch=fine?spacing:spacing*2
  const cells=tileWidth/pitch, row=cells+1
  const xyz=new Float32Array(row*row*3), indices=[]
  for(let j=0;j<=cells;j++)for(let i=0;i<=cells;i++){
    const x=x0+i*pitch,z=z0+j*pitch,k=j*row+i
    const sample=((z/spacing)%size)*size+(x/spacing)%size
    let height=h[sample]*.5
    // Odd edge vertices follow the coarse neighbour exactly.
    if(fine&&Math.abs(x-period/2)===fineX&&j%2)
      height=(h[sample-size]+h[(sample+size)%count])*.25
    if(fine&&Math.abs(z-period/2)===fineZ&&i%2)
      height=(h[sample-1]+h[sample+1])*.25
    xyz[3*k]=x-period/2
    xyz[3*k+1]=height
    xyz[3*k+2]=z-period/2
    if(!i||!j)continue
    const a=k-row-1,b=k-row,c=k-1
    if(Math.max(height,xyz[3*a+1],xyz[3*b+1],xyz[3*c+1])< -680)continue
    // Split along the contour to avoid artificial diagonal grooves.
    if(Math.abs(xyz[3*a+1]-height)<Math.abs(xyz[3*b+1]-xyz[3*c+1]))
      indices.push(a,c,k,a,k,b)
    else indices.push(a,c,b,b,c,k)
  }
  if(!indices.length)return
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(xyz,3))
  geometry.setIndex(indices)
  geometry.computeBoundingSphere()
  return geometry
}

export async function buildTerrain(scene,weather){
  const response=await fetch(import.meta.env.BASE_URL+'pennine.bin?circuit=1')
  if(!response.ok)throw Error('Could not load alpine terrain: '+response.status)
  const data=response.body.pipeThrough(new DecompressionStream('deflate'))
  const {h,surface}=decodePass(await new Response(data).arrayBuffer())
  const faces=new T.DataTexture(surface,size,size)
  faces.wrapS=faces.wrapT=T.RepeatWrapping
  faces.generateMipmaps=true
  faces.minFilter=T.LinearMipmapLinearFilter
  faces.magFilter=T.LinearFilter
  faces.needsUpdate=true
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,toneMapped:false,
    uniforms:{...weather.uniforms,mountainFaces:{value:faces}}})
  const heading=new T.Group(),landscape=new T.Group()
  scene.add(heading)
  heading.add(landscape)
  for(let z=0;z<period;z+=tileWidth){
    for(let x=0;x<period;x+=tileWidth){
      const geometry=mountainTile(h,x,z)
      if(!geometry)continue
      const patch=new T.Mesh(geometry,material)
      patch.renderOrder=5
      landscape.add(patch)
    }
  }
  // The simulation stays in deck coordinates. Translate the chart under
  // the ship first, then turn about the ship so the bow faces local -Z.
  const {flightOrigin,flightBearing}=weather.uniforms
  return ()=>{
    landscape.position.set(-flightOrigin.value.x,0,-flightOrigin.value.y)
    heading.rotation.y=Math.atan2(flightBearing.value.y,flightBearing.value.x)
  }
}
