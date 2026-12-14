#pragma once
#include "CoreMinimal.h"
#include "GameFramework/Character.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/HUD.h"
#include "Himmel.generated.h"

class AShipRun;
class UInputMappingContext;
class USoundBase;
struct FInputActionValue;

UCLASS()
class AHimmelMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    AHimmelMode();
    virtual void StartPlay() override;
    UPROPERTY() TObjectPtr<AShipRun> Run;
};

UCLASS()
class ASurvivor : public ACharacter
{
    GENERATED_BODY()
public:
    ASurvivor();
    virtual void SetupPlayerInputComponent(UInputComponent* Input) override;
    virtual void Tick(float Dt) override;
    virtual void CalcCamera(float Dt, FMinimalViewInfo& OutResult) override;
    UPROPERTY() TObjectPtr<UInputMappingContext> Controls;
    UPROPERTY() TArray<TObjectPtr<USoundBase>> Steps;
    UPROPERTY() TObjectPtr<USoundBase> Discharge;
    UPROPERTY() TObjectPtr<class UCameraComponent> Eye;
    UPROPERTY() TObjectPtr<class UPointLightComponent> Flash;
    UPROPERTY() TObjectPtr<class UProceduralMeshComponent> Held;
    UPROPERTY() TObjectPtr<class UProceduralMeshComponent> Glove;
    UPROPERTY() TObjectPtr<class UProceduralMeshComponent> Support;
    TSharedPtr<struct FGlovePose> RightPose, LeftPose;
    int32 ShownCell = INDEX_NONE;
    float DrawAge = 1;
    float Stride = 0;
    float RunBlend = 0;
    void PoseEquipment(float Dt);
    float PulseTime = -10;
    float StepPhase = 0;
    double PreviousGroundZ = 0;
    double CameraLagZ = 0;
    bool WasGrounded = false;
    float Clock = 0;
    TWeakObjectPtr<class AStaticMeshActor> Mountains;
    UPROPERTY() TObjectPtr<class UMaterialInstanceDynamic> Summit;
    UPROPERTY() TObjectPtr<class UMaterialInstanceDynamic> SkyFront;
    UPROPERTY() TObjectPtr<class UStaticMeshComponent> SkyDome;
    UPROPERTY() TObjectPtr<class UPointLightComponent> StormLight;
    void PrepareFront(AStaticMeshActor* Relief);
    double Phase = 0;
    int32 ReviewFrame = 0;
    UPROPERTY() TObjectPtr<class UInstancedStaticMeshComponent> Arcs;
    UPROPERTY() TObjectPtr<class UInstancedStaticMeshComponent> Flakes;
    int32 ArcFrame = -1;
    void Storm();
    void Fly(float Dt);
    void Review();
    void Move(const FInputActionValue& V);
    void Look(const FInputActionValue& V);
    void Use();
    void Attack();
    void AimDown() { bAimHeld=true; }
    void AimUp() { bAimHeld=false; }
    void Melee();
    bool bAimHeld=false;
    bool bSprintHeld=false;
    float AimAlpha=0;
    void Swap();
    void Reload();
    void Refill();
    void Sprint();
    void Walk();
    void Retry();
    AShipRun* Game() const;
};

UCLASS()
class AShipHUD : public AHUD
{
    GENERATED_BODY()
public:
    virtual void DrawHUD() override;
};
