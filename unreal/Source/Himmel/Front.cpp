#include "Himmel.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/ExponentialHeightFogComponent.h"
#include "Components/VolumetricCloudComponent.h"
#include "Components/SkyLightComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/StaticMesh.h"
#include "Engine/PostProcessVolume.h"
#include "EngineUtils.h"
#include "Materials/MaterialInstanceDynamic.h"

void ASurvivor::PrepareFront(AStaticMeshActor* Relief)
{
    auto* Peaks=LoadObject<UStaticMesh>(nullptr,TEXT("/Game/Weather/Pennine.Pennine"));
    auto* Skies=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Weather/M_Front.M_Front"));
    if (!Peaks || !Skies) return;
    auto* Surface=Relief->GetStaticMeshComponent();
    Surface->SetStaticMesh(Peaks);
    Surface->EmptyOverrideMaterials();
    Surface->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    Surface->SetCastShadow(false);
    Summit=Surface->CreateDynamicMaterialInstance(0);
    SkyDome=NewObject<UStaticMeshComponent>(this,TEXT("AlpineFront"));
    SkyDome->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    SkyDome->SetCanEverAffectNavigation(false);
    SkyDome->SetCastShadow(false);
    SkyDome->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Sphere.Sphere")));
    SkyDome->SetAbsolute(true,true,true);
    SkyDome->SetWorldScale3D(FVector(70000));
    SkyFront=SkyDome->CreateDynamicMaterialInstance(0,Skies);
    SkyDome->RegisterComponent();
    StormLight=NewObject<UPointLightComponent>(this,TEXT("SheetLightning"));
    StormLight->SetAbsolute(true,true,true);
    StormLight->SetWorldLocation(FVector(2200,3500,3700));
    StormLight->SetLightColor(FLinearColor(.41f,.62f,1));
    StormLight->SetAttenuationRadius(10800);
    StormLight->SetCastShadows(false);
    StormLight->SetIntensity(0);
    StormLight->RegisterComponent();
    for (TActorIterator<AActor> It(GetWorld());It;++It)
    {
        if (!It->ActorHasTag(TEXT("ShipBuilder"))) continue;
        if(auto* C=It->FindComponentByClass<UVolumetricCloudComponent>()) C->SetVisibility(false);
        if(auto* A=It->FindComponentByClass<USkyAtmosphereComponent>()) A->SetVisibility(false);
        if(auto* L=It->FindComponentByClass<UDirectionalLightComponent>())
        {
            L->SetLightColor(FLinearColor(.46f,.63f,1));
            L->SetIntensity(2.5f);
        }
        if(auto* L=It->FindComponentByClass<USkyLightComponent>())
        {
            L->SetIntensity(1.25f);
            L->RecaptureSky();
        }
        if(auto* L=It->FindComponentByClass<UPointLightComponent>())
        {
            L->SetIntensity(L->Intensity*.58f);
            L->SetCastShadows(false);
        }
        if(auto* Fog=It->FindComponentByClass<UExponentialHeightFogComponent>())
        {
            Fog->SetFogDensity(.012f);
            Fog->SetFogInscatteringColor(FLinearColor(.13f,.195f,.32f));
            Fog->SetFogCutoffDistance(8500);
            Fog->SetVolumetricFogExtinctionScale(.65f);
        }
        if(auto* Volume=Cast<APostProcessVolume>(*It))
        {
            auto& P=Volume->Settings;
            P.AutoExposureMinBrightness=-1.4f;
            P.AutoExposureMaxBrightness=2.5f;
            P.AutoExposureBias=-.10f;
            P.BloomIntensity=.23f;
            P.bOverride_ColorSaturation=true;
            P.ColorSaturation=FVector4(1,1,1,.88);
        }
    }
    // Warm pools on the lamp standards and cool skylight from the gantries.
    auto Bounce=[this](FVector Position,FLinearColor Color,float Strength,float Radius)
    {
        auto* L=NewObject<UPointLightComponent>(this);
        L->SetAbsolute(true,true,true);
        L->SetWorldLocation(Position);
        L->SetLightColor(Color);
        L->SetIntensity(Strength);
        L->SetAttenuationRadius(Radius);
        L->SetSourceRadius(55);
        L->SetCastShadows(false);
        L->SetVolumetricScatteringIntensity(.28f);
        L->RegisterComponent();
    };
    for (int i=0;i<9;++i)
    {
        const double Side=i%2?1.:-1.;
        Bounce(FVector(-2430+440*i,Side*134,205),FLinearColor(1,.62f,.31f),870,665);
        Bounce(FVector(-2250+440*i,-Side*235,415),FLinearColor(.34f,.54f,1),1450,940);
    }
    Bounce(FVector(3420,0,278),FLinearColor(1,.63f,.31f),2700,865);
    Bounce(FVector(3990,-290,245),FLinearColor(.34f,.60f,1),1650,760);
    UE_LOG(LogTemp,Display,TEXT("HIMMEL FRONT %s / %s"), *GetNameSafe(Summit),*GetNameSafe(SkyFront));
}
