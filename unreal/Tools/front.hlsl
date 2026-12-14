// Ship axes in metres. Follow the actual flight bearing and world offset.
float3 ray = -normalize(ViewRay);
float2 dir = float2(dot(ray.xy, float2(Flight.z,-Flight.w)),dot(ray.xy,Flight.wz));
float2 wind = Flight.xy + float2(0,Seconds*3.4);
float3 cold = float3(.115,.174,.267);
float3 ice = float3(.47,.62,.81);
float3 sun = normalize(float3(.54,.73,.34));
float beam = pow(saturate(dot(float3(dir,ray.z),sun)),5.);
float3 horizon = lerp(float3(.22,.30,.407),float3(.66,.78,.94),beam);
float3 color;
#ifdef TERRAIN_VIEW
    float3 surface = Texture2DSample(Alpine,AlpineSampler,UV).rgb;
    float3 N = normalize(Slope);
    float light = saturate(dot(N,normalize(float3(.45,.65,.6))));
    color = surface*(float3(.41,.57,.82)+light*float3(.89,.95,1.0));
    color = lerp(color,horizon,1-exp(-pow(Travel*.000138,1.86)));
#else
    float Travel=35000.;
    float2 deck=(wind*.33 + dir*1350/max(.072,ray.z+.036))/6700.;
    float4 mass=Texture2DSampleLevel(Field,FieldSampler,deck,0);
    float4 wisp=Texture2DSampleLevel(Field,FieldSampler,deck*3.35+mass.rb*.055,0);
    float bulk=saturate(.12+mass.r*.81+wisp.r*.23);
    float glow=saturate((1.-bulk)*1.38 + (mass.g-.5)*.54 + (wisp.g-.5)*.22);
    float3 sky=lerp(float3(.028,.047,.081),float3(.28,.395,.57),glow*glow);
    sky+=beam*float3(1.14,1.24,1.39)*pow(glow,3.);
    color=lerp(horizon,sky,smoothstep(-.015,.24,ray.z));
#endif
// A depth-limited integration through the inversion. The same shader runs
// against the mountain surface and the sky to keep ridgeline edges continuous.
float down=max(.001,-ray.z);
float start=210./down;
float stop=min(Travel,720./down);
if(start<stop && ray.z<-.01) {
    // Locate the first crown with a coarse traversal and refine its edge.
    // Avoid colouring individual sample planes, which makes stripes at grazing angles.
    float stride=(stop-start)/18.;
    float lod=clamp(log2(max(stride*.018,1.)),0.,3.);
    float lo=start;
    float hi=stop;
    float fog=0.;
    float mean=0.;
    [loop] for(int i=0;i<=18;i++) {
        float d=start+i*stride;
        float2 p=(wind+dir*d)/2650.;
        float4 bank=Texture2DSampleLevel(Field,FieldSampler,p,lod+1.);
        float edge=d*down-454.+(bank.r-.5)*355.;
        float a=smoothstep(-59.,75.,edge)*(1.-exp(-min(stride,Travel-d)*.026));
        mean+=d*a*(1.-fog);
        fog+=a*(1.-fog);
        if(edge>0. && hi==stop) {hi=d;lo=d-stride;}
        if(fog>.999) break;
    }
    [unroll] for(int j=0;j<6;j++) {
        float d=(lo+hi)*.5;
        float h=Texture2DSampleLevel(Field,FieldSampler,(wind+dir*d)/2650.,lod+1.).r;
        if(d*down-454.+(h-.5)*355.>0.) hi=d; else lo=d;
    }
    float depth=lerp(hi,mean/max(.001,fog),smoothstep(45.,135.,stride));
    float2 uv=(wind+dir*depth)/2650.;
    float4 rolls=Texture2DSampleLevel(Field,FieldSampler,uv,lod*.6);
    float4 curls=Texture2DSampleLevel(Field,FieldSampler,uv.yx*4.6+.08*rolls.rb,lod+.4);
    float l=saturate(.49+.39*(rolls.r-.5)+.82*(rolls.g-.5)+.32*(curls.g-.5)+.23*(curls.r-.5));
    float3 cloud=lerp(cold*.75,ice,l*l+.13*beam);
    cloud=lerp(cloud,horizon,1.-exp(-depth*.000165));
    color=lerp(color,cloud,saturate(fog)*smoothstep(.02,.105,down));
}
return color*(1.0+Flash*1.8);
