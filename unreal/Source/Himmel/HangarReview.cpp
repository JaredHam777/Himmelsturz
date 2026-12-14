#include "ShipRun.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#if !UE_BUILD_SHIPPING
#include "UnrealClient.h"
#include "CollisionShape.h"
#include "Camera/CameraComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Engine/StaticMesh.h"
#include "EngineUtils.h"
#include "Misc/FileHelper.h"
#include "Engine/World.h"
#include "Misc/Paths.h"
#include "HAL/PlatformMisc.h"

// Station probes use the normal interaction and collision gates. Accelerate
// mechanical intervals between captures, never grant a permit directly.
void AShipRun::ReviewHangar(ACharacter& Player)
{
    const int32 F=++HangarFrame;
    ProtectedUntil=Clock+10;
    if(FParse::Param(FCommandLine::Get(),TEXT("StairReview")))
    {
        static int32 Case=0,Begin=0,Failures=0;
        static double LastView=0,Peak=0,LastProgress=0,Backtrack=0;
        SpawnAt=Clock+100;
        const int32 Extra=Case-Slopes.Num()*2;
        if(Extra>=(Docked()?2:0))
        {
            UE_LOG(LogTemp,Display,TEXT("STAIR COMPLETE %d failures"),Failures);
            FPlatformMisc::RequestExitWithStatus(false,Failures?1:0);
            return;
        }
        const FSlope& S=Slopes[Extra>=0?0:Case/2];
        const FVector Axis=(S.End-S.Start).GetSafeNormal2D();
        const FVector Low=S.Start-Axis*105,High=S.End+Axis*115;
        FVector Start=Case%2?High:Low,Goal=Case%2?Low:High;
        // Off the old centre lines, first across an open room and then
        // around a wall through the opening at (50,12).
        if(Extra==0) { Start=H(29,15); Goal=H(41,27); }
        if(Extra==1) { Start=H(44,21); Goal=H(56,21); }
        const FVector Forward=(Goal-Start).GetSafeNormal2D();
        auto* Move=Player.GetCharacterMovement();
        if(!Begin)
        {
            for(auto& C:Crew) C.Body->Destroy();
            Crew.Reset();
            Move->StopMovementImmediately();
            Player.SetActorLocation((Extra>=0?Goal:Start+Forward*75)+FVector(0,0,90),false,nullptr,ETeleportType::TeleportPhysics);
            Player.GetController()->SetControlRotation(Forward.Rotation());
            SpawnCrew(Start,false);
            Begin=F;
            Peak=LastProgress=Backtrack=0;
            return;
        }
        const FVector Feet=Player.GetActorLocation()-FVector(0,0,88);
        const double View=Player.FindComponentByClass<UCameraComponent>()->GetComponentLocation().Z;
        if(F-Begin>3) Peak=FMath::Max(Peak,FMath::Abs(View-LastView));
        LastView=View;
        if(FVector::DotProduct(Goal-Feet,Forward)>25) Player.AddMovementInput(Forward);
        else Move->StopMovementImmediately();
        const double Progress=FVector::DotProduct(Crew[0].Feet-Start,Forward);
        Backtrack+=FMath::Max(0.,LastProgress-Progress);
        LastProgress=Progress;
        const bool Reached=FVector::Dist(Feet,Goal)<55 && FVector::Dist(Crew[0].Feet,Feet)<100;
        if(Reached || F-Begin>800)
        {
            UE_LOG(LogTemp,Display,TEXT("STAIR %d reached %d peak %.2f backtrack %.1f player %s crew %s target %s"),
                Case,Reached,Peak,Backtrack,*Feet.ToString(),*Crew[0].Feet.ToString(),*Crew[0].SteeringGoal.ToString());
            if(!Reached)
            {
                FCollisionQueryParams Params(SCENE_QUERY_STAT(StairProbe),false);
                Params.AddIgnoredActor(&Player);
                for(double Hgt:{30.,75.,120.,150.})
                {
                    FHitResult Block;
                    const FVector Eye=Feet+FVector(0,0,Hgt);
                    if(GetWorld()->SweepSingleByChannel(Block,Eye,Eye+Forward*90,FQuat::Identity,ECC_Visibility,FCollisionShape::MakeSphere(26),Params))
                        UE_LOG(LogTemp,Display,TEXT("STAIR HIT %.0f %s %s %s normal %s"),Hgt,*GetNameSafe(Block.GetActor()),*GetNameSafe(Block.GetComponent()),
                            *Block.ImpactPoint.ToString(),*Block.ImpactNormal.ToString());
                }
            }
            Failures+=!Reached || Backtrack>50 || Peak>16;
            ++Case;
            Begin=0;
        }
        return;
    }
    if(FParse::Param(FCommandLine::Get(),TEXT("HangarWalk")))
    {
        struct FStop { double X,Y,Z; int32 UseAt=-1; };
        static const FStop Route[]={
            {-10,76,0},{-4,73,0},{-4,62,0},{-10,58,0},{-10,24,0},{4,24,0},{4,2,0},{10,2,0},{10,31,12},{25,31,12},{25,25,12},
            {104,25,12},{108,28,12},{104,25,12},{62.5,25,12},{62.5,93,12},{87.5,93,12},
            {87.5,111,12},{64,111,12,0},{62.5,108,12},{62.5,25,12},{104,25,12},{108,28,12,1},
            {108,28,12,2},{112.5,28,12},{112.5,93,12},{137.5,93,12},{137.5,109,12,4},
            {135,111,12},{112.5,111,12},{112.5,28,12},{108,28,12,5},{104,25,12},
            {25,25,12},{25,31,12},{10,31,12},{10,2,0},{25,2,0},{25,60,0},{12,77,0,6},
            {7,84,0},{-5,84,0},{-13,94,0},{-22,95,0,7},{-22,95,0,8},{-22,95,0,9},{-22,95,0,10},
            {-22,95,0,11},{-22,95,0,12},{-22,95,0,13},
            {-11,94,0},{-9,78,0,15},{-9,78,0,-2},{-7,73,0},{-7,68,0},{-22,68,8},{-22,72,8},
            {-45,72,8},{-45,43,8,17}
        };
        static int32 Step=0,Last=0;
        if(F==5)
        {
            for(int32 X=-23;X>=-45;--X)
            {
                FHitResult Hit;
                if(GetWorld()->LineTraceSingleByChannel(Hit,H(X,72,10),H(X,72,7.9),ECC_Visibility))
                    UE_LOG(LogTemp,Display,TEXT("COLLAR x %d z %.1f %s"),X,Hit.ImpactPoint.Z,*GetNameSafe(Hit.GetActor()));
            }
        }
        if(AtHelm()) { HelmInput.Y=1; return; }
        if(Step>=UE_ARRAY_COUNT(Route)) return;
        const auto& Stop=Route[Step];
        const FVector Offset=H(Stop.X,Stop.Y,Stop.Z+.90)-Player.GetActorLocation();
        if(F-Last>1200)
        {
            UE_LOG(LogTemp,Error,TEXT("WALK BLOCKED step %d stage %d at %s error %s"),Step,HangarStage,*Player.GetActorLocation().ToString(),*Offset.ToString());
            FPlatformMisc::RequestExitWithStatus(false,1);
            return;
        }
        if(Offset.Size2D()>30)
        {
            Player.GetCharacterMovement()->MaxWalkSpeed=680;
            Player.AddMovementInput(Offset.GetSafeNormal2D(),1);
            return;
        }
        Player.GetCharacterMovement()->StopMovementImmediately();
        if(FMath::Abs(Offset.Z)>50) return;
        if(Stop.UseAt==-2 && HangarStage!=17) return;
        if(Stop.UseAt>=0)
        {
            if(HangarStage!=Stop.UseAt || Motion<1) return;
            Interact();
            if(HangarStage==Stop.UseAt) return;
        }
        UE_LOG(LogTemp,Display,TEXT("WALK passed %d stage %d crew %d"),Step,HangarStage,Crew.Num());
        ++Step;
        Last=F;
        return;
    }
    auto Visit=[&](double X,double Y,double Z,float Yaw,float Pitch=0)
    {
        Player.GetCharacterMovement()->StopMovementImmediately();
        Player.SetActorLocation(H(X,Y,Z+.92),false,nullptr,ETeleportType::TeleportPhysics);
        Player.GetController()->SetControlRotation(FRotator(Pitch,Yaw,0));
    };
    auto Shot=[](const TCHAR* Name)
    {
        FScreenshotRequest::RequestScreenshot(FPaths::ConvertRelativePathToFull(FPaths::ProjectSavedDir()/TEXT("Screenshots")/Name),true,false);
    };
    const bool Surfaces=FParse::Param(FCommandLine::Get(),TEXT("SurfaceReview"));
    if(Surfaces)
    {
        for(int32 Start : {15,33,61,142})
            if(F>=Start && F<Start+4)
                Shot(*FString::Printf(TEXT("Bay%d_%d.png"),Start,F-Start));
    }
    if(F==19 && Surfaces)
    {
        FString Rows;
        for(TActorIterator<AActor> It(GetWorld());It;++It)
        {
            if(It->IsHidden()) continue;
            TInlineComponentArray<UStaticMeshComponent*> Parts(*It);
            for(const auto* PartMesh:Parts)
            {
                if(!PartMesh->IsVisible() || PartMesh->GetStaticMesh()!=Cube) continue;
                const auto Rotation=PartMesh->GetComponentRotation();
                if(!FMath::IsNearlyZero(Rotation.Pitch,.01) || !FMath::IsNearlyZero(Rotation.Roll,.01)
                    || !FMath::IsNearlyZero(FMath::GridSnap(Rotation.Yaw,90.)-Rotation.Yaw,.01)) continue;
                const FBox Box=PartMesh->Bounds.GetBox();
                Rows+=FString::Printf(TEXT("%s,%s,%.3f,%.3f,%.3f,%.3f,%.3f,%.3f\n"),
                    *It->GetName(),*PartMesh->GetName(),Box.Min.X,Box.Min.Y,Box.Min.Z,Box.Max.X,Box.Max.Y,Box.Max.Z);
            }
        }
        FFileHelper::SaveStringToFile(Rows,*(FPaths::ProjectSavedDir()/TEXT("SurfaceBoxes.csv")));
    }
    if(F==20) Shot(TEXT("HangarArrival.png"));
    if(F==22) Visit(65,30,12,153,-7);
    if(F==37) Shot(TEXT("HangarOverlook.png"));
    if(F==39) { Visit(62.5,109,12,180); Interact(); }
    if(F==42) { Visit(108,28,12,180); Interact(); }
    if(F==45) Interact();
    if(F==46) Motion=.48f;
    if(F==52) Shot(TEXT("HangarTransit.png"));
    if(F==53) Motion=1;
    if(F==54) Visit(112.5,32,12,180,-5);
    if(F==65) Shot(TEXT("HangarTest.png"));
    if(F==67) { Visit(137.5,109,12,180); Interact(); }
    if(F==70) { Visit(108,28,12,180); Interact(); }
    if(F==74) { Visit(12,77,0,180); Interact(); }
    if(F==76) CartProgress=1;
    if(F==78) { Visit(-22,98,0,-22,10); Interact(); }
    if(F>=79 && F<=109 && F%4==3) Motion=1;
    if(F>=80 && F<=108 && F%4==0 && HangarStage<15) Interact();
    if(F==90) Shot(TEXT("HangarHoist.png"));
    if(F==112) { Visit(-7,80,0,-35); Interact(); }
    if(F==114) Visit(-7,84,0,-35);
    if(F==116) { Visit(-7,80,0,-35,10); Interact(); }
    if(F==119) Motion=1;
    if(F==133) Shot(TEXT("HangarBoard.png"));
    if(F==135) Visit(-22,72,8.08,-90);
    if(F==146) Shot(TEXT("HangarCollar.png"));
    if(F==149) { Visit(-45,43,8,0); Interact(); }
    if(F>=150) HelmInput.Y=1;
    if(F==165) Shot(TEXT("HangarHelm.png"));
    if(F==166 && AtHelm()) ForwardMetres=154.9f;
    if(F==170)
    {
        UE_LOG(LogTemp,Error,TEXT("HANGAR REVIEW FAILED stage %d"),HangarStage);
        FPlatformMisc::RequestExitWithStatus(false,1);
    }
}
#endif
