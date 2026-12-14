#include "Himmel.h"
#include "ShipRun.h"
#include "ProceduralMeshComponent.h"
#include "Camera/CameraComponent.h"
#include "Components/CapsuleComponent.h"
#include "Components/PointLightComponent.h"
#include "Engine/Canvas.h"
#include "Engine/Engine.h"
#include "Engine/LocalPlayer.h"
#include "Engine/StaticMeshActor.h"
#include "Engine/World.h"
#include "EngineUtils.h"
#include "EnhancedInputComponent.h"
#include "EnhancedInputSubsystems.h"
#include "GameFramework/CharacterMovementComponent.h"
#include "InputAction.h"
#include "InputMappingContext.h"
#include "InputModifiers.h"
#include "Kismet/GameplayStatics.h"
#include "Sound/SoundBase.h"
#include "UObject/ConstructorHelpers.h"

IMPLEMENT_PRIMARY_GAME_MODULE(FDefaultGameModuleImpl, Himmel, "Himmel");

AHimmelMode::AHimmelMode()
{
    DefaultPawnClass = ASurvivor::StaticClass();
    HUDClass = AShipHUD::StaticClass();
}
void AHimmelMode::StartPlay()
{
    Super::StartPlay();
    Run = GetWorld()->SpawnActor<AShipRun>();
    UE_LOG(LogTemp, Display, TEXT("HIMMEL: director %s, player %s"), *GetNameSafe(Run), *GetNameSafe(UGameplayStatics::GetPlayerPawn(this,0)));
}

ASurvivor::ASurvivor()
{
    PrimaryActorTick.bCanEverTick = true;
    GetCapsuleComponent()->InitCapsuleSize(32,88);
    Eye = CreateDefaultSubobject<UCameraComponent>(TEXT("Eye"));
    Eye->SetupAttachment(GetCapsuleComponent());
    Eye->SetRelativeLocation(FVector(0,0,78));
    Eye->bUsePawnControlRotation=true;
    Eye->FieldOfView=91;
    Eye->SetEnableFirstPersonFieldOfView(true);
    Eye->SetFirstPersonFieldOfView(69);
    Eye->SetEnableFirstPersonScale(true);
    Eye->SetFirstPersonScale(.38f);
    Held=CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Issue"));
    Glove=CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("RightGlove"));
    Support=CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("LeftGlove"));
    Held->SetupAttachment(Eye);
    Glove->SetupAttachment(Held);
    Support->SetupAttachment(Held);
    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Finish(TEXT("/Game/Weather/M_Equipment.M_Equipment"));
    for (auto* Part : {Held.Get(),Glove.Get(),Support.Get()})
    {
        Part->SetFirstPersonPrimitiveType(EFirstPersonPrimitiveType::FirstPerson);
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Part->SetGenerateOverlapEvents(false);
        Part->SetCastShadow(false);
        Part->SetOnlyOwnerSee(true);
        Part->SetLightingChannels(true,false,true);
        Part->SetMaterial(0,Finish.Object);
        Part->SetBoundsScale(4);
    }
    // Soft reflected skylight on the gloves, isolated from world geometry.
    auto* Fill=CreateDefaultSubobject<UPointLightComponent>(TEXT("GloveFill"));
    Fill->SetupAttachment(Eye);
    Fill->SetRelativeLocation(FVector(8,-19,8));
    Fill->SetLightingChannels(false,false,true);
    Fill->SetCastShadows(false);
    Fill->SetIntensityUnits(ELightUnits::Candelas);
    Fill->SetIntensity(.38f);
    Fill->SetSourceRadius(8.f);
    Fill->SetAttenuationRadius(90.f);
    Fill->SetLightColor(FLinearColor(.72f,.84f,1.f));
    Flash=CreateDefaultSubobject<UPointLightComponent>(TEXT("Pulse"));
    Flash->SetupAttachment(Eye);
    Flash->SetRelativeLocation(FVector(48,12,-15));
    Flash->SetLightColor(FLinearColor(1.f,.62f,.3f));
    Flash->SetAttenuationRadius(430);
    Flash->SetCastShadows(false);
    Flash->SetIntensity(0);
    GetCharacterMovement()->MaxWalkSpeed=420;
    GetCharacterMovement()->JumpZVelocity=445;
    GetCharacterMovement()->AirControl=.38f;
    GetCharacterMovement()->SetWalkableFloorAngle(52);
    for (auto Cue : {TEXT("L1"),TEXT("R1"),TEXT("L2"),TEXT("R2"),TEXT("L3"),TEXT("R3")})
    {
        const FString Path=FString::Printf(TEXT("/Game/Audio/%s.%s"), Cue,Cue);
        if (auto* Sound=LoadObject<USoundBase>(nullptr,*Path)) Steps.Add(Sound);
    }
    Discharge=LoadObject<USoundBase>(nullptr,TEXT("/Game/Audio/thump1.thump1"));
}
AShipRun* ASurvivor::Game() const
{
    auto* Mode=GetWorld()->GetAuthGameMode<AHimmelMode>();
    return Mode ? Mode->Run.Get() : nullptr;
}
void ASurvivor::SetupPlayerInputComponent(UInputComponent* Input)
{
    Super::SetupPlayerInputComponent(Input);
    auto* PC=CastChecked<APlayerController>(Controller);
    auto* Sub=ULocalPlayer::GetSubsystem<UEnhancedInputLocalPlayerSubsystem>(PC->GetLocalPlayer());
    if (!Sub) return;
    if (Controls) Sub->RemoveMappingContext(Controls);
    Controls=NewObject<UInputMappingContext>(this);
    auto* EI=CastChecked<UEnhancedInputComponent>(Input);
    auto Axis=[&](auto Callback)
    {
        UInputAction* A=NewObject<UInputAction>(Controls);
        A->ValueType=EInputActionValueType::Axis2D;
        A->AccumulationBehavior=EInputActionAccumulationBehavior::Cumulative;
        EI->BindAction(A,ETriggerEvent::Triggered,this,Callback);
        return A;
    };
    auto* Direction=Axis(&ASurvivor::Move);
    auto* View=Axis(&ASurvivor::Look);
    auto Key=[&](UInputAction* Action,FKey K,bool Vertical,bool Negative)
    {
        auto& Map=Controls->MapKey(Action,K);
        if (Negative) Map.Modifiers.Add(NewObject<UInputModifierNegate>(Controls));
        if (Vertical) Map.Modifiers.Add(NewObject<UInputModifierSwizzleAxis>(Controls));
    };
    Key(Direction,EKeys::W,true,false);
    Key(Direction,EKeys::S,true,true);
    Key(Direction,EKeys::A,false,true);
    Key(Direction,EKeys::D,false,false);
    Key(View,EKeys::MouseX,false,false);
    Key(View,EKeys::MouseY,true,false);
    auto Button=[&](FKey K,void (ASurvivor::*Fn)(),void (ASurvivor::*Up)()=nullptr)
    {
        auto* A=NewObject<UInputAction>(Controls);
        Controls->MapKey(A,K);
        EI->BindAction(A,ETriggerEvent::Started,this,Fn);
        if (Up)
        {
            EI->BindAction(A,ETriggerEvent::Completed,this,Up);
            EI->BindAction(A,ETriggerEvent::Canceled,this,Up);
        }
    };
    Button(EKeys::SpaceBar,&ASurvivor::Jump,&ASurvivor::StopJumping);
    Button(EKeys::LeftShift,&ASurvivor::Sprint,&ASurvivor::Walk);
    Button(EKeys::E,&ASurvivor::Use);
    Button(EKeys::F,&ASurvivor::Melee);
    Button(EKeys::V,&ASurvivor::Melee);
    Button(EKeys::RightMouseButton,&ASurvivor::AimDown,&ASurvivor::AimUp);
    Button(EKeys::LeftMouseButton,&ASurvivor::Attack);
    Button(EKeys::R,&ASurvivor::Reload);
    Button(EKeys::Q,&ASurvivor::Swap);
    Button(EKeys::G,&ASurvivor::Refill);
    Button(EKeys::Enter,&ASurvivor::Retry);
    Sub->AddMappingContext(Controls,0);
    PC->SetInputMode(FInputModeGameOnly());
}
void ASurvivor::Move(const FInputActionValue& V)
{
    if (!Game() || Game()->Health<=0) return;
    const auto D=V.Get<FVector2D>().GetSafeNormal();
    if (Game()->AtHelm()) { Game()->HelmInput=D; return; }
    AddMovementInput(GetActorForwardVector(),D.Y);
    AddMovementInput(GetActorRightVector(),D.X);
}
void ASurvivor::Look(const FInputActionValue& V)
{
    const auto D=V.Get<FVector2D>();
    const float Sensitivity=FMath::Lerp(.105f,.065f,AimAlpha);
    AddControllerYawInput(D.X*Sensitivity);
    AddControllerPitchInput(-D.Y*Sensitivity);
}
void ASurvivor::Use(){ if(Game()) Game()->Interact(); }
void ASurvivor::Melee(){ if(Game()) Game()->Melee(); }
void ASurvivor::Attack()
{
    if(Game() && Game()->Health>0)
    {
        const int32 Before=Game()->PulseCount;
        Game()->Pulse();
        if (Game()->PulseCount==Before) return;
        PulseTime=Clock;
        if(Discharge) UGameplayStatics::PlaySound2D(this,Discharge,.58f);
    }
}
void ASurvivor::Swap(){ if(Game() && !Game()->Swinging()) Game()->Swap(); }
void ASurvivor::Refill(){ if(Game()) Game()->Refill(); }
void ASurvivor::Reload(){ if(Game()) Game()->Reload(); }
void ASurvivor::Retry(){ if(Game() && Game()->Health<=0) Game()->Restart(); }
void ASurvivor::Sprint(){ bSprintHeld=true; }
void ASurvivor::Walk(){ bSprintHeld=false; }
void ASurvivor::Tick(float Dt)
{
    Super::Tick(Dt);
    Clock+=Dt;
    Fly(Dt);
    if (!Game() || !Game()->Docked()) Storm();
#if !UE_BUILD_SHIPPING
    static const bool bReview=FParse::Param(FCommandLine::Get(),TEXT("ShipReview"));
    if (bReview) Review();
#endif
    if (AShipRun* Run=Game())
    {
        if (!Run->ShowEquipment()) bAimHeld=false;
        const bool Aiming=bAimHeld && !Run->Recharging() && !Run->Swinging();
        AimAlpha=FMath::FInterpConstantTo(AimAlpha,Aiming?1.f:0.f,Dt,6.5f);
        Eye->SetFieldOfView(FMath::Lerp(91.f,62.f,AimAlpha));
        Eye->SetFirstPersonFieldOfView(FMath::Lerp(69.f,57.f,AimAlpha));
        GetCharacterMovement()->MaxWalkSpeed=Aiming?265.f:bSprintHeld?680.f:420.f;
#if !UE_BUILD_SHIPPING
        if (FParse::Param(FCommandLine::Get(),TEXT("HangarWalk"))) GetCharacterMovement()->MaxWalkSpeed=680;
#endif
    }
    PoseEquipment(Dt);
    Flash->SetIntensity(260*FMath::Max(0.f,1.f-(Clock-PulseTime)*12.f));
    const float Speed=GetVelocity().Size2D();
    if(GetCharacterMovement()->IsMovingOnGround() && Speed>40)
    {
        const int32 Previous=FMath::FloorToInt(StepPhase);
        StepPhase+=Dt*Speed/166.f;
        if(!Steps.IsEmpty() && Previous!=FMath::FloorToInt(StepPhase))
            UGameplayStatics::PlaySound2D(this,Steps[Previous%Steps.Num()],.32f);
    }
    if ((!Game() || !Game()->Docked()) && GetActorLocation().Z < -1600) TeleportTo(FVector(-2400,0,98),FRotator::ZeroRotator);
}

// Sample after CharacterMovement resolves the floor for this frame.
void ASurvivor::CalcCamera(float Dt,FMinimalViewInfo& OutResult)
{
    // Smooth only changes in ground height. Keep jumps, teleports and look input immediate.
    const double Z=GetActorLocation().Z;
    const bool Grounded=GetCharacterMovement()->IsMovingOnGround();
    const double Rise=Z-PreviousGroundZ;
    if(Grounded && WasGrounded && FMath::Abs(Rise)<55)
        CameraLagZ=FMath::Clamp((CameraLagZ-Rise)*FMath::Exp(-16.*Dt),-24.,24.);
    else if(FMath::Abs(Rise)<55) CameraLagZ*=FMath::Exp(-16.*Dt);
    else CameraLagZ=0;
    PreviousGroundZ=Z;
    WasGrounded=Grounded;
    const float Bob=(1-AimAlpha)*FMath::Sin(StepPhase*PI)*Stride*.55f;
    Eye->SetRelativeLocation(FVector(0,0,78+CameraLagZ+Bob));
    Super::CalcCamera(Dt,OutResult);
}

void AShipHUD::DrawHUD()
{
    Super::DrawHUD();
    auto* Mode=GetWorld()->GetAuthGameMode<AHimmelMode>();
    if (!Canvas || !Mode || !Mode->Run) return;
    const float W=Canvas->SizeX,H=Canvas->SizeY,S=FMath::Clamp(W/1400.f,.8f,1.65f);
    const FLinearColor Ink(.014f,.023f,.029f,.82f), Ivory(.94f,.89f,.72f), Gold(1,.57f,.14f);
    auto Label=[&](FString Text,float Y,FLinearColor Color,bool Center)
    {
        if(Text.IsEmpty()) return;
        float Width,Height;
        auto* Font=GEngine->GetMediumFont();
        GetTextSize(Text,Width,Height,Font,1);
        const float Scale=FMath::Min(S*1.15f,(W-80)/FMath::Max(1.f,Width));
        const float X=Center?(W-Width*Scale)*.5f:32*S;
        DrawRect(Ink,X-12*S,Y-7*S,Width*Scale+24*S,Height*Scale+14*S);
        DrawRect(Gold,X-12*S,Y-7*S,2*S,Height*Scale+14*S);
        DrawText(Text,Color,X,Y,Font,Scale);
    };
    Label(Mode->Run->Status(),30*S,Ivory,false);
    Label(Mode->Run->Prompt(),H*.76f,Gold,true);
    if(Mode->Run->Health<=0) Label(TEXT("CREW LOST    /    ENTER TO RETRY"),H*.5f,Ivory,true);
    else if (const auto* Player=Cast<ASurvivor>(GetOwningPawn()); !Player || Player->AimAlpha<.92f)
    {
        DrawRect(Ink,W*.5f-3,H*.5f-3,6,6);
        DrawRect(Ivory,W*.5f-1.5,H*.5f-1.5,3,3);
    }
}
