#include "Himmel.h"
#include "ShipRun.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "Engine/Engine.h"
#include "UnrealClient.h"
#include "Camera/CameraComponent.h"
#include "Misc/CommandLine.h"
#include "Misc/Paths.h"
#include "HAL/PlatformMisc.h"
#include "InputKeyEventArgs.h"
#include "GameFramework/PlayerController.h"

// Fly at 24 m/s along the original Pennine circuit. Keep gameplay near
// the origin and move just the distant relief in the ship's reference frame.
void ASurvivor::Fly(float Dt)
{
    if (!Mountains.IsValid())
    {
        for (TActorIterator<AStaticMeshActor> It(GetWorld()); It; ++It)
            if (It->ActorHasTag(TEXT("Pennine"))) { Mountains=*It; PrepareFront(*It); break; }
        if (!Mountains.IsValid()) return;
    }
    const double East=4096*sin(Phase)+760*sin(2*Phase);
    const double North=6100*cos(Phase)-640*cos(2*Phase)+540*sin(Phase);
    const double X=-4096*cos(Phase)+380*(1-cos(2*Phase));
    const double South=-6100*sin(Phase)+320*sin(2*Phase)+540*(cos(Phase)-1);
    const FRotator Facing(0,-FMath::RadiansToDegrees(atan2(East,North)),0);
    Mountains->SetActorLocationAndRotation(Facing.RotateVector(FVector(South,-X,0)*100),Facing);
    const double Heading=atan2(East,North);
    const FLinearColor Position(float(-South),float(X),float(cos(Heading)),float(sin(Heading)));
    const float Burst=FMath::Fmod(Clock+8,17.83f);
    const float Pulse=FMath::Exp(-Burst*11)+.58f*FMath::Exp(-FMath::Abs(Burst-.26f)*18);
    for (auto* Mat : {Summit.Get(),SkyFront.Get()})
    {
        if(!Mat) continue;
        Mat->SetVectorParameterValue(TEXT("Flight"),Position);
        Mat->SetScalarParameterValue(TEXT("Flash"),Pulse);
    }
    if(StormLight) StormLight->SetIntensity(Pulse*720000);
    if (Game() && Game()->Docked()) { Phase=0; return; }
    Phase=FMath::Fmod(Phase+Dt*24.0/FMath::Sqrt(East*East+North*North),2*UE_DOUBLE_PI);
}

#if !UE_BUILD_SHIPPING
void ASurvivor::Review()
{
    if (!Controller || !Game()) return;
    ++ReviewFrame;
    auto Capture=[](const TCHAR* Name)
    {
        const FString Path=FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Screenshots")/Name);
        FScreenshotRequest::RequestScreenshot(Path,false,false);
    };
    if (FParse::Param(FCommandLine::Get(),TEXT("EquipmentReview")))
    {
        if (ReviewFrame==128) Reload();
        if (ReviewFrame==145) Capture(TEXT("Recharge.png"));
        if (ReviewFrame>=180 && ReviewFrame<440 && (ReviewFrame-180)%22==0)
            Capture(*FString::Printf(TEXT("Equipment%02d.png"),(ReviewFrame-180)/22));
    }
    const bool Combat=FParse::Param(FCommandLine::Get(),TEXT("CombatReview"));
    if (Combat)
    {
        auto Key=[&](FKey K, bool Down)
        {
            CastChecked<APlayerController>(Controller)->InputKey(FInputKeyEventArgs(
                nullptr,FInputDeviceId::CreateFromInternalId(0),K,Down?IE_Pressed:IE_Released,Down?1.f:0.f,false,FPlatformTime::Cycles64()));
        };
        if (ReviewFrame==26) Key(EKeys::RightMouseButton,true);
        if (ReviewFrame==39)
        {
            Capture(TEXT("Aim.png"));
            UE_LOG(LogTemp,Display,TEXT("COMBAT AIM %.2f FOV %.1f"),AimAlpha,Eye->FieldOfView);
        }
        if (ReviewFrame==44) Key(EKeys::RightMouseButton,false);
        if (ReviewFrame==52 || ReviewFrame==117) Key(EKeys::F,true);
        if (ReviewFrame==54 || ReviewFrame==119) Key(EKeys::F,false);
        if (ReviewFrame==64 || ReviewFrame==138)
            UE_LOG(LogTemp,Display,TEXT("COMBAT CONTACT %d aim %.2f age %.2f %s"),ReviewFrame,AimAlpha,Game()->MeleeAge(),*Game()->Status());
        if (ReviewFrame==126) Capture(TEXT("Melee.png"));
        if (ReviewFrame==143) Key(EKeys::LeftMouseButton,true);
        if (ReviewFrame==145)
        {
            Key(EKeys::LeftMouseButton,false);
            UE_LOG(LogTemp,Display,TEXT("COMBAT FIRE %d %s"),Game()->PulseCount,*Game()->Status());
        }
        if (ReviewFrame==185) Key(EKeys::RightMouseButton,true);
        if (ReviewFrame==206) Capture(TEXT("AimLong.png"));
        if (ReviewFrame==214) Key(EKeys::RightMouseButton,false);
        if (ReviewFrame==247)
        {
            SetActorLocation(FVector(-600,960,711),false,nullptr,ETeleportType::TeleportPhysics);
            Controller->SetControlRotation(FRotator(-36,0,0));
        }
        if (ReviewFrame>=275 && ReviewFrame<279) Capture(*FString::Printf(TEXT("Grate%d.png"),ReviewFrame-275));
        if (ReviewFrame>=219 && ReviewFrame<223) Capture(*FString::Printf(TEXT("Helm%d.png"),ReviewFrame-219));
        if (ReviewFrame==284)
        {
            SetActorLocation(FVector(-600,1100,165),false,nullptr,ETeleportType::TeleportPhysics);
            Controller->SetControlRotation(FRotator(-32,0,0));
        }
        if (ReviewFrame>=308 && ReviewFrame<312) Capture(*FString::Printf(TEXT("Lounge%d.png"),ReviewFrame-308));
        if (ReviewFrame==316)
        {
            UE_LOG(LogTemp,Display,TEXT("COMBAT REVIEW COMPLETE"));
            FPlatformMisc::RequestExit(false);
        }
    }
    if (ReviewFrame==40) Capture(TEXT("Crew.png"));
    if (ReviewFrame==65)
    {
        UE_LOG(LogTemp,Display,TEXT("HIMMEL START %s: %s"),*GetActorLocation().ToString(),*Game()->Status());
        Capture(TEXT("Arrival.png"));
    }
    if (ReviewFrame>70 && ReviewFrame<=125) AddMovementInput(FVector::ForwardVector,1);
    if (!Combat && ReviewFrame==66) AimDown();
    if (ReviewFrame==78) Capture(TEXT("Close.png"));
    if (!Combat && ReviewFrame==83) AimUp();
    if (ReviewFrame==126)
    {
        UE_LOG(LogTemp,Display,TEXT("HIMMEL WALK %s"),*GetActorLocation().ToString());
        if (!Combat) Attack();
    }
    if (ReviewFrame==145 && !FParse::Param(FCommandLine::Get(),TEXT("EquipmentReview"))) Capture(TEXT("Approach.png"));
    if (ReviewFrame==160)
    {
        GetCharacterMovement()->DisableMovement();
        SetActorEnableCollision(false);
        SetActorLocation(FVector(3550,0,96),false,nullptr,ETeleportType::TeleportPhysics);
        Controller->SetControlRotation(FRotator::ZeroRotator);
    }
    if (ReviewFrame==225) Capture(TEXT("Bridge.png"));
    if (ReviewFrame==235)
    {
        SetActorLocation(FVector(-600,1600,3900),false,nullptr,ETeleportType::TeleportPhysics);
        Controller->SetControlRotation(FRotator(-5,90,0));
    }
    if (!Combat && ReviewFrame==300) Capture(TEXT("Alps.png"));
    if (!Combat && ReviewFrame==310) Controller->SetControlRotation(FRotator(-38,90,0));
    if (ReviewFrame==365) Capture(TEXT("Clouds.png"));
    if (ReviewFrame==370)
    {
        Clock=48.f;
        Controller->SetControlRotation(FRotator(-7,90,0));
    }
    if (ReviewFrame==425) Capture(TEXT("Rain.png"));
    if (ReviewFrame==440)
    {
        Game()->Restart();
        UE_LOG(LogTemp,Display,TEXT("HIMMEL REVIEW COMPLETE %s"),*Game()->Status());
        FPlatformMisc::RequestExit(false);
    }
}
#endif
