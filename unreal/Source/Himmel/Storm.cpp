#include "Himmel.h"
#include "Components/InstancedStaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "Materials/MaterialInstanceDynamic.h"

// A single instanced draw per effect. Coordinates stay fixed to the ship
// even while the player walks, rides the lift or turns the camera.
void ASurvivor::Storm()
{
    auto Create=[this](FName Name,const FLinearColor& Glow)
    {
        auto* Batch=NewObject<UInstancedStaticMeshComponent>(this,Name);
        Batch->SetAbsolute(true,true,true);
        Batch->SetMobility(EComponentMobility::Movable);
        Batch->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Batch->SetCanEverAffectNavigation(false);
        Batch->SetGenerateOverlapEvents(false);
        Batch->SetCastShadow(false);
        Batch->SetStaticMesh(LoadObject<UStaticMesh>(nullptr,TEXT("/Engine/BasicShapes/Cylinder.Cylinder")));
        if (auto* Base=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Surface/M_Airship.M_Airship")))
        {
            auto* Material=UMaterialInstanceDynamic::Create(Base,Batch);
            Material->SetVectorParameterValue(TEXT("Glow"),Glow);
            Material->SetVectorParameterValue(TEXT("Albedo"),FLinearColor(.25,.29,.35));
            Batch->SetMaterial(0,Material);
        }
        Batch->RegisterComponent();
        return Batch;
    };
    if (!Arcs)
    {
        Arcs=Create(TEXT("Resonance"),FLinearColor(14,4,52));
        Flakes=Create(TEXT("Drift"),FLinearColor(.52,.63,.75));
    }
    auto Submit=[](UInstancedStaticMeshComponent* Batch,const TArray<FTransform>& Items)
    {
        if (Batch->GetInstanceCount()!=Items.Num())
        {
            Batch->ClearInstances();
            Batch->AddInstances(Items,false,true,false);
        }
        else Batch->BatchUpdateInstancesTransforms(0,Items,true,true,true);
    };
    const int32 Frame=FMath::FloorToInt(Clock*11);
    TArray<FTransform> Pieces;
    if (Frame!=ArcFrame)
    {
        ArcFrame=Frame;
        FRandomStream Flicker(794+Frame);
        for (int32 i=0;i<9;++i)
        {
            const float A=i*2.4f+(Frame/7)*.21f;
            FVector Last;
            for(int32 j=0;j<=24;++j)
            {
                const float F=j/24.f,R=200+F*(i%2?500:300);
                const FVector Tip=FVector(-R*FMath::Sin(A),R*FMath::Cos(A),
                    1040+FMath::Sin(3*F)*160+F*(i%3-1)*500)+Flicker.VRand()*14.f;
                if(j)
                {
                    const FVector D=Tip-Last;
                    const double Width=.017-.009*F;
                    Pieces.Emplace(FQuat::FindBetweenNormals(FVector::UpVector,D.GetSafeNormal()),
                        (Tip+Last)*.5,FVector(Width,Width,(D.Size()+1)/100));
                }
                Last=Tip;
            }
        }
        Submit(Arcs,Pieces);
    }
    // Weather follows the moving air mass. Place it above the exposed
    // roof and down the outer sides, outside the enclosed compartments.
    const int32 Season=FMath::FloorToInt(Clock/38.f)%3;
    const float Seconds=FMath::Fmod(Clock,38.f);
    const float Fade=FMath::Clamp(FMath::Min(Seconds,38-Seconds)/4.f,0.f,1.f);
    Flakes->SetVisibility(Season!=2 && Fade>0);
    if (Season==2 || Fade<=0) return;
    Pieces.Reset(2950);
    FRandomStream Air(7391);
    const bool Rain=Season==1;
    const float Fall=Rain?1900:225;
    const FVector Wind(-2400,130,-Fall);
    const FQuat Align=FQuat::FindBetweenNormals(FVector::UpVector,Wind.GetSafeNormal());
    const float Width=Fade*(Rain?.014f:.026f);
    for(int32 i=0;i<2950;++i)
    {
        const bool Roof=i<1250;
        const bool Bow=i>=2400;
        const float Reach=Bow?4250.f:12400.f;
        const double X=(Bow?10650:6200)-FMath::Fmod(Air.FRand()*Reach+Clock*2400,Reach);
        const double Y=Roof || Bow?Air.FRandRange(-1600,1600):(i%2?1:-1)*Air.FRandRange(1730,3650);
        const float Span=Roof?1650:5750;
        const double Z=(Roof?4800:4850)-FMath::Fmod(Air.FRand()*Span+Clock*Fall,Span);
        Pieces.Emplace(Align,FVector(X,Y+75*FMath::Sin(Clock+3*i),Z),FVector(Width,Width,Rain?.47:.061)*Air.FRandRange(.52f,1.29f));
    }
    // Local flurries keep the individual streaks readable above the catwalk.
    if(GetActorLocation().Z>2990)
    {
        const FVector Center=GetActorLocation();
        for(int32 i=0;i<510;++i)
        {
            const FVector Seed(Air.FRandRange(0,2400),Air.FRandRange(0,2400),Air.FRandRange(0,860));
            const FVector Q=Seed+Wind*Clock;
            auto Wrap=[](double V,double Range){return V-Range*FMath::FloorToDouble(V/Range);};
            const FVector P(Wrap(Q.X-Center.X,2400)-1200,Wrap(Q.Y-Center.Y,2400)-1200,Wrap(Q.Z-Center.Z,860)-430);
            const bool Hidden=P.Z+Center.Z<3100 || P.SizeSquared()<6400;
            Pieces.Emplace(Align,Center+P,FVector(Width,Width,Rain?.32:.045)*(Hidden?0.f:.72f));
        }
    }
    Submit(Flakes,Pieces);
}
