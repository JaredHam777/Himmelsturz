#include "Himmel.h"
#include "ShipRun.h"
#include "ProceduralMeshComponent.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "Serialization/MemoryReader.h"
#include "GameFramework/CharacterMovementComponent.h"

struct FGlovePose
{
    TArray<FVector> Rest, Normal, Open, OpenNormal, Position, Direction;
    float Last = 0;

    void Blend(UProceduralMeshComponent& Mesh, float Amount)
    {
        if (FMath::IsNearlyEqual(Last,Amount,.001f)) return;
        Last=Amount;
        Position.SetNumUninitialized(Rest.Num());
        Direction.SetNumUninitialized(Rest.Num());
        for (int32 I=0; I<Rest.Num(); ++I)
        {
            Position[I]=FMath::Lerp(Rest[I],Open[I],Amount);
            Direction[I]=FMath::Lerp(Normal[I],OpenNormal[I],Amount).GetSafeNormal();
        }
        Mesh.UpdateMeshSection_LinearColor(0,Position,Direction,{},TArray<FLinearColor>(),{});
    }
};

namespace
{
    // Equipment files contain indexed vertices and an optional Blender deformation target.
    bool ReadPart(UProceduralMeshComponent& Mesh, const FString& Name, FGlovePose* Pose=nullptr)
    {
        TArray<uint8> Bytes;
        const FString Path=FPaths::ProjectContentDir()/TEXT("Equipment")/(Name+TEXT(".bin"));
        if (!FFileHelper::LoadFileToArray(Bytes,*Path) || Bytes.Num()<8) return false;
        FMemoryReader In(Bytes);
        int32 Count, Indices;
        In << Count << Indices;
        if (Count<=0 || Indices<=0 || Indices%3 || Bytes.Num()!=8+Count*(Pose?72LL:48LL)+Indices*4LL)
            return false;
        TArray<FVector> P,N;
        TArray<FVector2D> UV;
        TArray<FLinearColor> Colors;
        TArray<int32> Tri;
        for (int32 I=0; I<Count; ++I)
        {
            float V[12];
            In.Serialize(V,sizeof(V));
            P.Emplace(V[0],V[1],V[2]);
            N.Emplace(V[3],V[4],V[5]);
            UV.Emplace(V[6],V[7]);
            Colors.Emplace(V[8],V[9],V[10],V[11]);
        }
        Tri.SetNumUninitialized(Indices);
        In.Serialize(Tri.GetData(),Indices*4);
        for (int32 Index : Tri) if (!P.IsValidIndex(Index)) return false;
        Mesh.CreateMeshSection_LinearColor(0,P,Tri,N,UV,Colors,{},false,false);
        if (Pose)
        {
            Pose->Rest=MoveTemp(P);
            Pose->Normal=MoveTemp(N);
            for (int32 I=0; I<Count; ++I)
            {
                float V[6];
                In.Serialize(V,sizeof(V));
                Pose->Open.Emplace(V[0],V[1],V[2]);
                Pose->OpenNormal.Emplace(V[3],V[4],V[5]);
            }
        }
        return true;
    }
}

void ASurvivor::PoseEquipment(float Dt)
{
    auto* Run=Game();
    if (!Run || !IsLocallyControlled()) return;
    int32 Id=Run->Equipped();
#if !UE_BUILD_SHIPPING
    static const bool Gallery=FParse::Param(FCommandLine::Get(),TEXT("EquipmentReview"));
    if (FParse::Param(FCommandLine::Get(),TEXT("CombatReview")) && ReviewFrame>=163 && ReviewFrame<235) Id=6;
    if (Gallery && ReviewFrame>160) Id=FMath::Min(11,(ReviewFrame-160)/22);
#endif
    const bool Short=Id==0 || Id==4;
    if (ShownCell!=Id)
    {
        const bool NewHands=ShownCell==INDEX_NONE;
        const bool WasShort=ShownCell==0 || ShownCell==4;
        DrawAge=NewHands?1.f:0.f;
        ShownCell=Id;
        bool Valid=ReadPart(*Held,FString::FromInt(Id));
        if (NewHands)
        {
            RightPose=MakeShared<FGlovePose>();
            Valid &= ReadPart(*Glove,TEXT("Right"),RightPose.Get());
        }
        if (NewHands || Short!=WasShort)
        {
            LeftPose=MakeShared<FGlovePose>();
            Valid &= ReadPart(*Support,Short?TEXT("Brace"):TEXT("Left"),LeftPose.Get());
        }
        if (!Valid) UE_LOG(LogTemp,Error,TEXT("Equipment mesh missing or invalid for %d"),Id);
    }
    if (Held->IsVisible()!=Run->ShowEquipment()) Held->SetVisibility(Run->ShowEquipment(),true);
    if (!Held->IsVisible()) return;
    DrawAge+=Dt;
    const float Speed=GetVelocity().Size2D();
    Stride=FMath::FInterpTo(Stride,GetCharacterMovement()->IsMovingOnGround()?FMath::Min(1.f,Speed/400):0.f,Dt,10);
    RunBlend=FMath::FInterpTo(RunBlend,Speed>500?1.f:0.f,Dt,8);
    const float Sway=Stride*FMath::Sin(StepPhase*PI);
    const float Bob=Stride*FMath::Sin(StepPhase*2*PI);
    const float Kick=FMath::Exp(-14.f*FMath::Clamp(Clock-PulseTime,0.f,2.f));
    const float Dip=FMath::Square(FMath::Sin(PI*Run->RechargePhase()));
    const float Draw=1-FMath::SmoothStep(0.f,.28f,DrawAge);
    // The longer silhouettes need more room across the screen and a lower pitch.
    // Offsets are in the model's local coordinates before first-person scaling.
    static constexpr float Reach[] = {0,3.72f,4.66f,4.58f,0,4.09f,5.01f,4.77f,4.69f,4.92f,4.93f,4.94f};
    static constexpr float Height[] = {0,.397f,.202f,.07f,0,.397f,.202f,.07f,.202f,.344f,.202f,.344f};
    const FVector Rest=Short?FVector(52,13,-9.1):FVector(48,17,-10.4);
    const float Size=Short?6.6f:6.f;
    Held->SetRelativeScale3D(FVector(Size));
    const float Age=Run->MeleeAge();
    const float Pull=FMath::SmoothStep(0.f,.17f,Age)*(1-FMath::SmoothStep(.17f,.27f,Age));
    const float Swipe=FMath::SmoothStep(.17f,.27f,Age)*(1-FMath::SmoothStep(.27f,.56f,Age));
    const float Aim=FMath::SmoothStep(0.f,1.f,AimAlpha)*(1-Draw);
    const FVector Hip=Rest+FVector(-1.8*Kick,.55*Sway-3*Dip,.19*FMath::Sin(Clock*2)+.31*Bob-1.6*RunBlend-8*Draw+1.3*Dip);
    const FRotator HipAngle((Short?6:3)+6*Kick-5*RunBlend+9*Dip-18*Draw,(Short?-18:-16)+Sway-6*RunBlend-9*Dip,-3+Sway-9*RunBlend+30*Dip);
    // Match each asset's screen-space sight line to the camera center.
    static constexpr float Rear[]={.7735f,.8035f,.7535f,.7685f,.736f,.8435f,.7185f,.7855f,.7895f,.8995f,.7585f,.8735f};
    static constexpr float Length[]={2.77f,5.7f,9.58f,8.37f,3.35f,6.48f,12.65f,9.75f,9.23f,10.19f,11.86f,10.35f};
    const float Slope=(Rear[Id]-(Id==0?.792f:.7945f))/(Length[Id]+.27f);
    const FVector Center(Short?49:45,0,-Size*(Rear[Id]+.27f*Slope));
    Held->SetRelativeLocationAndRotation(
        FMath::Lerp(Hip,Center+FVector(-.8*Kick,0,.22*Kick),Aim)
            +FVector(-5,5,-2)*Pull+FVector(13,-21,5)*Swipe,
        FMath::Lerp(HipAngle,FRotator(FMath::RadiansToDegrees(FMath::Atan(Slope))+1.8*Kick,0,0),Aim)
            +FRotator(9,14,18)*Pull+FRotator(-11,-29,-57)*Swipe);
    Support->SetRelativeLocation(FVector(Reach[Id]-.85*Dip,-.94*Dip,Height[Id]-1.25*Dip));
    RightPose->Blend(*Glove,.5f*Kick+.56f*Dip+.16f*RunBlend+.13f*Swipe);
    LeftPose->Blend(*Support,FMath::Min(1.f,1.35f*Dip+.12f*Kick+.23f*Pull));
}
