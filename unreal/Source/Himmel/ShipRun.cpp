#include "ShipRun.h"

#include "CollisionShape.h"
#include "Components/CapsuleComponent.h"
#include "Components/StaticMeshComponent.h"
#include "Components/TextRenderComponent.h"
#include "Engine/StaticMesh.h"
#include "Engine/World.h"
#include "Engine/StaticMeshActor.h"
#include "EngineUtils.h"
#include "GameFramework/Character.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "GameFramework/PlayerController.h"
#include "Kismet/GameplayStatics.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Sound/SoundAttenuation.h"
#include "Sound/SoundBase.h"
#include "UObject/ConstructorHelpers.h"

namespace
{
    struct FCellSpec
    {
        const TCHAR* Name;
        int32 Capacity;
        int32 Reserve;
        int32 Damage;
        float Interval;
        float Reload;
        int32 Price;
    };

    constexpr FCellSpec Catalogue[] = {
        {TEXT("Dienst 44"), 8, 48, 1, .27f, 1.2f, 0},
        {TEXT("Kurier"), 20, 100, 1, .15f, 1.55f, 450},
        {TEXT("Falkenrot"), 12, 72, 2, .29f, 1.6f, 650},
        {TEXT("Donnerpaar"), 2, 34, 5, .32f, 1.35f, 750},
        {TEXT("Kanzler"), 6, 54, 3, .39f, 1.65f, 850},
        {TEXT("Luchs"), 32, 128, 1, .094f, 1.65f, 1000},
        {TEXT("Fernblick"), 5, 45, 7, .72f, 1.7f, 1150},
        {TEXT("Wachhund"), 7, 56, 5, .49f, 1.95f, 1350},
        {TEXT("Gipfel"), 24, 120, 2, .17f, 1.95f, 1500},
        {TEXT("Eisenwerk"), 48, 144, 2, .142f, 2.52f, 1850},
        {TEXT("Wolkenbruch"), 10, 60, 8, .5f, 1.82f, 2100},
        {TEXT("Kronwerk"), 60, 180, 3, .13f, 2.75f, 2500},
    };

    const FLinearColor Steel(.05f, .095f, .12f);
    const FLinearColor Brass(.64f, .31f, .09f);
    const FLinearColor Amber(1.f, .58f, .15f);
    const FLinearColor Cyan(.1f, .78f, .8f);
    constexpr float GalleryHeight = 620.f;
    constexpr float RoofHeight = 3100.f;
    constexpr float EntryWarning = .87f;

    FVector FeetOf(const ACharacter& Character)
    {
        return Character.GetActorLocation() - FVector(0, 0, Character.GetCapsuleComponent()->GetScaledCapsuleHalfHeight());
    }
}

FVector AShipRun::P(double X, double Y, double Z)
{
    return FVector(-100 * Z, 100 * X, 100 * Y);
}

const TCHAR* AShipRun::RoomName(ERoom Room)
{
    switch (Room)
    {
    case ERoom::Engine: return TEXT("Engine room");
    case ERoom::Radio: return TEXT("Radio room");
    case ERoom::Bridge: return TEXT("Command bridge");
    case ERoom::Lounge: return TEXT("Observation lounge");
    case ERoom::Lab: return TEXT("Research lab");
    default: return TEXT("");
    }
}

int32 AShipRun::GatePrice(ERoom Room)
{
    switch (Room)
    {
    case ERoom::Engine: return 300;
    case ERoom::Bridge: return 400;
    case ERoom::Lounge: return 350;
    default: return 250;
    }
}

AShipRun::AShipRun()
{
    PrimaryActorTick.bCanEverTick = true;
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CubeAsset(TEXT("/Engine/BasicShapes/Cube.Cube"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> SphereAsset(TEXT("/Engine/BasicShapes/Sphere.Sphere"));
    static ConstructorHelpers::FObjectFinder<UStaticMesh> CylinderAsset(TEXT("/Engine/BasicShapes/Cylinder.Cylinder"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> ShapeAsset(TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> CrewAsset(TEXT("/Game/Weather/M_Crew.M_Crew"));
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> EyesAsset(TEXT("/Game/Weather/M_Eyes.M_Eyes"));
    Cube = CubeAsset.Object;
    Sphere = SphereAsset.Object;
    Cylinder = CylinderAsset.Object;
    ShapeMaterial = ShapeAsset.Object;
    CrewMaterial = CrewAsset.Object;
    EyeMaterial = EyesAsset.Object;
}

void AShipRun::BeginPlay()
{
    Super::BeginPlay();
    CueAttenuation = NewObject<USoundAttenuation>(this);
    CueAttenuation->Attenuation.AttenuationShapeExtents = FVector(375, 0, 0);
    CueAttenuation->Attenuation.FalloffDistance = 2050;
    for (const TCHAR* Name : {TEXT("door"), TEXT("ring"), TEXT("clunk"), TEXT("snap"), TEXT("drop"), TEXT("motor"),
        TEXT("voice0"), TEXT("voice1"), TEXT("voice2"), TEXT("voice3"), TEXT("voice4"), TEXT("voice5"), TEXT("voice6")})
    {
        const FString Asset = FString::Printf(TEXT("/Game/Audio/%s.%s"), Name, Name);
        if (USoundBase* Sound = LoadObject<USoundBase>(nullptr, *Asset, nullptr, LOAD_NoWarn))
            Cues.Add(FName(Name), Sound);
    }
    // Continuous collision just above the 16 open grating treads on each
    // flight. Keep the visible steps, side rails and turn landings intact.
    for(int32 Sign:{-1,1})
    for(bool Upper:{false,true})
    for(bool Outer:{false,true})
    {
        const double Side=Upper?-1.:1., High=Upper?6.2:-6.;
        const double Start=Upper?4.6:2., Z=6+16*Sign;
        const double X=Side*(Outer?9.6:6.6);
        const FVector A=P(X,Outer?0.:High,Z+Sign*Start);
        const FVector B=P(X,High*.5,Z+Sign*(Start+4.6));
        const FRotator Rotation=(B-A).Rotation();
        AActor* Walk=Assembly((A+B)*.5+FVector(0,0,10)-Rotation.RotateVector(FVector(0,0,3)));
        Part(Walk,Cube,FVector::ZeroVector,FVector((B-A).Size()/100,2.38,.06),FLinearColor::Black,true);
        Walk->SetActorRotation(Rotation);
        Walk->SetActorHiddenInGame(true);
    }
    // The outer skin is visual only. The walkable decks supply collision.
    for(TActorIterator<AStaticMeshActor> It(GetWorld());It;++It)
    {
        if(It->ActorHasTag(TEXT("Exterior")) || It->ActorHasTag(TEXT("Pennine")))
            It->SetActorEnableCollision(false);
    }
    BuildStations();
    Restart();
}

AActor* AShipRun::Assembly(const FVector& Position, float Yaw) const
{
    FActorSpawnParameters Parameters;
    Parameters.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
    AActor* Actor = GetWorld()->SpawnActor<AActor>(Position, FRotator(0, Yaw, 0), Parameters);
    USceneComponent* Root = NewObject<USceneComponent>(Actor);
    Actor->SetRootComponent(Root);
    Actor->AddInstanceComponent(Root);
    Root->SetMobility(EComponentMobility::Movable);
    Root->RegisterComponent();
    Actor->SetActorLocationAndRotation(Position, FRotator(0, Yaw, 0));
    return Actor;
}

UStaticMeshComponent* AShipRun::Part(AActor* OnActor, UStaticMesh* Mesh, const FVector& Offset,
    const FVector& Scale, const FLinearColor& Tint, bool bCollision) const
{
    UStaticMeshComponent* Component = NewObject<UStaticMeshComponent>(OnActor);
    Component->SetupAttachment(OnActor->GetRootComponent());
    OnActor->AddInstanceComponent(Component);
    Component->SetStaticMesh(Mesh);
    Component->SetMobility(EComponentMobility::Movable);
    Component->SetRelativeLocation(Offset);
    Component->SetRelativeScale3D(Scale);
    Component->SetCollisionProfileName(bCollision ? TEXT("BlockAllDynamic") : TEXT("NoCollision"));
    Component->SetGenerateOverlapEvents(false);
    if (ShapeMaterial)
    {
        UMaterialInstanceDynamic* Material = UMaterialInstanceDynamic::Create(ShapeMaterial, Component);
        Material->SetVectorParameterValue(TEXT("Color"), Tint);
        Component->SetMaterial(0, Material);
    }
    Component->RegisterComponent();
    return Component;
}

void AShipRun::Label(AActor* OnActor, const FVector& Offset, float Yaw, const FString& Text, int32 Size) const
{
    UTextRenderComponent* Component = NewObject<UTextRenderComponent>(OnActor);
    Component->SetupAttachment(OnActor->GetRootComponent());
    OnActor->AddInstanceComponent(Component);
    Component->SetRelativeLocation(Offset);
    Component->SetRelativeRotation(FRotator(0, Yaw, 0));
    Component->SetHorizontalAlignment(EHTA_Center);
    Component->SetVerticalAlignment(EVRTA_TextCenter);
    Component->SetWorldSize(Size);
    Component->SetTextRenderColor(FColor(255, 214, 140));
    Component->SetText(FText::FromString(Text));
    Component->RegisterComponent();
}

void AShipRun::Gate(ERoom Room, const FVector& Position, bool bAlongX)
{
    const float Yaw = bAlongX ? 90.f : 0.f;
    AActor* Panel = Assembly(Position, Yaw);
    Part(Panel, Cube, FVector(0, 0, 144), FVector(.19, 2.94, 2.9), Steel, true);
    for (int32 Index = 0; Index < 12; ++Index)
        Part(Panel, Cube, FVector(0, 0, 11 + 23 * Index), FVector(.22, 2.89, .04), Brass);
    const FString Price = FString::Printf(TEXT("%d PTS"), GatePrice(Room));
    Part(Panel, Cube, FVector(0, 0, 166), FVector(.24, 1.05, .31), Steel);
    Label(Panel, FVector(14, 0, 166), 0, Price, 22);
    Label(Panel, FVector(-14, 0, 166), 180, Price, 22);
    Gates.Add({Room, Panel, Position, bAlongX});
    Stations.Add({EUse::Gate, static_cast<int32>(Room), Position + FVector(0, 0, 145)});
}

void AShipRun::Console(ERoom Room, const FVector& Position)
{
    AActor* Terminal = Assembly(Position);
    const bool bScience = Room == ERoom::Lab;
    Part(Terminal, Cube, FVector(0, 0, 75), FVector(.62, .83, 1.5), Steel);
    Part(Terminal, Cube, FVector(0, 0, 124), FVector(.72, 1.03, .26), Brass);
    Part(Terminal, Cube, FVector(0, 0, 140), FVector(.45, .81, .06), bScience ? Cyan : Amber);
    const FString Name = FString(RoomName(Room)).ToUpper();
    Label(Terminal, FVector(39, 0, 126), 0, Name, 13);
    Label(Terminal, FVector(-39, 0, 126), 180, Name, 13);
    Stations.Add({EUse::Console, static_cast<int32>(Room), Position + FVector(0, 0, 145)});
}

void AShipRun::Stock(int32 Item, const FVector& Position)
{
    AActor* Locker = Assembly(Position);
    Part(Locker, Cube, FVector(0, 0, 85), FVector(.52, 1.05, 1.7), Steel);
    Part(Locker, Cube, FVector(0, 0, 148), FVector(.62, 1.15, .35), Brass);
    const FString Name = Item < 0 ? TEXT("MYSTERY BOX") : FString(Catalogue[Item].Name).ToUpper();
    Label(Locker, FVector(35, 0, 147), 0, Name, 17);
    Label(Locker, FVector(-35, 0, 147), 180, Name, 17);
    Stations.Add({EUse::Stock, Item, Position + FVector(0, 0, 145)});
}

void AShipRun::Lift(const FVector& Landing, int32 Id, int32 Direction)
{
    FLift& Cargo = Lifts[Id];
    Cargo.Landing = Landing;
    Cargo.Car = Assembly(Landing + FVector(0, 0, GalleryHeight));
    Part(Cargo.Car, Cube, FVector(0, 0, -8), FVector(3, 2.86, .16), Steel, true);
    Part(Cargo.Car, Cube, FVector(Direction * 143, 0, 100), FVector(.12, 2.86, 2), Steel, true);
    for (int32 Side : {-1, 1})
    {
        Part(Cargo.Car, Cube, FVector(0, Side * 139, 51), FVector(3, .08, 1.02), Steel, true);
        Part(Cargo.Car, Cube, FVector(0, Side * 139, 105), FVector(3, .14, .11), Brass);
        Part(Cargo.Car, Cube, FVector(Direction * 142, Side * 139, 216), FVector(.15, .15, .29), Amber);
    }
    Label(Cargo.Car, FVector(Direction * 134, 0, 157), Direction < 0 ? 0 : 180, TEXT("CARGO"), 24);
    for (float Height : {GalleryHeight, RoofHeight})
    {
        const FVector Approach = Landing + FVector(-Direction * 192, 0, Height + 132);
        AActor* Flag = Assembly(Approach + FVector(0, 113, 0));
        Part(Flag, Cube, FVector(0, 0, -56), FVector(.12, .2, 1.35), Brass);
        Part(Flag, Cube, FVector(0, 0, 0), FVector(.29, .32, .45), Amber);
        Label(Flag, FVector(0, -18, 0), -90, TEXT("LIFT"), 13);
        Stations.Add({EUse::Lift, Id, Approach});
        AActor* Barrier = Assembly(Landing + FVector(-Direction * (Height == RoofHeight ? 150 : 200), 0, Height));
        Part(Barrier, Cube, FVector(0, 0, 58), FVector(.09, 2.45, 1.16), Steel, true);
        for (int32 Bar = 0; Bar < 4; ++Bar)
            Part(Barrier, Cube, FVector(0, 0, 18 + Bar * 27), FVector(.13, 2.45, .055), Brass);
        if (Height == RoofHeight)
            Cargo.RoofGate = Barrier;
        else
            Cargo.GalleryGate = Barrier;
    }
}

void AShipRun::BuildStations()
{
    Gate(ERoom::Engine, P(4, -6, -2), true);
    Gate(ERoom::Engine, P(-4, -6, -2), true);
    Gate(ERoom::Engine, P(0, -6, -6), false);
    Gate(ERoom::Engine, P(0, -6, 2), false);
    Gate(ERoom::Lounge, P(11, 0, -8.3), false);
    Gate(ERoom::Lounge, P(11, 0, 20.3), false);
    Gate(ERoom::Lounge, P(6.5, 0, 0), true);
    Gate(ERoom::Lab, P(0, 0, 30), false);
    Gate(ERoom::Radio, P(0, 0, -12), false);
    Gate(ERoom::Bridge, P(0, 0, -25), false);

    Console(ERoom::Engine, P(1.9, -6, -4.6));
    Console(ERoom::Radio, P(-2.5, 0, -19));
    Console(ERoom::Bridge, P(0, 0, -40.7));
    Console(ERoom::Lab, P(-2.5, 0, 39));
    Console(ERoom::Lounge, P(12.7, 0, 3));

    Stock(1, P(-1.03, 0, 19));
    Stock(3, P(-13.25, 0, 2.8));
    Stock(5, P(3.4, 0, -35.76));
    Stock(7, P(13.25, 0, 2.8));
    Stock(-1, P(1.04, 0, 9));
    Stock(0, P(1.03, 0, 27));

    Lift(P(6, 0, -13.5), 0, 1);
    Lift(P(6, 0, 25.5), 1, -1);
    AActor* RailDrum = Assembly(P(-7, 31, 7.2));
    Part(RailDrum, Cylinder, FVector(0, 0, 53), FVector(.56, .56, 1.06), Brass);
    Part(RailDrum, Cylinder, FVector(0, 0, 111), FVector(.63, .63, .13), Steel);
    Stations.Add({EUse::Rappel, 0, P(-7, 32.3, 7.2)});
}

void AShipRun::BuildPathGraph()
{
    Slopes.Reset();
    auto Node = [&](double X, double Y, double Z)
    {
        const FVector Position = P(X, Y, Z);
        const int32 Existing = Path.IndexOfByPredicate([&](const FPathNode& Other)
        {
            return Other.Point.Equals(Position, 1);
        });
        return Existing == INDEX_NONE ? Path.Add({Position, {}}) : Existing;
    };
    auto Connect = [&](int32 A, int32 B)
    {
        Path[A].Neighbors.AddUnique(B);
        Path[B].Neighbors.AddUnique(A);
    };
    auto Lane = [&](std::initializer_list<FVector> PointsInMeters)
    {
        int32 Previous = INDEX_NONE;
        for (const FVector& Point : PointsInMeters)
        {
            const int32 Current = Node(Point.X, Point.Y, Point.Z);
            if (Previous != INDEX_NONE)
                Connect(Previous, Current);
            Previous = Current;
        }
    };

    Lane({{0, 0, 39}, {0, 0, 33.5}, {0, 0, 28}, {0, 0, 22}, {0, 0, 15.5}, {0, 0, 7}, {0, 0, 4},
        {-3.45, 0, 3.45}, {-4, 0, 0}, {-3.45, 0, -3.45}, {0, 0, -4}, {3.45, 0, -3.45},
        {4, 0, 0}, {3.45, 0, 3.45}, {0, 0, 4}});
    Lane({{0, 0, -4}, {0, 0, -7}, {0, 0, -10}, {0, 0, -13.5}, {0, 0, -20.4}, {0, 0, -23},
        {0, 0, -27.5}, {0, 0, -40}});
    Lane({{-4, 0, 0}, {-8, 0, 0}, {-11, 0, 0}});
    Lane({{4, 0, 0}, {8, 0, 0}, {11, 0, 0}});
    for (double Side : {-1.0, 1.0})
    {
        Lane({{11 * Side, 0, -10}, {11 * Side, 0, -6.8}, {11 * Side, 0, 0},
            {11 * Side, 0, 18.8}, {11 * Side, 0, 22}});
        Lane({{0, 0, -10}, {9.6 * Side, 0, -10}, {11 * Side, 0, -10}});
        Lane({{0, 0, 22}, {9.6 * Side, 0, 22}, {11 * Side, 0, 22}});
        Lane({{9.6 * Side, 6.2, -10}, {9.6 * Side, 6.2, 6}, {9.6 * Side, 6.2, 22}});
        Lane({{6 * Side, -6, -10}, {6 * Side, -6, -2}, {6 * Side, -6, 6},
            {6 * Side, -6, 14}, {6 * Side, -6, 22}});
        Lane({{6 * Side, -6, -2}, {0, -6, -2}});
        Lane({{6 * Side, -6, 14}, {0, -6, 14}});
        Lane({{6 * Side, 31, -10}, {6 * Side, 31, 6}, {6 * Side, 31, 22}});
    }
    Lane({{0, -6, -10}, {0, -6, -2}, {0, -6, 6}, {0, -6, 14}, {0, -6, 22}});
    Lane({{0, 31, -16}, {0, 31, -10}});
    Lane({{0, 31, 22}, {0, 31, 28}});

    for (int32 Sign : {-1, 1})
    {
        const double Z = 6 + 16 * Sign;
        for (bool bUpper : {false, true})
        {
            const double Side = bUpper ? -1 : 1;
            const double Target = bUpper ? 6.2 : -6.0;
            const double Start = bUpper ? 4.6 : 2.0;
            const double End = bUpper ? 9.2 : 6.6;
            const double Turn = Z + Sign * (End + 1.25);
            for(bool Outer:{false,true})
            {
                const double X=(Outer?9.6:6.6)*Side;
                Slopes.Add({P(X,Outer?0.:Target,Z+Sign*Start),P(X,Target*.5,Z+Sign*End),119});
            }
            Lane({{9.6 * Side, 0, Z}, {9.6 * Side, 0, Z + Sign * Start},
                {9.6 * Side, Target * .5, Z + Sign * End}, {9.6 * Side, Target * .5, Turn},
                {6.6 * Side, Target * .5, Turn}, {6.6 * Side, Target * .5, Z + Sign * End},
                {6.6 * Side, Target, Z + Sign * Start}, {6.6 * Side, Target, Z}});
            if (bUpper)
                Lane({{-9.6, 6.2, Z}, {-6.6, 6.2, Z}, {0, 6.2, Z}, {6, 6.2, Z}, {9.6, 6.2, Z}});
            else
                Lane({{-6, -6, Z}, {0, -6, Z}, {6, -6, Z}, {6.6, -6, Z}});
        }
        Lane({{-6, 31, Z}, {0, 31, Z}, {6, 31, Z}});
        FLift& Cargo = Lifts[Sign < 0 ? 0 : 1];
        const double CageZ = Z + 3.5 * Sign;
        const double RoofArrivalZ = Z + 2.35 * Sign;
        Lane({{6, 6.2, Z}, {6, 6.2, CageZ}});
        Lane({{6, 31, Z}, {6, 31, RoofArrivalZ}, {6, 31, CageZ}});
        Cargo.GalleryNode = Node(6, 6.2, CageZ);
        Cargo.RoofNode = Node(6, 31, CageZ);
        Connect(Cargo.GalleryNode, Cargo.RoofNode);
    }
    Lane({{-6, -6, 6}, {0, -6, 6}, {6, -6, 6}});
    Lane({{-6, 31, 6}, {0, 31, 6}, {6, 31, 6}});

    for (const FVector& Spot : {FVector(0, 0, 7), FVector(0, 0, -7), FVector(11, 0, 22),
        FVector(-11, 0, 22), FVector(0, 0, 15.5), FVector(-11, 0, -10), FVector(11, 0, -10),
        FVector(0, 0, 28), FVector(-11, 0, 18.8), FVector(-11, 0, -6.8), FVector(11, 0, -6.8),
        FVector(11, 0, 18.8), FVector(0, 0, 39), FVector(0, 0, -20.4), FVector(0, 0, -40)})
        SpawnSites.Add(Node(Spot.X, Spot.Y, Spot.Z));

    for (double Height : {-6.0, 6.2, 31.0})
    {
        const double Side = Height == 6.2 ? 9.6 : 6;
        for (double Z : {-10.0, 6.0, 22.0})
            for (double X : {-Side, Side})
                SpawnSites.Add(Node(X, Height, Z));
    }
}

bool AShipRun::SightClear(const FVector& Start, const FVector& End) const
{
    FCollisionQueryParams Query(SCENE_QUERY_STAT(ShipRunSight), false);
    Query.AddIgnoredActor(this);
    if (const ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0))
        Query.AddIgnoredActor(Player);
    return !GetWorld()->LineTraceTestByChannel(Start, End, ECC_Visibility, Query);
}

int32 AShipRun::NearestNode(const FVector& Point) const
{
    const FVector Eye(0, 0, 86);
    int32 Closest = INDEX_NONE;
    double Best = TNumericLimits<double>::Max();
    double BestClear = TNumericLimits<double>::Max();
    int32 ClosestClear = INDEX_NONE;
    auto Consider=[&](int32 Index)
    {
        const FVector Offset = Path[Index].Point - Point;
        const double Distance = Offset.SizeSquared2D() + 9 * FMath::Square(Offset.Z);
        if (Distance < Best)
        {
            Closest = Index;
            Best = Distance;
        }
        if (FMath::Abs(Offset.Z) < 140 && Distance < BestClear &&
            SightClear(Point + Eye, Path[Index].Point + Eye))
        {
            ClosestClear = Index;
            BestClear = Distance;
        }
    };
    if (Docked() && !FloorCells.IsEmpty())
    {
        const FIntPoint Cell(FMath::FloorToInt32(Point.X/200.),FMath::FloorToInt32(Point.Y/200.));
        for(int32 R=0;R<=6;++R)
        {
            for(int32 X=-R;X<=R;++X)
            for(int32 Y=-R;Y<=R;++Y)
            {
                if(FMath::Max(FMath::Abs(X),FMath::Abs(Y))!=R) continue;
                for(auto It=FloorCells.CreateConstKeyIterator(Cell+FIntPoint(X,Y));It;++It) Consider(It.Value());
            }
            if(BestClear<FMath::Square(R*200.)) break;
        }
    }
    else for(int32 I=0;I<Path.Num();++I) Consider(I);
    return ClosestClear != INDEX_NONE ? ClosestClear : Closest;
}

void AShipRun::UpdateRoute(int32 Goal)
{
    uint32 GatesMask = 0;
    for (int32 Index = 0; Index < UE_ARRAY_COUNT(Open); ++Index)
        if (Open[Index])
            GatesMask |= 1u << Index;
    if (Goal == RouteGoal && GatesMask == RouteGates && RouteNext.Num() == Path.Num())
        return;
    RouteGoal = Goal;
    RouteGates = GatesMask;
    RouteNext.Init(INDEX_NONE, Path.Num());
    if (Goal == INDEX_NONE)
        return;
    RouteNext[Goal] = Goal;

    TArray<double, TInlineAllocator<128>> Distances;
    TBitArray<> Visited(false, Path.Num());
    Distances.Init(TNumericLimits<double>::Max(), Path.Num());
    Distances[Goal] = 0;

    struct FEntry { double Cost; int32 Id; };
    auto Lower=[](const FEntry& A,const FEntry& B){return A.Cost<B.Cost;};
    TArray<FEntry> Queue;
    Queue.HeapPush(FEntry{0,Goal},Lower);
    while (!Queue.IsEmpty())
    {
        FEntry Entry;
        Queue.HeapPop(Entry,Lower,EAllowShrinking::No);
        const int32 Node=Entry.Id;
        if(Visited[Node]) continue;
        const double Best=Entry.Cost;
        Visited[Node]=true;
        for (const int32 Neighbor : Path[Node].Neighbors)
        {
            const FVector A = Path[Node].Point;
            const FVector B = Path[Neighbor].Point;
            const double Length = FVector::Distance(A, B);
            const double Cost = Best + Length;
            if (Visited[Neighbor] || Cost >= Distances[Neighbor])
                continue;

            bool bBlocked = false;
            for (const FGate& Door : Gates)
            {
                if (Docked()) break;
                if (Open[static_cast<int32>(Door.Room)])
                    continue;
                const FVector Center = Door.ClosedPosition + FVector(0, 0, 75);
                const FVector Extent = Door.bDoorAlongX ? FVector(148, 19, 80) : FVector(19, 148, 80);
                if (FMath::LineBoxIntersection(FBox(Center - Extent, Center + Extent),
                    A + FVector(0, 0, 75), B + FVector(0, 0, 75), B - A))
                {
                    bBlocked = true;
                    break;
                }
            }
            if (!bBlocked)
            {
                Distances[Neighbor] = Cost;
                RouteNext[Neighbor] = Node;
                Queue.HeapPush(FEntry{Cost,Neighbor},Lower);
            }
        }
    }
}

void AShipRun::Restart()
{
    for (const FCrew& Enemy : Crew)
        Enemy.Body->Destroy();
    for (const FFall& Fall : Fallen)
        Fall.Body->Destroy();
    Crew.Reset();
    Fallen.Reset();
    for (bool& Door : Open)
        Door = false;
    for (const FGate& Door : Gates)
    {
        Door.Actor->SetActorLocation(Door.ClosedPosition);
        Door.Actor->SetActorHiddenInGame(false);
        Door.Actor->SetActorEnableCollision(true);
    }
    for (FLift& Cargo : Lifts)
    {
        Cargo.Height = Cargo.Target = GalleryHeight;
        Cargo.bPlayerAboard = false;
        if (Cargo.Car)
            Cargo.Car->SetActorLocation(Cargo.Landing + FVector(0, 0, GalleryHeight));
        Cargo.GalleryGate->SetActorHiddenInGame(true);
        Cargo.GalleryGate->SetActorEnableCollision(false);
        Cargo.RoofGate->SetActorHiddenInGame(false);
        Cargo.RoofGate->SetActorEnableCollision(true);
    }
    for (int32 Index = 0; Index < UE_ARRAY_COUNT(Cells); ++Index)
    {
        Cells[Index] = {};
        Purchased[Index] = false;
    }
    ActiveCell = 0;
    Secondary = INDEX_NONE;
    Prize = INDEX_NONE;
    Cells[0] = {Catalogue[0].Capacity, Catalogue[0].Reserve};
    Purchased[0] = true;
    Wave = Points = Defeated = RadioLocks = Serial = BeaconWave = 0;
    Clock = RadioStart = FireReadyAt = ReloadAt = SupplyReadyAt = SupplyExpiresAt = 0;
    SpawnAt = BreakUntil = ProtectedUntil = HintUntil = 0;
    bEngines = bCourse = bBeacon = bInsideLounge = false;
    SwingStarted = -1;
    bContactPending = false;
    RappelStart = -1;
    Health = MaxHealth = 100;
    if (ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0))
    {
        Player->GetCharacterMovement()->StopMovementImmediately();
        Player->GetCharacterMovement()->SetMovementMode(MOVE_Walking);
        const FVector Start = P(0, 0, 24) + FVector(0, 0, Player->GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 3);
        Player->SetActorLocationAndRotation(Start, FRotator::ZeroRotator, false, nullptr, ETeleportType::TeleportPhysics);
        if (AController* Controller = Player->GetController())
            Controller->SetControlRotation(FRotator::ZeroRotator);
    }
    ClearHangar(false);
    if (FParse::Param(FCommandLine::Get(), TEXT("ShipReview")) || FParse::Param(FCommandLine::Get(), TEXT("Onboard")))
    {
        Path.Reset(); SpawnSites.Reset(); RouteGoal=INDEX_NONE;
        BuildPathGraph();
    }
    else StartHangar();
    BeginWave();
}

void AShipRun::Hint(const FString& Text, float Duration)
{
    Message = Text;
    HintUntil = Clock + Duration;
}

void AShipRun::Cue(FName Name, const FVector& Position, float Volume) const
{
    if (const TObjectPtr<USoundBase>* Sound = Cues.Find(Name))
        UGameplayStatics::PlaySoundAtLocation(this, Sound->Get(), Position, FRotator::ZeroRotator, Volume,
            1.f, 0.f, CueAttenuation);
}

bool AShipRun::Spend(int32 Price)
{
    if (Points < Price)
    {
        Hint(FString::Printf(TEXT("Need %d more points"), Price - Points));
        return false;
    }
    Points -= Price;
    return true;
}

void AShipRun::Resupply()
{
    Cells[0] = {Catalogue[0].Capacity, Catalogue[0].Reserve};
    if (Secondary != INDEX_NONE)
        Cells[Secondary] = {Catalogue[Secondary].Capacity, Catalogue[Secondary].Reserve};
    ReloadAt = 0;
}

const AShipRun::FStation* AShipRun::Nearby(const ACharacter& Player, bool bStockOnly) const
{
    FVector Eye;
    FRotator Aim;
    Player.GetActorEyesViewPoint(Eye, Aim);
    const FStation* Best = nullptr;
    double BestScore = TNumericLimits<double>::Max();
    for (const FStation& Station : Stations)
    {
        if (bStockOnly && (Station.Use != EUse::Stock || Station.Id < 0))
            continue;
        if (Station.Use == EUse::Gate && Open[Station.Id])
            continue;
        if (Station.Use == EUse::Console)
        {
            const ERoom Room = static_cast<ERoom>(Station.Id);
            if ((Room == ERoom::Engine && bEngines) || (Room == ERoom::Radio && RadioLocks == 3) ||
                (Room == ERoom::Bridge && bCourse) || (Room == ERoom::Lab && MaxHealth > 100))
                continue;
        }
        const FVector Offset = Station.Position - Eye;
        const double Range = Offset.Size2D();
        const float Limit = Station.Use == EUse::Lift ? 336 : Station.Use == EUse::Gate ? 267 : 225;
        if (FMath::Abs(Offset.Z) > 180 || Range > Limit)
            continue;
        const double Facing = FVector::DotProduct(Aim.Vector().GetSafeNormal2D(), Offset.GetSafeNormal2D());
        if (Facing < -.25 && Range > 106 && Station.Use != EUse::Lift && !bStockOnly)
            continue;

        const double Score = Range + 72 * (1 - Facing);
        if (Score < BestScore)
        {
            Best = &Station;
            BestScore = Score;
        }
    }
    return Best;
}

bool AShipRun::SignalAligned() const
{
    constexpr float Period[] = {2.8f, 2.45f, 2.1f};
    constexpr int32 Center[] = {6, 10, 7};
    if (RadioLocks >= 3)
        return false;
    const int32 Cursor = FMath::FloorToInt(FMath::Fmod(Clock - RadioStart, Period[RadioLocks]) * 15 / Period[RadioLocks]);
    return FMath::Abs(Cursor - Center[RadioLocks]) <= 1;
}

FString AShipRun::RadioMeter() const
{
    constexpr float Period[] = {2.8f, 2.45f, 2.1f};
    constexpr int32 Center[] = {6, 10, 7};
    if (RadioLocks >= 3)
        return TEXT("Clearance decoded");
    const int32 Cursor = FMath::FloorToInt(FMath::Fmod(Clock - RadioStart, Period[RadioLocks]) * 15 / Period[RadioLocks]);
    FString Meter;
    for (int32 Index = 0; Index < 15; ++Index)
        Meter.AppendChar(Index == Cursor ? 'O' : FMath::Abs(Index - Center[RadioLocks]) <= 1 ? '=' : '-');
    return FString::Printf(TEXT("RADIO %d/3   [%s]   %s"), RadioLocks, *Meter,
        SignalAligned() ? TEXT("PRESS E NOW") : TEXT("Press E when O reaches the band"));
}

void AShipRun::UseConsole(ERoom Room)
{
    switch (Room)
    {
    case ERoom::Engine:
        bEngines = true;
        Resupply();
        Cue(TEXT("motor"), P(1.9, -4.6, -4.6), .36f);
        Hint(TEXT("ENGINES ONLINE  |  Double damage, cells restored, +250 pts"), 4);
        break;
    case ERoom::Radio:
        if (!SignalAligned())
        {
            Hint(TEXT("Missed the band. Try the next sweep."), 1.0f);
            return;
        }
        ++RadioLocks;
        RadioStart = Clock;
        Cue(TEXT("ring"), P(-2.5, 1.45, -19), .72f);
        if (RadioLocks < 3)
            return;
        Hint(TEXT("CLEARANCE DECODED  |  Navigation codes received, +250 pts"), 4);
        break;
    case ERoom::Bridge:
        if (!bEngines || RadioLocks < 3)
        {
            Hint(!bEngines ? TEXT("Engine power required") : TEXT("Decode flight clearance in the radio room"));
            return;
        }
        bCourse = true;
        Cue(TEXT("ring"), P(0, 1.45, -40.7), .8f);
        Hint(TEXT("COURSE LOCKED  |  Hold the observation lounge for one full wave, +250 pts"), 4);
        break;
    case ERoom::Lab:
        Health = MaxHealth = 150;
        Cue(TEXT("ring"), P(-2.5, 1.45, 39), .8f);
        Hint(TEXT("SERUM ACQUIRED  |  Maximum health increased to 150"), 4);
        return;
    case ERoom::Lounge:
        Hint(bBeacon ? TEXT("The distress signal is transmitting") : bCourse ?
            TEXT("Stay inside until the next full wave ends") : TEXT("Set the course at the helm to prepare the beacon"));
        return;
    default:
        return;
    }
    Points += 250;
}

void AShipRun::UseStock(int32 Item)
{
    if (Item < 0)
    {
        if (Prize != INDEX_NONE)
        {
            if (Clock < SupplyReadyAt)
                return;
            Secondary = ActiveCell = Prize;
            if (Cells[Prize].Charge < 0 || !Purchased[Prize])
                Cells[Prize] = {Catalogue[Prize].Capacity, Catalogue[Prize].Reserve};
            Prize = INDEX_NONE;
            ReloadAt = 0;
            Hint(FString::Printf(TEXT("%s equipped  |  Q swaps cells"), Catalogue[ActiveCell].Name));
        }
        else if (Spend(600))
        {
            Cue(TEXT("clunk"), P(1.04, 1.4, 9), .78f);
            do
            {
                Prize = FMath::RandRange(1, static_cast<int32>(UE_ARRAY_COUNT(Catalogue)) - 1);
            } while (Prize == Secondary);
            SupplyReadyAt = Clock + 1.7f;
            SupplyExpiresAt = SupplyReadyAt + 12;
            Hint(TEXT("Mystery box drawing..."), 1.7f);
        }
        return;
    }
    if (Item == ActiveCell)
    {
        Refill();
        return;
    }
    if (!Purchased[Item] && Item != Secondary)
    {
        if (!Spend(Catalogue[Item].Price))
            return;
        Purchased[Item] = true;
        Cells[Item] = {Catalogue[Item].Capacity, Catalogue[Item].Reserve};
    }
    if (Item != 0)
        Secondary = Item;
    ActiveCell = Item;
    ReloadAt = 0;
    Hint(FString::Printf(TEXT("%s equipped  |  Q swaps cells"), Catalogue[Item].Name));
}

void AShipRun::Refill()
{
    const ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0);
    if (!Player || Health <= 0 || !Nearby(*Player, true))
        return;
    if (Cells[0].Charge == 0 && Cells[0].Reserve == 0 &&
        (Secondary == INDEX_NONE || (Cells[Secondary].Charge == 0 && Cells[Secondary].Reserve == 0)))
    {
        ActiveCell = 0;
        Cells[0].Charge = Catalogue[0].Capacity;
        ReloadAt = 0;
        Hint(TEXT("Emergency starter supply"));
        return;
    }
    const FCellSpec& Spec = Catalogue[ActiveCell];
    FCell& Cell = Cells[ActiveCell];
    if (Cell.Charge == Spec.Capacity && Cell.Reserve == Spec.Reserve)
        Hint(TEXT("Cells already full"));
    else if (Spend(ActiveCell == 0 ? 100 : 150))
    {
        Cell = {Spec.Capacity, Spec.Reserve};
        ReloadAt = 0;
        Hint(TEXT("Cells replenished"));
    }
}

void AShipRun::Swap()
{
    if (Health > 0 && Secondary != INDEX_NONE)
    {
        ActiveCell = ActiveCell == 0 ? Secondary : 0;
        ReloadAt = 0;
    }
}

float AShipRun::RechargePhase() const
{
    return ReloadAt > 0 ? FMath::Clamp(1.f-(ReloadAt-Clock)/Catalogue[ActiveCell].Reload,0.f,1.f) : 0.f;
}

void AShipRun::Reload()
{
    const FCell& Cell = Cells[ActiveCell];
    if (ShowEquipment() && !Swinging() && ReloadAt <= 0 && Cell.Charge < Catalogue[ActiveCell].Capacity && Cell.Reserve > 0)
        ReloadAt = Clock + Catalogue[ActiveCell].Reload;
}

void AShipRun::UseLift(int32 Id, ACharacter& Player)
{
    FLift& Cargo = Lifts[Id];
    if (!FMath::IsNearlyEqual(Cargo.Height, Cargo.Target))
        return;

    const FVector Feet = FeetOf(Player);
    const float Floor = Feet.Z > (RoofHeight + GalleryHeight) * .5f ? RoofHeight : GalleryHeight;
    if (!FMath::IsNearlyEqual(Cargo.Height, Floor))
    {
        Cargo.Target = Floor;
        Cue(TEXT("motor"), Cargo.Car->GetActorLocation(), .25f);
        return;
    }
    const FVector Delta = Feet - Cargo.Car->GetActorLocation();
    if (FMath::Abs(Delta.X) > 108 || FMath::Abs(Delta.Y) > 106)
    {
        Hint(TEXT("Step aboard the cargo cage"));
        return;
    }
    Player.GetCharacterMovement()->StopMovementImmediately();
    Player.GetCharacterMovement()->DisableMovement();
    Cargo.bPlayerAboard = true;
    Cargo.Target = Floor == RoofHeight ? GalleryHeight : RoofHeight;
    Cue(TEXT("motor"), Cargo.Car->GetActorLocation(), .31f);
}

void AShipRun::Interact()
{
    if (Health <= 0)
    {
        Restart();
        return;
    }
    ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0);
    if (!Player || RappelStart >= 0)
        return;
    if (Docked()) { UseHangar(*Player); return; }
    for (const FLift& Cargo : Lifts)
        if (Cargo.bPlayerAboard)
            return;
    const FStation* Station = Nearby(*Player);
    if (!Station)
        return;
    switch (Station->Use)
    {
    case EUse::Gate:
    {
        const ERoom Room = static_cast<ERoom>(Station->Id);
        if (Spend(GatePrice(Room)))
        {
            Cue(TEXT("door"), Station->Position, .9f);
            Open[Station->Id] = true;
            for (const FGate& Door : Gates)
                if (Door.Room == Room)
                    Door.Actor->SetActorEnableCollision(false);
            Hint(FString::Printf(TEXT("%s unlocked  |  All shutters released"), RoomName(Room)));
        }
        break;
    }
    case EUse::Console:
        if (Open[Station->Id])
            UseConsole(static_cast<ERoom>(Station->Id));
        break;
    case EUse::Stock:
        UseStock(Station->Id);
        break;
    case EUse::Lift:
        UseLift(Station->Id, *Player);
        break;
    case EUse::Rappel:
        Player->GetCharacterMovement()->StopMovementImmediately();
        Player->GetCharacterMovement()->DisableMovement();
        RappelOrigin = FeetOf(*Player);
        RappelAim = Player->GetControlRotation();
        RappelStart = Clock;
        break;
    }
}

FString AShipRun::StationPrompt(const FStation& Station) const
{
    switch (Station.Use)
    {
    case EUse::Gate:
    {
        const ERoom Room = static_cast<ERoom>(Station.Id);
        return FString::Printf(TEXT("[E] Open %s  |  %d pts"), RoomName(Room), GatePrice(Room));
    }
    case EUse::Console:
        switch (static_cast<ERoom>(Station.Id))
        {
        case ERoom::Engine: return TEXT("[E] Start engines");
        case ERoom::Radio: return RadioMeter();
        case ERoom::Bridge: return TEXT("[E] Set course");
        case ERoom::Lounge: return TEXT("[E] Check beacon");
        case ERoom::Lab: return TEXT("[E] Take serum  |  +50 max HP");
        default: return FString();
        }
    case EUse::Stock:
        if (Station.Id < 0)
        {
            if (Prize == INDEX_NONE)
                return TEXT("[E] Mystery box  |  600 pts");
            if (Clock < SupplyReadyAt)
                return TEXT("MYSTERY BOX  |  Drawing...");
            return FString::Printf(TEXT("[E] Take %s  |  %ds to claim"), Catalogue[Prize].Name,
                FMath::CeilToInt(SupplyExpiresAt - Clock));
        }
        if (Station.Id == ActiveCell)
            return FString::Printf(TEXT("[E/G] Refill %s  |  %d pts"), Catalogue[ActiveCell].Name, ActiveCell == 0 ? 100 : 150);
        if (Purchased[Station.Id] || Station.Id == Secondary)
            return FString::Printf(TEXT("[E] Equip %s  |  Free  /  [G] Refill active cells"), Catalogue[Station.Id].Name);
        return FString::Printf(TEXT("[E] %s  |  %d pts  /  [G] Refill active cells"), Catalogue[Station.Id].Name, Catalogue[Station.Id].Price);
    case EUse::Lift:
    {
        const FLift& Cargo = Lifts[Station.Id];
        if (!FMath::IsNearlyEqual(Cargo.Height, Cargo.Target))
            return TEXT("Cargo elevator in transit");
        const bool bRoof = Station.Position.Z > 1900;
        if ((bRoof ? RoofHeight : GalleryHeight) != Cargo.Height)
            return TEXT("[E] Call cargo elevator");
        if (const ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0))
        {
            const FVector Delta = Player->GetActorLocation() - Cargo.Car->GetActorLocation();
            if (FMath::Abs(Delta.X) <= 108 && FMath::Abs(Delta.Y) <= 106)
                return bRoof ? TEXT("[E] Ride to upper gallery") : TEXT("[E] Ride to roof");
        }
        return TEXT("Step aboard the cargo elevator");
    }
    case EUse::Rappel:
        return TEXT("[E] Rappel to port lounge");
    }
    return FString();
}

void AShipRun::Pulse()
{
    if (!ShowEquipment() || Swinging() || Clock < FireReadyAt || ReloadAt > 0)
        return;
    if (Cells[ActiveCell].Charge == 0)
    {
        Reload();
        if (ReloadAt <= 0)
            Hint(TEXT("Cells empty  |  G at a supply locker"));
        return;
    }
    APlayerController* Controller = UGameplayStatics::GetPlayerController(this, 0);
    if (!Controller)
        return;
    FVector Eye;
    FRotator Aim;
    Controller->GetPlayerViewPoint(Eye, Aim);
    const FVector Forward = Aim.Vector();
    const FVector Far = Eye + Forward * 3700;
    FCollisionQueryParams Query(SCENE_QUERY_STAT(ShipRunPulse), false);
    Query.AddIgnoredActor(Controller->GetPawn());
    FHitResult WorldHit;
    const bool bHitWorld = GetWorld()->LineTraceSingleByChannel(WorldHit, Eye, Far, ECC_Visibility, Query);
    const FVector End = bHitWorld ? WorldHit.ImpactPoint : Far;
    double Best = FVector::Distance(Eye, End);
    int32 Hit = INDEX_NONE;
    bool bCritical = false;
    auto Test = [&](int32 Index, const FVector& Center, double Radius, bool bHead)
    {
        const FVector Offset = Center - Eye;
        const double Along = FVector::DotProduct(Offset, Forward);
        const double OffsetSquared = Offset.SizeSquared() - Along * Along;
        if (Along <= 0 || OffsetSquared > Radius * Radius)
            return;
        const double Entry = Along - FMath::Sqrt(Radius * Radius - OffsetSquared);
        if (Entry > 0 && Entry < Best)
        {
            Best = Entry;
            Hit = Index;
            bCritical = bHead;
        }
    };
    for (int32 Index = 0; Index < Crew.Num(); ++Index)
    {
        const FCrew& Enemy = Crew[Index];
        if (Enemy.Emergence > 0)
            continue;
        Test(Index, Enemy.Feet + FVector(0, 0, 157), 19, true);
        Test(Index, Enemy.Feet + FVector(0, 0, 112), 33, false);
        Test(Index, Enemy.Feet + FVector(0, 0, 68), 30, false);
        Test(Index, Enemy.Feet + FVector(0, 0, 32), 23, false);
    }

    --Cells[ActiveCell].Charge;
    ++PulseCount;
    FireReadyAt = Clock + Catalogue[ActiveCell].Interval;
    if (Hit != INDEX_NONE)
        DamageCrew(Hit, Catalogue[ActiveCell].Damage * (bEngines ? 2 : 1) * (bCritical ? 2 : 1), bCritical);
    if (Cells[ActiveCell].Charge == 0)
        Reload();
}

void AShipRun::Melee()
{
    if (!ShowEquipment() || MeleeAge() < .62f) return;
    SwingStarted = Clock;
    bContactPending = true;
    // A close strike interrupts a recharge without spending a cell.
    ReloadAt = 0;
}

void AShipRun::LandMelee(const ACharacter& Player)
{
    const FVector Origin = FeetOf(Player);
    const FVector Forward = Player.GetControlRotation().Vector().GetSafeNormal2D();
    const FVector Chest(0,0,108);
    double Best = 196;
    int32 Target = INDEX_NONE;
    for (int32 I=0; I<Crew.Num(); ++I)
    {
        const FCrew& Enemy = Crew[I];
        const FVector Offset = Enemy.Feet-Origin;
        const double Distance = Offset.Size2D();
        if (Enemy.Emergence>0 || Distance>Best || FMath::Abs(Offset.Z)>104 ||
            FVector::DotProduct(Forward,Offset)<Distance*.53 ||
            !SightClear(Origin+Chest,Enemy.Feet+Chest)) continue;
        Best = Distance;
        Target = I;
    }
    if (Target!=INDEX_NONE) DamageCrew(Target,2,false);
}

void AShipRun::DamageCrew(int32 Index, int32 Damage, bool bCritical)
{
    FCrew& Enemy = Crew[Index];
    Enemy.HP -= Damage;
    Enemy.Windup = 0;
    Enemy.Recovery = .16f;
    if (Enemy.HP <= 0)
    {
        Cue(TEXT("drop"), Enemy.Feet + FVector(0, 0, 100), .45f);
        const int32 Reward = bCritical ? 150 : 100;
        Points += Reward;
        ++Defeated;
        Hint(FString::Printf(TEXT("%s  |  +%d pts"), bCritical ? TEXT("Critical defeat") : TEXT("Crew defeated"), Reward), .85f);
        Enemy.Visual.BeginFall(bCritical);
        Fallen.Add({Enemy.Body, MoveTemp(Enemy.Visual), 0});
        Crew.RemoveAtSwap(Index);
    }
    else
    {
        Enemy.LastHit = Clock;
        Cue(TEXT("snap"), Enemy.Feet + FVector(0, 0, 100), .27f);
        Hint(bCritical ? TEXT("Critical hit") : TEXT("Hit"), .45f);
    }
}

void AShipRun::SpawnCrew(const FVector& Feet, bool bWarn)
{
    FCrew Enemy;
    Enemy.Feet = Feet;
    Enemy.HP = 2 + (Wave - 1) / 4;
    Enemy.Emergence = bWarn ? EntryWarning : 0;
    const int32 CrewIndex = Serial++;
    Enemy.Phase = CrewIndex * 1.7f;
    Enemy.Body = Assembly(Feet - FVector(0, 0, bWarn ? 130 : 0));
    if (const ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0))
        Enemy.Body->SetActorRotation(FRotator(0, (FeetOf(*Player) - Feet).Rotation().Yaw, 0));
    Enemy.Visual.Create(*Enemy.Body, CrewIndex % 3, CrewMaterial, EyeMaterial);
    PoseCrew(Enemy, 0);
    Crew.Add(MoveTemp(Enemy));
    Cue(FName(*FString::Printf(TEXT("voice%d"), CrewIndex % 7)), Feet + FVector(0, 0, 105), .75f);
    if (bWarn)
    {
        Cue(TEXT("clunk"), Feet, .65f);
        AActor* Hatch = Assembly(Feet);
        Part(Hatch, Cylinder, FVector(0, 0, 3), FVector(.87, .87, .065), Steel);
        for (int32 Index = 0; Index < 8; ++Index)
        {
            const float Angle = UE_PI * Index / 4;
            const FVector Offset(FMath::Cos(Angle) * 46, FMath::Sin(Angle) * 46, 5);
            Part(Hatch, Cube, Offset, FVector(.13, .13, .07), Amber);
        }
        Label(Hatch, FVector(0, 0, 38), 0, TEXT("BREACH"), 19);
        Label(Hatch, FVector(0, 0, 38), 180, TEXT("BREACH"), 19);
        Hatch->SetLifeSpan(1.15f);
    }
}

void AShipRun::BeginWave()
{
    ++Wave;
    Remaining = 3 + 2 * Wave;
    BreakUntil = 0;
    SpawnAt = Clock + .36f;
    if (Wave == 1 && !Docked())
    {
        SpawnCrew(P(0, 0, 15.5), false);
        --Remaining;
        SpawnAt = Clock + 1.28f;
    }
    if (bCourse && !bBeacon && bInsideLounge)
        BeaconWave = Wave;
}

void AShipRun::TrySpawnCrew(const ACharacter& Player)
{
    const FVector Feet = FeetOf(Player);
    const FVector Forward = Player.GetControlRotation().Vector().GetSafeNormal2D();
    struct FCandidate { FVector Position; double Cost; };
    TArray<FCandidate, TInlineAllocator<32>> Candidates;
    for (int32 Site : SpawnSites)
    {
        if (Docked() && (!RouteNext.IsValidIndex(Site) || RouteNext[Site]==INDEX_NONE)) continue;
        const FVector Spot = Path[Site].Point;
        const FVector Offset = Spot - Feet;
        const double Range = Offset.Size2D();
        if (FMath::Abs(Offset.Z) > 244 || Range < 710 || Range > 3300)
            continue;
        const double X = Spot.Y / 100;
        const double Z = -Spot.X / 100;
        if (!Docked() && FMath::Abs(Spot.Z) < 1 &&
            ((Z > 30 && !Open[static_cast<int32>(ERoom::Lab)]) ||
             (Z < -12 && !Open[static_cast<int32>(ERoom::Radio)]) ||
             (Z < -25 && !Open[static_cast<int32>(ERoom::Bridge)]) ||
             (X > 7 && Z > -8.3 && Z < 20.3 && !Open[static_cast<int32>(ERoom::Lounge)])))
            continue;
        if (Crew.ContainsByPredicate([&](const FCrew& Enemy)
            { return FVector::DistSquared(Enemy.Feet, Spot) < FMath::Square(130.f); }))
            continue;
        const bool bBehind = FVector::DotProduct(Offset, Forward) < 0;
        Candidates.Add({Spot, Range + (bBehind ? 1800 : 0)});
    }
    if (Candidates.IsEmpty())
    {
        SpawnAt = Clock + .23f;
        return;
    }
    Candidates.Sort([](const FCandidate& A, const FCandidate& B) { return A.Cost < B.Cost; });
    const int32 Count = FMath::Min(Candidates.Num(), Wave == 1 ? 2 : 3);
    SpawnCrew(Candidates[Serial % Count].Position, true);
    --Remaining;
    SpawnAt = Clock + FMath::Max(.48f, 1.18f - Wave * .07f);
}

bool AShipRun::InLounge(const FVector& Feet) const
{
    return FMath::Abs(Feet.Z) < 220 && Feet.Y > 654 && Feet.X > -2015 && Feet.X < 829 &&
        Open[static_cast<int32>(ERoom::Lounge)];
}

void AShipRun::TickWave(const ACharacter& Player)
{
    const bool bLounge = InLounge(FeetOf(Player));
    if (bInsideLounge && !bLounge && BeaconWave == Wave && !bBeacon)
    {
        BeaconWave = 0;
        Hint(TEXT("Beacon interrupted  |  Re-enter before a new wave"), 3);
    }
    bInsideLounge = bLounge;
    if (Remaining > 0 && Clock >= SpawnAt && Crew.Num() < 14 && RappelStart < 0)
        TrySpawnCrew(Player);
    if (Remaining != 0 || !Crew.IsEmpty())
        return;
    if (BreakUntil == 0)
    {
        BreakUntil = Clock + 4;
        Health = FMath::Min(MaxHealth, Health + 30);
        if (bLounge && bCourse && !bBeacon && BeaconWave == Wave)
        {
            bBeacon = true;
            Points += 1000;
            Resupply();
            Cue(TEXT("ring"), P(12.7, 1.5, 3), 1.1f);
            BreakUntil = Clock + 10;
            Hint(TEXT("MISSION COMPLETE  |  Beacon received, +1,000 pts, cells restored"), 9.5f);
        }
    }
    else if (Clock >= BreakUntil)
        BeginWave();
}

void AShipRun::TickLifts(float DeltaSeconds, ACharacter& Player)
{
    for (int32 Id = 0; !Docked() && Id < UE_ARRAY_COUNT(Lifts); ++Id)
    {
        FLift& Cargo = Lifts[Id];
        const bool bMoving = !FMath::IsNearlyEqual(Cargo.Height, Cargo.Target);
        const bool bGalleryOpen = !bMoving && Cargo.Height == GalleryHeight;
        const bool bRoofOpen = !bMoving && Cargo.Height == RoofHeight;
        Cargo.GalleryGate->SetActorHiddenInGame(bGalleryOpen);
        Cargo.GalleryGate->SetActorEnableCollision(!bGalleryOpen);
        Cargo.RoofGate->SetActorHiddenInGame(bRoofOpen);
        Cargo.RoofGate->SetActorEnableCollision(!bRoofOpen);
        if (!bMoving)
            continue;
        Cargo.Height = FMath::FInterpConstantTo(Cargo.Height, Cargo.Target, DeltaSeconds, 600);
        Cargo.Car->SetActorLocation(Cargo.Landing + FVector(0, 0, Cargo.Height));
        if (Cargo.bPlayerAboard)
        {
            FVector Location = Player.GetActorLocation();
            Location.Z = Cargo.Height + Player.GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 3;
            Player.SetActorLocation(Location, false);
            if (FMath::IsNearlyEqual(Cargo.Height, Cargo.Target))
            {
                Cargo.bPlayerAboard = false;
                Player.GetCharacterMovement()->SetMovementMode(MOVE_Walking);
            }
        }
        for (FCrew& Enemy : Crew)
        {
            if (Enemy.Rider != Id)
                continue;
            Enemy.Feet.Z = Cargo.Height;
            Enemy.Body->SetActorLocation(Enemy.Feet);
            if (FMath::IsNearlyEqual(Cargo.Height, Cargo.Target))
                Enemy.Rider = INDEX_NONE;
        }
    }
}

void AShipRun::TickRappel(ACharacter& Player)
{
    if (RappelStart < 0)
        return;
    const float Age = Clock - RappelStart;
    const float Deploy = FMath::SmoothStep(0.f, 2.55f, Age);
    const float Drop = FMath::SmoothStep(2.35f, 5.65f, Age);
    const float Swing = FMath::SmoothStep(5.45f, 7.5f, Age);
    FVector Feet = FMath::Lerp(RappelOrigin, P(-32.2, 31.15, 7.2), Deploy);
    Feet.Z -= 3030 * Drop;
    Feet += P(20.25, -.81, 0) * Swing;
    const FVector Location = Feet + FVector(0, 0, Player.GetCapsuleComponent()->GetScaledCapsuleHalfHeight() + 3);
    Player.SetActorLocation(Location, false);
    if (AController* Controller = Player.GetController())
    {
        const float Turn = FMath::SmoothStep(.6f, 2.65f, Age);
        const float Pitch = FMath::Lerp(RappelAim.Pitch, -46.f, FMath::SmoothStep(0.f, 1.25f, Age));
        Controller->SetControlRotation(FRotator(Pitch * (1 - FMath::SmoothStep(3.5f, 5.2f, Age)),
            RappelAim.Yaw + FMath::FindDeltaAngleDegrees(RappelAim.Yaw, 90.f) * Turn, 0));
    }
    if (Age >= 7.5f)
    {
        RappelStart = -1;
        Player.GetCharacterMovement()->SetMovementMode(MOVE_Walking);
        Hint(TEXT("Port lounge"), 2);
    }
}

void AShipRun::PoseCrew(FCrew& Enemy, float DeltaSeconds, bool bMoving)
{
    Enemy.Stride = FMath::FInterpTo(Enemy.Stride, bMoving ? 1.f : 0.f, DeltaSeconds, 12.f);
    if(!bMoving && Enemy.Emergence<=0 && Enemy.Rider==INDEX_NONE)
        Enemy.Body->SetActorLocation(FMath::VInterpTo(Enemy.Body->GetActorLocation(),Enemy.Feet,DeltaSeconds,22));
    const float SinceHit = Clock - Enemy.LastHit;
    const float Recovery = SinceHit < .24f ? 0.f : FMath::SmoothStep(0.f, .28f, Enemy.Recovery);
    Enemy.Visual.Animate(Clock + Enemy.Phase, Enemy.Stride, Enemy.Windup / .42f, Recovery, SinceHit);
}

void AShipRun::TickCrew(float DeltaSeconds, ACharacter& Player)
{
    const FVector PlayerFeet = FeetOf(Player);
    const FVector Chest(0, 0, 86);
    UpdateRoute(NearestNode(RappelStart < 0 ? PlayerFeet : RappelOrigin));
    FCollisionQueryParams GroundQuery(SCENE_QUERY_STAT(ShipRunCrewGround), false);
    GroundQuery.AddIgnoredActor(&Player);

    for (FCrew& Enemy : Crew)
    {
        if (Enemy.Emergence > 0)
        {
            Enemy.Emergence = FMath::Max(0.f, Enemy.Emergence - DeltaSeconds);
            const float Submerge = FMath::SmoothStep(0.f, EntryWarning, Enemy.Emergence);
            Enemy.Body->SetActorLocation(Enemy.Feet - FVector(0, 0, Submerge * 130));
            PoseCrew(Enemy, DeltaSeconds);
            continue;
        }
        if (Enemy.Rider != INDEX_NONE)
        {
            PoseCrew(Enemy, DeltaSeconds);
            continue;
        }
        Enemy.Recovery = FMath::Max(0.f, Enemy.Recovery - DeltaSeconds);
        const FVector TowardPlayer = PlayerFeet - Enemy.Feet;
        const double Range = TowardPlayer.Size2D();
        const bool bCanStrike = RappelStart < 0 && Range < (Enemy.Windup > 0 ? 111 : 88) && FMath::Abs(TowardPlayer.Z) < 104 &&
            SightClear(Enemy.Feet + Chest, PlayerFeet + Chest);
        if (!bCanStrike)
            Enemy.Windup = 0;
        if (bCanStrike && Enemy.Recovery <= 0 && (Enemy.Windup > 0 || Clock + .42f >= ProtectedUntil))
        {
            Enemy.Windup += DeltaSeconds;
            if (Enemy.Windup >= .42f)
            {
                Enemy.Windup = 0;
                Enemy.Recovery = .28f;
                if (Clock >= ProtectedUntil && TowardPlayer.Z <= 65)
                {
                    Health = FMath::Max(0.f, Health - 20);
                    ProtectedUntil = Clock + 1.05f;
                    Hint(TEXT("Crew strike  |  Move or jump during the windup"), .9f);
                    if (Health <= 0)
                    {
                        Player.GetCharacterMovement()->StopMovementImmediately();
                        Player.GetCharacterMovement()->DisableMovement();
                        return;
                    }
                }
            }
        }
        FVector Direction = TowardPlayer;
        bool bMoved = false;
        if (!bCanStrike && Enemy.Recovery == 0)
        {
            FVector Target = PlayerFeet;
            const bool bDirect = !Docked() && ((Range<290 && FMath::Abs(TowardPlayer.Z)<130 &&
                SightClear(Enemy.Feet+Chest,PlayerFeet+Chest)) || (Range<850 && CanTraverse(Enemy.Feet,PlayerFeet)));
            if (Docked()) Target=PursuitTarget(Enemy,PlayerFeet,NearestNode(Enemy.Feet));
            else if (!bDirect)
            {
                const int32 Root = NearestNode(Enemy.Feet);
                const int32 Index = RouteNext.IsValidIndex(Root) ? RouteNext[Root] : INDEX_NONE;
                if (Index == INDEX_NONE)
                {
                    PoseCrew(Enemy, DeltaSeconds);
                    continue;
                }
                Target = Path[Index].Point;
                if (Root == Index && FVector::DistSquared(Enemy.Feet, Target) < FMath::Square(37.f))
                    Target = PlayerFeet;
                bool bWaitingForLift = false;
                for (int32 Id = 0; !Docked() && Id < UE_ARRAY_COUNT(Lifts); ++Id)
                {
                    FLift& Cargo = Lifts[Id];
                    if (Index != Cargo.RoofNode && Index != Cargo.GalleryNode)
                        continue;

                    const float Here = Enemy.Feet.Z > 1800 ? RoofHeight : GalleryHeight;
                    const float To = Index == Cargo.RoofNode ? RoofHeight : GalleryHeight;
                    const double LiftRange = FVector::Dist2D(Enemy.Feet, Cargo.Landing);
                    if (LiftRange >= 370)
                        continue;
                    const bool bMoving = !FMath::IsNearlyEqual(Cargo.Height, Cargo.Target);
                    if (bMoving || Cargo.Height != Here)
                    {
                        if (!bMoving)
                            Cargo.Target = Here;
                        Target = Cargo.Landing + FVector(Id == 0 ? -205 : 205, 0, Here);
                        if (FVector::Dist2D(Enemy.Feet, Target) < 35)
                            bWaitingForLift = true;
                    }
                    else if (Here != To)
                    {
                        if (LiftRange < 56)
                        {
                            if (FVector::Dist2D(PlayerFeet, Cargo.Landing) < 125 && FMath::Abs(PlayerFeet.Z - Here) < 175)
                                bWaitingForLift = true;
                            else
                            {
                                Cargo.Target = To;
                                Enemy.Rider = Id;
                                bWaitingForLift = true;
                            }
                        }
                        Target = Cargo.Landing + FVector(0, 0, Here);
                    }
                }
                if (bWaitingForLift)
                {
                    PoseCrew(Enemy, DeltaSeconds);
                    continue;
                }
                if (!SightClear(Enemy.Feet + Chest, Target + Chest) && Root != INDEX_NONE && Root != Index)
                    Target = Path[Root].Point;
            }

            Direction = Target - Enemy.Feet;
            const double MaxTravel = FMath::Min(360.0, 148.0 + Wave * 16.0 + 16 * FMath::Cos(Enemy.Phase)) * DeltaSeconds;
            const double Travel = FMath::Min(MaxTravel, Direction.Size2D());
            if (Travel > .001)
            {
                FVector Candidate = Enemy.Feet + Direction.GetSafeNormal2D() * Travel;
                for (const FCrew& Other : Crew)
                {
                    if (&Other == &Enemy || FMath::Abs(Other.Feet.Z - Enemy.Feet.Z) > 85 || Other.Emergence > 0)
                        continue;
                    const FVector Away = Candidate - Other.Feet;
                    const double Distance = Away.Size2D();
                    if (Distance > 1 && Distance < 55)
                        Candidate += Away.GetSafeNormal2D() * FMath::Min(55 - Distance, 105.0 * DeltaSeconds);
                }
                const double RampHeight = Enemy.Feet.Z + FMath::Clamp(Travel / FMath::Max(1.0, Direction.Size2D()) *
                    Direction.Z, -MaxTravel * 2, MaxTravel * 2);
                const FVector Projection(Candidate.X, Candidate.Y, RampHeight);
                FHitResult Ground;
                const bool bSupported = GetWorld()->LineTraceSingleByChannel(Ground, Projection + FVector(0, 0, 43),
                    Projection - FVector(0, 0, 55), ECC_Visibility, GroundQuery) ||
                    GetWorld()->SweepSingleByChannel(Ground, Projection + FVector(0, 0, 43),
                        Projection - FVector(0, 0, 55), FQuat::Identity, ECC_Visibility,
                        FCollisionShape::MakeSphere(15), GroundQuery);
                if (bSupported && Ground.ImpactNormal.Z > .4 && SightClear(Enemy.Feet + Chest, Candidate + Chest))
                {
                    Enemy.Feet = FVector(Candidate.X, Candidate.Y, Ground.ImpactPoint.Z);
                    FVector Visual=Enemy.Feet;
                    Visual.Z=FMath::Lerp(Enemy.Body->GetActorLocation().Z,Enemy.Feet.Z,1.-FMath::Exp(-22.*DeltaSeconds));
                    Enemy.Body->SetActorLocation(Visual);
                    bMoved = true;
                }
            }
        }
        if (!Direction.IsNearlyZero())
            Enemy.Body->SetActorRotation(FMath::RInterpTo(Enemy.Body->GetActorRotation(),
                FRotator(0,Direction.Rotation().Yaw,0),DeltaSeconds,10.f));
        PoseCrew(Enemy, DeltaSeconds, bMoved);
    }
}

void AShipRun::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0);
    if (!Player || Health <= 0)
        return;
    Clock += DeltaSeconds;
#if !UE_BUILD_SHIPPING
    if(!Docked() && FParse::Param(FCommandLine::Get(),TEXT("StairReview"))) ReviewHangar(*Player);
#endif
    if (bContactPending && (!ShowEquipment() || MeleeAge() >= .27f))
    {
        bContactPending = false;
        if (ShowEquipment()) LandMelee(*Player);
    }
    if (Docked())
    {
        TickHangar(DeltaSeconds,*Player);
        if (AtHelm()) return;
    }
    if (FeetOf(*Player).Z < -1600)
    {
        Health = 0;
        Player->GetCharacterMovement()->DisableMovement();
        return;
    }
    if (ReloadAt > 0 && Clock >= ReloadAt)
    {
        FCell& Item = Cells[ActiveCell];
        const int32 Amount = FMath::Min(Item.Reserve, Catalogue[ActiveCell].Capacity - Item.Charge);
        Item.Charge += Amount;
        Item.Reserve -= Amount;
        ReloadAt = 0;
    }
    if (Prize != INDEX_NONE && Clock >= SupplyExpiresAt)
        Prize = INDEX_NONE;

    for (const FGate& Door : Gates)
    {
        if (!Open[static_cast<int32>(Door.Room)] || Door.Actor->IsHidden())
            continue;
        FVector Position = Door.Actor->GetActorLocation();
        Position.Z = FMath::Min(Door.ClosedPosition.Z + 292, Position.Z + DeltaSeconds * 820);
        Door.Actor->SetActorLocation(Position);
        if (Position.Z >= Door.ClosedPosition.Z + 291)
            Door.Actor->SetActorHiddenInGame(true);
    }
    for (int32 Index = Fallen.Num() - 1; Index >= 0; --Index)
    {
        FFall& Fall = Fallen[Index];
        Fall.Age += DeltaSeconds;
        if (Fall.Age >= 1.18f)
        {
            Fall.Body->Destroy();
            Fallen.RemoveAtSwap(Index);
            continue;
        }
        Fall.Visual.Fall(Fall.Age / 1.18f);
    }
    if (!Docked()) TickLifts(DeltaSeconds, *Player);
    TickRappel(*Player);
    TickCrew(DeltaSeconds, *Player);
    if (Health > 0)
        TickWave(*Player);
}

FString AShipRun::Status() const
{
    if (Health <= 0)
        return FString::Printf(TEXT("%s  |  Wave %d  |  %d defeated  |  %d pts"),
            bBeacon ? TEXT("BEACON SENT") : TEXT("SIGNAL LOST"), Wave, Defeated, Points);
    const FString WaveStatus = BreakUntil > 0
        ? FString::Printf(TEXT("NEXT WAVE IN %ds"), FMath::Max(0, FMath::CeilToInt(BreakUntil - Clock)))
        : FString::Printf(TEXT("%d LEFT"), Remaining + Crew.Num());
    const FString Charge = ReloadAt > 0 ? TEXT("RECHARGING")
        : FString::Printf(TEXT("%d / %d"), Cells[ActiveCell].Charge, Cells[ActiveCell].Reserve);
    return FString::Printf(TEXT("WAVE %d  |  %d/%d HP  |  %d PTS  |  %s%s\n%s  %s%s"),
        Wave, FMath::CeilToInt(Health), FMath::CeilToInt(MaxHealth), Points, *WaveStatus,
        bBeacon ? TEXT("  |  BEACON SENT") : TEXT(""), Catalogue[ActiveCell].Name, *Charge,
        bEngines ? TEXT("  x2") : TEXT(""));
}

FString AShipRun::Prompt() const
{
    if (Health <= 0)
        return TEXT("[E] Try again");
    const ACharacter* Player = UGameplayStatics::GetPlayerCharacter(this, 0);
    if (!Player)
        return FString();
    if (Docked()) return HangarPrompt(*Player);
    if (RappelStart >= 0)
        return TEXT("RAPPEL  |  Port lounge");
    for (const FLift& Cargo : Lifts)
        if (Cargo.bPlayerAboard)
            return Cargo.Target == RoofHeight ? TEXT("CARGO ELEVATOR  |  Roof") : TEXT("CARGO ELEVATOR  |  Upper gallery");

    FString Objective;
    FVector Target;
    if (bBeacon)
        Objective = TEXT("CHAPTER COMPLETE  |  Endless survival");
    else if (!bEngines)
    {
        Objective = TEXT("Start the engines  /  Machinery deck");
        const FVector Feet = FeetOf(*Player);
        Target = Feet.Z < -320 ? P(1.9, -6, -4.6) : P(9.6, 0, Feet.X > -600 ? -10 : 22);
    }
    else if (RadioLocks < 3)
    {
        Objective = TEXT("Decode flight clearance  /  Radio room");
        Target = Open[static_cast<int32>(ERoom::Radio)] ? P(-2.5, 0, -19) : P(0, 0, -12);
    }
    else if (!bCourse)
    {
        Objective = TEXT("Set the course  /  Command bridge");
        Target = Open[static_cast<int32>(ERoom::Bridge)] ? P(0, 0, -40.7) : P(0, 0, -25);
    }
    else if (!bInsideLounge)
    {
        Objective = TEXT("Hold the observation lounge for one full wave");
        const FVector Feet = FeetOf(*Player);
        const FVector Entries[] = {P(11, 0, -8.3), P(11, 0, 20.3), P(6.5, 0, 0)};
        Target = Entries[0];
        for (const FVector& Entry : Entries)
            if (FVector::DistSquared2D(Feet, Entry) < FVector::DistSquared2D(Feet, Target))
                Target = Entry;
    }
    else if (BeaconWave == Wave)
        Objective = FString::Printf(TEXT("BEACON  |  Hold wave %d  /  %d remaining"), Wave, Remaining + Crew.Num());
    else
        Objective = FString::Printf(TEXT("BEACON  |  Stay for all of wave %d"), Wave + 1);

    if (!Target.IsZero())
    {
        const FVector Offset = Target - FeetOf(*Player);
        const FRotator Aim = Player->GetControlRotation();
        const double Bearing = FMath::FindDeltaAngleDegrees(Aim.Yaw, Offset.Rotation().Yaw);
        const TCHAR* Direction = FMath::Abs(Bearing) < 33 ? TEXT("AHEAD") : FMath::Abs(Bearing) > 146 ?
            TEXT("BEHIND") : Bearing < 0 ? TEXT("LEFT") : TEXT("RIGHT");
        Objective += FString::Printf(TEXT("  |  %s %dm"), Direction, FMath::CeilToInt32(Offset.Size() / 100));
    }

    const FStation* Station = Nearby(*Player);
    const bool bRadio = Station && Station->Use == EUse::Console && Station->Id == static_cast<int32>(ERoom::Radio);
    if (bRadio && Clock >= HintUntil)
        return Objective + TEXT("\n") + RadioMeter();

    if (Clock < HintUntil)
        return Objective + TEXT("\n") + Message;
    if (Station)
        return Objective + TEXT("\n") + StationPrompt(*Station);
    if (Prize != INDEX_NONE && Clock >= SupplyReadyAt)
        return Objective + FString::Printf(TEXT("\nMystery box  |  %s  /  %ds to claim"), Catalogue[Prize].Name,
            FMath::CeilToInt(SupplyExpiresAt - Clock));
    return Objective;
}
