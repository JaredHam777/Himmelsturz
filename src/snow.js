// Terrain albedo and lighting in linear RGB. The mesh normals carry the
// broad faces and exposed ridges. These layers add smaller deposits and seams.
export const snowShader = `
  const vec3 alpineSun = vec3(-.6463, .4773, -.5767);

  float alpineGrain(vec3 p, float period) {
    return textureLod(cloudMap, p / period, 0.).r;
  }

  vec3 alpineSurface(vec3 p, vec3 n, float occlusion, float sunLight) {
    // Every texture period divides the travel period, including at the seam.
    float basin = alpineGrain(p, 1024.);
    float drift = alpineGrain(vec3(p.x + .48*p.y, .57*p.y, p.z), 512.);
    float fissure = alpineGrain(vec3(.54*p.x - .34*p.y, p.y, p.z), 128.);

    // Two oblique projections intersect to form fluted buttresses. Use
    // anisotropic scales so that narrow snow chutes run down the faces.
    vec2 wall=vec2(p.x+p.z*.75,p.y+.31*p.x-p.z*.25);
    vec2 crossWall=vec2(p.z-p.x*.64,p.y-.36*p.x+p.z*.125);
    vec2 fractures=texture2D(alpineDetail,wall/vec2(1024.,2048.)+.047*basin).ba-.5;
    vec2 splinters=texture2D(alpineDetail,crossWall/vec2(512.,1024.)+.023*drift).ba-.5;
    vec2 scree=texture2D(alpineDetail,p.xz/512.).ba-.5;
    vec2 chip=fractures+splinters*.57+.25*scree;
    float cliff=1.-smoothstep(.5,.94,n.y);
    vec3 facet=normalize(n+vec3(chip.x,chip.y,chip.y-chip.x*.52)*(.2+cliff*1.38));
    float limit=mix(.74,.52,smoothstep(-570.,670.,p.y));
    float gully=texture2D(alpineDetail,wall/vec2(256.,1024.)+.023*basin).r;
    float retention=mix(n.y,facet.y,.57)+.19*(basin-.5)+.25*(drift-.5)+.54*(gully-.5);
    float cover=smoothstep(limit-.055,limit+.055,retention);
    float metresPerPixel=max(length(dFdx(p)),length(dFdy(p)));
    float filteredFissure=mix(fissure,.5,smoothstep(2.,14.,metresPerPixel));
    float grain=clamp(.52+1.04*chip.x-.86*chip.y+.76*(filteredFissure-.5),0.,1.);
    vec3 rock=mix(vec3(.006,.011,.018),vec3(.19,.22,.28),grain*grain);
    n=normalize(mix(facet,n,.49*cover));
    float powder = smoothstep(.31, .68, .28*basin + .53*drift + .19*filteredFissure);
    vec3 snow = mix(vec3(.37, .47, .62), vec3(.74, .80, .88), powder);
    // Pale cornices and bluer glacial ice where snow collects on a slope.
    float glaze = smoothstep(.63, .81, n.y)*smoothstep(.57, .75, basin);
    snow = mix(snow, vec3(.30, .46, .63), glaze*.25);
    // Narrow lee-side snow runnels and the edge of the late light.
    float fluting=texture2D(alpineDetail,crossWall/vec2(128.,1024.)+.037*drift).a;
    snow*=1.+(fluting-.5)*(.13+.62*cliff);
    float facingSun = max(0., dot(n, alpineSun));
    float sky = mix(.62, 1., clamp(occlusion, 0., 1.));
    vec3 ambient = vec3(.125, .223, .40)*sky*(.68 + .32*max(0., n.y));
    float washedEdge = cover*smoothstep(.38, .65, n.y)*(1.-facingSun);
    vec3 bounce = washedEdge * vec3(.016, .026, .047);
    vec3 direct = sunLight*facingSun*vec3(1.11, 1.13, 1.16);
    return mix(rock, snow, cover)*(ambient+direct) + bounce;
  }
`;
