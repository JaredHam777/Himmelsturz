#pragma once

#include "CoreMinimal.h"
#include "CrewVisual.h"
#include "GameFramework/Actor.h"
#include "ShipRun.generated.h"

class UMaterialInterface;
class USoundAttenuation;
class USoundBase;
class UStaticMesh;
class UStaticMeshComponent;
class ACharacter;

UCLASS()
class AShipRun : public AActor
{
    GENERATED_BODY()

public:
    AShipRun();

    bool Docked() const { return HangarStage >= 0; }
    bool AtHelm() const { return HangarStage == 18; }
    FVector2D HelmInput = FVector2D::ZeroVector;
    void Tick(float DeltaSeconds) override;
    void Interact();
    void Pulse();
    void Melee();
    float MeleeAge() const { return Clock - SwingStarted; }
    bool Swinging() const { return MeleeAge() < .56f; }
    bool Recharging() const { return ReloadAt > 0; }
    int32 Equipped() const { return ActiveCell; }
    float RechargePhase() const;
    bool ShowEquipment() const { return Health > 0 && !AtHelm() && RappelStart < 0; }
    void Reload();
    void Refill();
    void Swap();
    void Restart();

    FString Status() const;
    FString Prompt() const;
    float Health = 100;
    int32 PulseCount = 0;

protected:
    void BeginPlay() override;

private:
    enum class ERoom : uint8 { Engine, Radio, Bridge, Lounge, Lab, Count };
    enum class EUse : uint8 { Gate, Console, Stock, Lift, Rappel };

    struct FStation
    {
        EUse Use;
        int32 Id;
        FVector Position;
    };

    struct FGate
    {
        ERoom Room;
        AActor* Actor;
        FVector ClosedPosition;
        bool bDoorAlongX;
    };

    struct FCrew
    {
        AActor* Body = nullptr;
        FCrewVisual Visual;
        FVector Feet = FVector::ZeroVector;
        int32 HP = 0;
        float Emergence = 0;
        float Windup = 0;
        float Recovery = 0;
        float Phase = 0;
        float Stride = 0;
        float LastHit = -1;
        FVector SteeringGoal = FVector::ZeroVector;
        float RepathAt = 0;
        int32 Rider = INDEX_NONE;
    };

    struct FFall
    {
        AActor* Body;
        FCrewVisual Visual;
        float Age;
    };

    struct FPathNode
    {
        FVector Point;
        TArray<int32> Neighbors;
    };

    struct FLift
    {
        AActor* Car = nullptr;
        AActor* GalleryGate = nullptr;
        AActor* RoofGate = nullptr;
        FVector Landing = FVector::ZeroVector;
        float Height = 620;
        float Target = 620;
        bool bPlayerAboard = false;
        int32 GalleryNode = INDEX_NONE;
        int32 RoofNode = INDEX_NONE;
    };

    struct FCell
    {
        int32 Charge = -1;
        int32 Reserve = 0;
    };

    static FVector P(double X, double Y, double Z);
    static const TCHAR* RoomName(ERoom Room);
    static int32 GatePrice(ERoom Room);

    // Plan coordinates in metres, elevations relative to assembly floor.
    FVector H(double X,double Y,double Z=0) const;
    AActor* Block(double X,double Y,double Z,double SizeX,double SizeY,double SizeZ,FLinearColor Color,bool Solid=true);
    void Sign(double X,double Y,double Z,const FString& Text,float Size=40);
    void BuildHangarLayout();
    void BuildHangarPaths();
    struct FSlope { FVector Start, End; double HalfWidth; };
    TArray<FSlope> Slopes;
    TMultiMap<FIntPoint,int32> FloorCells;
    bool CanTraverse(const FVector& From, const FVector& To, bool SampleFloor=true) const;
    FVector PursuitTarget(FCrew& Enemy, const FVector& PlayerFeet, int32 Root);
    void BuildEquipment();
    void AnimateEquipment(float Alpha);
    void StartHangar();
    void AdvanceHangar(int32 Stage);
    void TickHangar(float Dt,ACharacter& Player);
    void UseHangar(ACharacter& Player);
    FVector HangarTarget() const;
    FString HangarPrompt(const ACharacter& Player) const;
    bool BridgeOccupied() const;
    void RefreshBridge();
    void ClearHangar(bool KeepDrive);
    void Depart(ACharacter& Player,float Dt);
    TArray<TWeakObjectPtr<AActor>> BayActors;
    TWeakObjectPtr<AActor> StaffDoors[4], Span, Barriers[4], BayRoot;
    TMap<FName,TWeakObjectPtr<AActor>> Gear;
    int32 HangarStage=-1;
    float CartProgress=0, Motion=0, ForwardMetres=0, Drift=0;
    bool CartRunning=false;
#if !UE_BUILD_SHIPPING
    void ReviewHangar(ACharacter& Player);
    int32 HangarFrame=0;
#endif
    void BuildStations();
    void BuildPathGraph();
    void TickLifts(float DeltaSeconds, ACharacter& Player);
    void TickCrew(float DeltaSeconds, ACharacter& Player);
    void PoseCrew(FCrew& Enemy, float DeltaSeconds, bool bMoving = false);
    void TickWave(const ACharacter& Player);
    void TickRappel(ACharacter& Player);
    void SpawnCrew(const FVector& Feet, bool bWarn);
    void TrySpawnCrew(const ACharacter& Player);
    void BeginWave();
    void Hint(const FString& Message, float Duration = 2.1f);
    void Cue(FName Name, const FVector& Position, float Volume = 1) const;
    void Resupply();
    bool Spend(int32 Price);

    AActor* Assembly(const FVector& Position, float Yaw = 0) const;
    UStaticMeshComponent* Part(AActor* AssemblyActor, UStaticMesh* Mesh, const FVector& Offset,
        const FVector& Scale, const FLinearColor& Tint, bool bCollision = false) const;
    void Label(AActor* OnActor, const FVector& Offset, float Yaw, const FString& Text, int32 Size = 22) const;
    void LandMelee(const ACharacter& Player);
    void DamageCrew(int32 Index, int32 Damage, bool bCritical);
    float SwingStarted = -1;
    bool bContactPending = false;
    void Gate(ERoom Room, const FVector& Position, bool bAlongX);
    void Console(ERoom Room, const FVector& Position);
    void Stock(int32 Item, const FVector& Position);
    void Lift(const FVector& Landing, int32 Id, int32 Direction);
    void UseLift(int32 Id, ACharacter& Player);
    void UseConsole(ERoom Room);
    void UseStock(int32 Item);
    FString StationPrompt(const FStation& Station) const;
    FString RadioMeter() const;
    bool SignalAligned() const;
    bool InLounge(const FVector& Feet) const;
    bool SightClear(const FVector& Start, const FVector& End) const;
    int32 NearestNode(const FVector& Point) const;
    void UpdateRoute(int32 Goal);
    const FStation* Nearby(const ACharacter& Player, bool bStockOnly = false) const;

    UPROPERTY()
    TObjectPtr<UStaticMesh> Cube;
    UPROPERTY()
    TObjectPtr<UStaticMesh> Sphere;
    UPROPERTY()
    TObjectPtr<UStaticMesh> Cylinder;
    UPROPERTY()
    TObjectPtr<UMaterialInterface> ShapeMaterial;
    UPROPERTY()
    TObjectPtr<UMaterialInterface> CrewMaterial;
    UPROPERTY()
    TObjectPtr<UMaterialInterface> EyeMaterial;
    UPROPERTY()
    TMap<FName, TObjectPtr<USoundBase>> Cues;
    UPROPERTY()
    TObjectPtr<USoundAttenuation> CueAttenuation;

    TArray<FStation> Stations;
    TArray<FGate> Gates;
    TArray<FCrew> Crew;
    TArray<FFall> Fallen;
    TArray<FPathNode> Path;
    TArray<int32> SpawnSites;
    TArray<int32> RouteNext;
    int32 RouteGoal = INDEX_NONE;
    uint32 RouteGates = 0;
    FLift Lifts[2];
    FCell Cells[12];
    bool Purchased[12] = {};
    bool Open[static_cast<int32>(ERoom::Count)] = {};
    int32 ActiveCell = 0;
    int32 Secondary = INDEX_NONE;
    int32 Prize = INDEX_NONE;
    int32 Wave = 0;
    int32 Points = 0;
    int32 Defeated = 0;
    int32 RadioLocks = 0;
    int32 Remaining = 0;
    int32 Serial = 0;
    int32 BeaconWave = 0;
    float MaxHealth = 100;
    float Clock = 0;
    float RadioStart = 0;
    float FireReadyAt = 0;
    float ReloadAt = 0;
    float SupplyReadyAt = 0;
    float SupplyExpiresAt = 0;
    float SpawnAt = 0;
    float BreakUntil = 0;
    float ProtectedUntil = 0;
    float HintUntil = 0;
    float RappelStart = -1;
    FVector RappelOrigin = FVector::ZeroVector;
    FRotator RappelAim = FRotator::ZeroRotator;
    bool bEngines = false;
    bool bCourse = false;
    bool bBeacon = false;
    bool bInsideLounge = false;
    FString Message;
};
