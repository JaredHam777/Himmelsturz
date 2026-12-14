#include "ShipRun.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Components/StaticMeshComponent.h"
#include "Components/PointLightComponent.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/Controller.h"
#include "Kismet/GameplayStatics.h"
#include "Misc/CommandLine.h"

namespace Hangar
{
    const FLinearColor BayBrass(.95f,.52f,.09f), Deck(.18f,.29f,.34f), Red(.78f,.12f,.04f);
    constexpr float Duration[]={0,0,0,5,0,0,0,5,1.6f,3,2,1.5f,.7f,1,2,0,2,0};
    const TCHAR* const Tasks[]={
        TEXT("A  /  Cross from Dock overlook to Load Records"),
        TEXT("Return across A  /  Register rigging permit"),
        TEXT("Rigging released  /  Shift bridge to B"),
        TEXT("Bridge moving  /  Both crossings closed"),
        TEXT("B  /  Cross to Test Archive"),
        TEXT("Return across B  /  Register test permit"),
        TEXT("Machine shop  /  Send drive west"),
        TEXT("Transfer in progress"),
        TEXT("Lift drive off cradle"), TEXT("Return empty cart"), TEXT("Traverse to mount"),
        TEXT("Lower onto guides"), TEXT("Seat drive"), TEXT("Lock clamps"), TEXT("Park hoist"),
        TEXT("Checkout  /  Stay by the gauges"), TEXT("Checking drive  /  Stay by the gauges"),
        TEXT("Mooring released  /  Board and take the helm")
    };
    FVector Feet(const ACharacter& P) { return P.GetActorLocation()-FVector(0,0,88); }
    void Active(AActor* A,bool On)
    {
        if (!A) return;
        A->SetActorHiddenInGame(!On);
        A->SetActorEnableCollision(On);
    }
}
FVector AShipRun::H(double X,double Y,double Z) const
{
    return FVector(82-Y,X+45,Z-8)*100;
}
AActor* AShipRun::Block(double X,double Y,double Z,double SX,double SY,double SZ,FLinearColor Color,bool Solid)
{
    AActor* A=Assembly(H(X,Y,Z));
    auto* Mesh=Part(A,Cube,FVector::ZeroVector,FVector(SY,SX,SZ),Color,Solid);
    if(auto* Base=LoadObject<UMaterialInterface>(nullptr,TEXT("/Game/Surface/M_Airship.M_Airship")))
    {
        auto* Mat=UMaterialInstanceDynamic::Create(Base,Mesh);
        Mat->SetVectorParameterValue(TEXT("Albedo"),Color);
        const float Light=FMath::Max3(Color.R,Color.G,Color.B)>0.6f && (Color.R>.5f || Color.G>.45f)?.75f:.18f;
        Mat->SetVectorParameterValue(TEXT("Glow"),Color*Light);
        Mesh->SetMaterial(0,Mat);
    }
    BayActors.Add(A);
    return A;
}
void AShipRun::Sign(double X,double Y,double Z,const FString& Text,float Size)
{
    AActor* A=Assembly(H(X,Y,Z));
    BayActors.Add(A);
    A->Tags.Add(TEXT("HangarSign"));
    Label(A,FVector::ZeroVector,0,Text,FMath::RoundToInt(Size));
}
void AShipRun::ClearHangar(bool KeepDrive)
{
    for (auto& Ref:BayActors)
        if (Ref.IsValid() && !(KeepDrive && Ref->ActorHasTag(TEXT("HangarInstalledDrive"))))
            Ref->Destroy();
    BayActors.RemoveAll([](const auto& Ref){return !Ref.IsValid();});
    Gear.Reset();
    if(BayRoot.IsValid()) BayRoot->Destroy();
    FloorCells.Reset();
    HangarStage=-1;
}
void AShipRun::StartHangar()
{
    using namespace Hangar;
    HangarStage=0;
    CartRunning=false;
    CartProgress=Motion=ForwardMetres=Drift=0;
    HelmInput=FVector2D::ZeroVector;
    BuildHangarLayout();
    BuildEquipment();
    Span=Block(62.5,60,11.85,6,48,.3,Deck);
    for (double Side:{-1.,1.})
    {
        auto* Guard=Part(Span.Get(),Cube,FVector(0,Side*292,96),FVector(48,.13,1.65),BayBrass,true);
        Guard->SetVisibility(false);
        for(double Z:{28.,82.,132.})
            Part(Span.Get(),Cube,FVector(0,Side*292,Z),FVector(48,.12,.12),BayBrass);
        for(int32 X=-2300;X<=2300;X+=230)
            Part(Span.Get(),Cube,FVector(X,Side*292,76),FVector(.13,.13,1.2),BayBrass);
        for (double Y:{-23.,23.})
            Part(Span.Get(),Cylinder,FVector(Y*100,Side*270,-14),FVector(.7,.7,.72),BayBrass);
    }
    for(int32 I=0;I<4;I++)
    {
        const double X=I<2?62.5:112.5,Y=I%2?84:36;
        Barriers[I]=Block(X,Y,13.4,6,.23,2.8,Red);
        Sign(X,I%2?85:35,15.6,I<2?TEXT("A   RIGGING"):TEXT("B   TEST"),65);
    }
    for (double Y:{36.,84.}) Block(87.5,Y,11.94,58,.38,.1,BayBrass,false);
    auto Station=[&](double X,double Y,const TCHAR* Name)
    {
        AActor* Desk=Block(X,Y,12.58,1.8,.85,1.16,Deck);
        Part(Desk,Cube,FVector(0,0,60),FVector(.88,1.86,.08),BayBrass);
        Sign(X,Y,14.3,Name,38);
    };
    Station(108,30,TEXT("BRIDGE BOOTH"));
    Station(62.5,111,TEXT("LOAD RECORDS"));
    Station(137.5,111,TEXT("TEST ARCHIVE"));
    Sign(10,30,3,TEXT("W   /   BRIDGE BOOTH"),64);
    Sign(-8,99,3.8,TEXT("BOOTH   /   VIA W"),40);
    // BayBrass floor studs mark the first turn without closing the cart lane.
    for (int32 Y=28;Y<=108;Y+=4) if(Y<58 || Y>76) Block(-10,Y,.035,.28,1.6,.03,BayBrass,false);
    for (double X:{-10.,-6.,-2.,2.,6.}) Block(X,24,.035,1.6,.28,.03,BayBrass,false);
    RefreshBridge();
    AnimateEquipment(0);
    BuildHangarPaths();
    if(auto* P=UGameplayStatics::GetPlayerCharacter(this,0))
    {
        P->SetActorLocation(H(-10,114,.92),false,nullptr,ETeleportType::TeleportPhysics);
        if(P->GetController()) P->GetController()->SetControlRotation(FRotator(5,2,0));
    }
}
bool AShipRun::BridgeOccupied() const
{
    return Crew.ContainsByPredicate([this](const FCrew& C)
    {
        const FVector D=C.Feet-H(62.5,60,12);
        return FMath::Abs(D.Y)<325 && FMath::Abs(D.X)<2435 && FMath::Abs(D.Z)<180;
    });
}
void AShipRun::RefreshBridge()
{
    const bool AtA=HangarStage<3, AtB=HangarStage>=4;
    for(int32 I=0;I<4;I++)
    {
        Hangar::Active(Barriers[I].Get(),I<2?!AtA:!AtB);
        Hangar::Active(StaffDoors[I].Get(),HangarStage<(I<2?2:6));
    }
    Span->SetActorEnableCollision(AtA||AtB);
    Span->SetActorLocation(H(62.5+50*(AtA?0.f:AtB?1.f:FMath::SmoothStep(0.f,1.f,Motion)),60,11.85));
}
void AShipRun::AdvanceHangar(int32 Stage)
{
    HangarStage=Stage;
    Motion=0;
    if(Stage==2 || Stage==3 || Stage==4 || Stage==6 || Stage==7 || Stage==17)
    {
        RefreshBridge();
        BuildHangarPaths();
    }
    if(Stage==17)
    {
        for(const auto& Door:Gates)
            if(Door.Room==ERoom::Radio || Door.Room==ERoom::Bridge)
            {
                Open[static_cast<int32>(Door.Room)]=true;
                Door.Actor->SetActorEnableCollision(false);
            }
    }
    if(Stage==18)
    {
        AnimateEquipment(1);
        BayRoot=Assembly(FVector::ZeroVector);
        for(auto& Ref:BayActors)
            if(Ref.IsValid() && !Ref->ActorHasTag(TEXT("HangarInstalledDrive")))
                Ref->AttachToActor(BayRoot.Get(),FAttachmentTransformRules::KeepWorldTransform);
    }
    UE_LOG(LogTemp,Display,TEXT("HANGAR stage %d, nodes %d"),Stage,Path.Num());
}
FVector AShipRun::HangarTarget() const
{
    switch(HangarStage)
    {
    case 0: return H(62.5,111,12);
    case 4: return H(137.5,111,12);
    case 1: case 2: case 3: case 5: return H(108,30,12);
    case 6: return H(12,79);
    case 15: case 16: return H(-7,78);
    case 17: return H(-45,41.3,8);
    default: return H(-23,96);
    }
}
void AShipRun::UseHangar(ACharacter& Player)
{
    const FVector Feet=Hangar::Feet(Player);
    if(AtHelm()) return;
    for (int32 I=0;I<3;I++)
    {
        constexpr double Levels[]={-7,0,12};
        if(FVector::Dist(Feet,H(180,110,Levels[I]))<250)
        {
            Player.GetCharacterMovement()->StopMovementImmediately();
            Player.SetActorLocation(H(180,110,Levels[(I+1)%3]+.93),false,nullptr,ETeleportType::TeleportPhysics);
            Cue(TEXT("motor"),Feet);
            return;
        }
    }
    if(FVector::Dist(Feet,H(12,79))<320 && HangarStage<7)
    {
        if(HangarStage<2) { Hint(TEXT("Register the rigging permit at the booth")); return; }
        if(!CartRunning && CartProgress<1) { CartRunning=true; Cue(TEXT("motor"),Feet); }
        if(HangarStage==6) AdvanceHangar(7);
        return;
    }
    if(FVector::Dist(Feet,HangarTarget())>320 || Motion<1 || HangarStage==3 || (HangarStage==7 && CartProgress<1) || HangarStage==16) return;
    if(HangarStage==2 && BridgeOccupied()) { Hint(TEXT("Crew on span  /  Clear A before shifting")); return; }
    Cue(TEXT("clunk"),Feet);
    if(HangarStage==17)
    {
        Player.GetCharacterMovement()->DisableMovement();
        Player.GetController()->SetControlRotation(FRotator::ZeroRotator);
    }
    AdvanceHangar(HangarStage==5 && CartProgress>=1?7:HangarStage+1);
}
void AShipRun::TickHangar(float Dt,ACharacter& Player)
{
#if !UE_BUILD_SHIPPING
    if(FParse::Param(FCommandLine::Get(),TEXT("HangarReview"))) ReviewHangar(Player);
#endif
    if(AtHelm()) { Depart(Player,Dt); return; }
    for(const auto& Ref:BayActors)
    {
        if(!Ref.IsValid() || !Ref->ActorHasTag(TEXT("HangarSign"))) continue;
        const FVector Delta=Player.GetActorLocation()-Ref->GetActorLocation();
        Ref->SetActorHiddenInGame(Delta.SizeSquared()>FMath::Square(7400.) || Delta.Size2D()<150);
        if(!Ref->IsHidden()) Ref->SetActorRotation(FRotator(0,Delta.Rotation().Yaw,0));
    }
    const bool WasRolling=CartRunning;
    if(CartRunning)
    {
        CartProgress=FMath::Min(1.f,CartProgress+Dt/5);
        if(CartProgress>=1) { CartRunning=false; Cue(TEXT("snap"),H(-23,88)); }
    }
    if(HangarStage==16 && FVector::Dist(Hangar::Feet(Player),HangarTarget())>320)
    {
        AdvanceHangar(15);
        Hint(TEXT("Checkout interrupted  /  Drive locked"));
    }
    const float Seconds=Hangar::Duration[HangarStage];
    Motion=Seconds>0?FMath::Min(1.f,Motion+Dt/Seconds):1.f;
    if(HangarStage==3)
    {
        RefreshBridge();
        if(Motion>=1) AdvanceHangar(4);
    }
    if(HangarStage==7) Motion=CartProgress;
    if(HangarStage==14 && Motion>=1) AdvanceHangar(15);
    if(HangarStage==16 && Motion>=1) { AdvanceHangar(17); HintUntil=0; Cue(TEXT("ring"),Player.GetActorLocation()); }
    AnimateEquipment(Motion);
    if(WasRolling && !CartRunning && HangarStage<17) BuildHangarPaths();
}
void AShipRun::Depart(ACharacter& Player,float Dt)
{
    // Retain the ship reference frame used by the Pennine circuit.
    ForwardMetres+=FMath::Max(0.,HelmInput.Y)*Dt*18;
    Drift=FMath::Clamp(Drift+float(HelmInput.X*Dt*4),-7.f,7.f);
    HelmInput=FVector2D::ZeroVector;
    BayRoot->SetActorLocation(FVector(-ForwardMetres,-Drift,-2*FMath::Min(1.f,ForwardMetres/4))*100);
    if(ForwardMetres<155) return;
    for(int32 I=Crew.Num()-1;I>=0;--I)
    {
        const FVector Pos=Crew[I].Feet;
        if(FMath::Abs(Pos.Y)>1700 || Pos.Z < -700 || FMath::Abs(Pos.X)>4700)
        {
            Crew[I].Body->Destroy();
            Crew.RemoveAtSwap(I);
            ++Remaining;
        }
    }
    ClearHangar(true);
    FloorCells.Reset();
    Path.Reset(); SpawnSites.Reset(); RouteGoal=INDEX_NONE;
    BuildPathGraph();
    bEngines=true;
    Player.GetCharacterMovement()->SetMovementMode(MOVE_Walking);
    Hint(TEXT("Stern clear  /  Radio clearance next"),4);
    UE_LOG(LogTemp,Display,TEXT("HANGAR FLIGHT COMPLETE"));
#if !UE_BUILD_SHIPPING
    if(HangarFrame>0) FPlatformMisc::RequestExit(false);
#endif
}

FString AShipRun::HangarPrompt(const ACharacter& Player) const
{
    if(AtHelm()) return FString::Printf(TEXT("HELM   |   Hold W to depart   /   A D trim   |   %d m to clear"),FMath::CeilToInt(155-ForwardMetres));
    const FVector Feet=Hangar::Feet(Player);
    const FVector Target=HangarTarget();
    const double Distance=FVector::Dist(Target,Feet);
    FString Task=Hangar::Tasks[HangarStage];
    FString Action;
    if(HangarStage>=7 && HangarStage<=14 && Motion>=1) Task=Hangar::Tasks[HangarStage+1];
    if(HangarStage==6 && CartRunning) Task=TEXT("Transfer in progress");
    if(HangarStage==3 || (HangarStage==7 && CartProgress<1) || HangarStage==16 || (HangarStage>=8 && HangarStage<=14 && Motion<1))
    {
        const float Progress=HangarStage==7?CartProgress:Motion;
        Action=FString::Printf(TEXT("%d%%"),FMath::RoundToInt(Progress*100));
    }
    else if(Distance<320)
    {
        if(HangarStage==0 || HangarStage==4) Action=TEXT("[E] Take permit");
        else if(HangarStage==17) Action=TEXT("[E] Take helm");
        else if(HangarStage==2 && BridgeOccupied()) Action=TEXT("Clear crew from A");
        else Action=TEXT("[E] ")+Task;
    }
    else if(HangarStage==17 && Feet.Z < -120) Task=TEXT("Mooring released  /  Climb boarding stair");
    if(FVector::Dist2D(Feet,H(180,110))<245)
        Action=Feet.Z<-1100?TEXT("[E] Lift to assembly"):Feet.Z<0?TEXT("[E] Lift to upper gallery"):TEXT("[E] Lift to service");
    else if(HangarStage<6 && FVector::Dist(Feet,H(12,79))<320)
        Action=HangarStage<2?TEXT("Requires rigging permit"):CartProgress>=1?TEXT("Drive ready at hoist"):CartRunning?TEXT("Cart moving"):TEXT("[E] Send drive west");
    else if(HangarStage<6 && FVector::Dist(Feet,H(-23,96))<320) Action=TEXT("Requires both permits at booth");
    if(Clock<HintUntil) Action=Message;
    if(!Action.IsEmpty()) return Action.StartsWith(TEXT("[E] ")) && Action.Mid(4)==Task?Action:Task+TEXT("\n")+Action;

    FVector Aim=Target;
    if(HangarStage==17 && Feet.Z<-120) Aim=H(-7,68);
    if(HangarStage==0 && Feet.Z<270 && Feet.Z>-1050)
    {
        Task=TEXT("Reach bridge booth  /  W stair via Receiving");
        Aim=H(10,2);
    }
    // Walk the reverse pursuit tree from the destination back toward the
    // player. Point at a visible turn instead of through a closed wall.
    if(HangarStage!=17 || Feet.Z<-120)
    {
        int32 Node=NearestNode(Aim);
        for(int32 N=0;N<Path.Num() && RouteNext.IsValidIndex(Node);++N)
        {
            const FVector Point=Path[Node].Point;
            if(FMath::Abs(Point.Z-Feet.Z)<250 && FVector::Dist2D(Feet,Point)>180 &&
               SightClear(Feet+FVector(0,0,100),Point+FVector(0,0,100)))
            { Aim=Point; break; }
            if(Node==RouteNext[Node]) break;
            Node=RouteNext[Node];
        }
    }
    const double Angle=FMath::FindDeltaAngleDegrees(Player.GetControlRotation().Yaw,(Aim-Feet).Rotation().Yaw);
    const TCHAR* Way=FMath::Abs(Angle)<25?TEXT("AHEAD"):FMath::Abs(Angle)>150?TEXT("BEHIND"):Angle<0?TEXT("LEFT"):TEXT("RIGHT");
    return Task+FString::Printf(TEXT("  |  %s   %d m"),Way,FMath::CeilToInt32(FVector::Dist(Aim,Feet)/100));
}
