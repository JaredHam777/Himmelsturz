#include "ShipRun.h"

namespace HangarGear
{
const FLinearColor GearSteel(.17f, .22f, .26f);
const FLinearColor DarkGearSteel(.06f, .10f, .13f);
const FLinearColor GearBrass(.70f, .38f, .09f);
const FLinearColor Copper(.58f, .24f, .13f);
const FLinearColor Teal(.04f, .46f, .39f);
const FLinearColor Mint(.19f, .84f, .60f);
const FLinearColor Red(.75f, .08f, .05f);
const FName InstalledDriveTag(TEXT("HangarInstalledDrive"));

struct FGearPiece
{
    const TCHAR* Name;
    FVector Offset;
    FVector Size;
    FLinearColor Color;
    bool bSolid = false;
};

const FGearPiece DrivePieces[] =
{
    {TEXT("DriveCase"), {0, 0, 1.24}, {2.56, 3.26, 2.18}, Teal, true},
    {TEXT("DriveShoeNorth"), {0, -.99, .13}, {2.80, .48, .26}, Copper},
    {TEXT("DriveShoeSouth"), {0, .99, .13}, {2.80, .48, .26}, Copper},
    {TEXT("DriveEyeNorth"), {0, -.98, 2.38}, {.34, .48, .24}, GearBrass},
    {TEXT("DriveEyeSouth"), {0, .98, 2.38}, {.34, .48, .24}, GearBrass},
    {TEXT("DriveCollar"), {.58, 0, 1.85}, {1.63, 2.10, .29}, Copper},
    {TEXT("DriveCoupling"), {-1.38, 0, 1.38}, {.21, 1.47, .77}, DarkGearSteel},
    {TEXT("DriveGrille"), {1.30, 0, 1.16}, {.14, 2.42, .99}, DarkGearSteel}
};

const FGearPiece CartPieces[] =
{
    {TEXT("CartFrame"), {0, 0, .37}, {3.58, 4.05, .45}, DarkGearSteel, true},
    {TEXT("CartCradleNorth"), {0, -1.0, .79}, {3.42, .50, .42}, GearBrass, true},
    {TEXT("CartCradleSouth"), {0, 1.0, .79}, {3.42, .50, .42}, GearBrass, true},
    {TEXT("CartBogieNorth"), {0, -1.55, .21}, {2.82, .45, .40}, GearSteel},
    {TEXT("CartBogieSouth"), {0, 1.55, .21}, {2.82, .45, .40}, GearSteel}
};

constexpr double TransferY = 88;
constexpr double CartHomeX = 12;
constexpr double PickupX = -23;
constexpr double SeatX = -28;
constexpr double ParkX = -10;
constexpr double BeamRootX = -2;
constexpr double BeamHeight = 10.25;
}

void AShipRun::BuildEquipment()
{
    using namespace HangarGear;
    auto Track = [this](FName Name, const FVector& P, const FVector& S,
        const FLinearColor& Color, bool bSolid = false)
    {
        AActor* Actor = Block(P.X, P.Y, P.Z, S.X, S.Y, S.Z, Color, bSolid);
        Gear.Add(Name, Actor);
        return Actor;
    };

    const FVector DriveStart(CartHomeX, TransferY, 1);
    for (const FGearPiece& Piece : DrivePieces)
    {
        Track(FName(Piece.Name), DriveStart + Piece.Offset, Piece.Size, Piece.Color, Piece.bSolid)
            ->Tags.Add(InstalledDriveTag);
    }
    for (const FGearPiece& Piece : CartPieces)
    {
        Track(FName(Piece.Name), FVector(CartHomeX, TransferY, 0) + Piece.Offset,
            Piece.Size, Piece.Color, Piece.bSolid);
    }

    for (double Y : {86.44, 89.56})
    {
        Block(-5.5, Y, .045, 39.2, .18, .09, GearSteel, false);
        Block(PickupX, Y, .062, 2.4, .49, .05, GearBrass, false);
    }
    Block(-28, 88, 1.78, 3.52, 4.08, .44, GearSteel)->Tags.Add(InstalledDriveTag);
    for (double Y : {85.91, 90.09})
    {
        Block(-28, Y, 2.00, 2.84, .12, .08, Mint, false)->Tags.Add(InstalledDriveTag);
    }
    for (int32 Pair = 0; Pair < 2; ++Pair)
    {
        const double Y = TransferY + (Pair == 0 ? -1.95 : 1.95);
        Track(FName(TEXT("Clamp"), Pair + 1), {SeatX, Y, 2.20}, {2.94, .36, .48}, Copper)
            ->Tags.Add(InstalledDriveTag);
        Track(FName(TEXT("ClampOpen"), Pair + 1), {SeatX + 1.52, Y, 2.53}, {.25, .34, .16}, Red)
            ->Tags.Add(InstalledDriveTag);
        Track(FName(TEXT("ClampShut"), Pair + 1), {SeatX + 1.52, Y, 2.53}, {.25, .34, .16}, Mint)
            ->Tags.Add(InstalledDriveTag);
    }

    Block(-1.75, 91.5, 4.95, .84, .88, 9.90, DarkGearSteel);
    Block(-1.75, 89.75, 9.9, 1.35, 4.25, .57, GearSteel);
    Track(TEXT("HoistBeam"), {(BeamRootX + PickupX) * .5, TransferY, BeamHeight},
        {1, .73, .52}, GearSteel);
    Track(TEXT("HoistTrolley"), {PickupX, TransferY, 9.85}, {1.02, .93, .53}, GearBrass);
    Track(TEXT("HoistCable"), {PickupX, TransferY, 8.60}, {.086, .086, 1}, Copper);
    Track(TEXT("HoistHook"), {PickupX, TransferY, 7.50}, {.52, .56, .34}, GearBrass);
    Block(PickupX, 85.72, .04, .20, 1.2, .06, GearBrass, false);
    Block(SeatX, 85.72, .04, .20, 1.2, .06, Mint, false);
    Sign(PickupX, 84.90, 1.35, TEXT("PICKUP"), 36);
    Sign(SeatX, 84.90, 1.35, TEXT("SADDLE"), 36);

    auto Panel = [this](double X, double Y, const FString& Text, const FLinearColor& Stripe)
    {
        // Leave the interaction point open on the approach side of the console.
        Block(X, Y + .55, .52, .80, .80, 1.04, DarkGearSteel);
        Block(X, Y + .55, 1.10, 1.12, .92, .16, GearSteel);
        Block(X, Y + .04, .91, .77, .12, .19, Stripe, false);
        Sign(X, Y + .52, 1.64, Text, 28);
    };

    Panel(12, 79, TEXT("SEND DRIVE WEST"), GearBrass);
    Panel(PickupX, 96, TEXT("DRIVE HOIST"), GearBrass);
    Panel(-7, 78, TEXT("RUN CHECKOUT"), Mint);

    for (int32 Mooring = 0; Mooring < 2; ++Mooring)
    {
        const double X = Mooring == 0 ? -59 : -32;
        const double Y = Mooring == 0 ? 54 : 111;
        Block(X, Y, .29, 1.72, 1.32, .58, DarkGearSteel);
        Track(FName(TEXT("MooringPin"), Mooring + 1), {X, Y, .85}, {.34, .36, 1.32}, Copper);
        Track(FName(TEXT("MooringLamp"), Mooring + 1), {X, Y - .69, .36}, {.32, .10, .19}, Mint);
    }

    auto GangwaySegment = [&](const TCHAR* Name, const FVector& Start, const FVector& End, double Extension=.18)
    {
        // Align the cube's local X axis to the slope, keeping a continuous walk surface.
        const FVector Delta = H(End.X, End.Y, End.Z) - H(Start.X, Start.Y, Start.Z);
        const double Length = Delta.Size() / 100;
        const FVector Center = (Start + End) * .5;
        AActor* Deck = Track(FName(Name), Center - FVector(0, 0, .12),
            {2.40, Length + Extension, .24}, DarkGearSteel, true);
        Deck->SetActorRotation(Delta.Rotation());

        for (int32 Side : {-1, 1})
        {
            const bool bAlongPlanX = FMath::Abs(End.X - Start.X) > FMath::Abs(End.Y - Start.Y);
            const FVector Cross = bAlongPlanX ? FVector(0, Side * 1.15, 0) : FVector(Side * 1.15, 0, 0);
            // The landing jog needs a clear turn at each end.
            const FVector RailCenter = Center + Cross + FVector(0, 0, .41);
            AActor* Rail = Track(FName(Name, Side == -1 ? 1 : 2), RailCenter,
                {.13, Length - (bAlongPlanX ? 2.55 : 4.95), .82}, GearSteel, true);
            Rail->SetActorRotation(Delta.Rotation());
        }
    };
    GangwaySegment(TEXT("BoardingRamp"), {-7, 68, .03}, {-20.75, 68, 8.08});
    GangwaySegment(TEXT("BoardingJog"), {-22, 66.8, 8.08}, {-22, 73.2, 8.08}, 0);
    // Finish on exposed ship deck at the east passage, before the interior doors.
    GangwaySegment(TEXT("BoardingCollar"), {-23.2, 72, 8.08}, {-39.09, 72, 8.08}, 0);
    Track(TEXT("BoardingLock"), {-7.19, 68, .61}, {.31, 2.23, 1.22}, GearBrass, true);
    Track(TEXT("BoardingLamp"), {-6.90, 68, .09}, {.28, 2.11, .09}, Mint);
    Sign(-6.5, 66.2, 1.45, TEXT("BOARDING STAIR"), 35);
    Sign(-35, 70.0, 9.45, TEXT("HANGAR RETURN"), 35);
}

void AShipRun::AnimateEquipment(float Alpha)
{
    using namespace HangarGear;
    const double Progress = FMath::Clamp(static_cast<double>(Alpha), 0.0, 1.0);
    auto StageProgress = [this, Progress](int32 Stage)
    {
        if (HangarStage == Stage)
        {
            return Progress;
        }
        return HangarStage > Stage ? 1.0 : 0.0;
    };
    auto ActorFor = [this](FName Name) { return Gear.FindRef(Name).Get(); };
    auto Move = [&](FName Name, const FVector& P)
    {
        if (AActor* Actor = ActorFor(Name))
        {
            Actor->SetActorLocation(H(P.X, P.Y, P.Z));
        }
    };

    const double CartAtPickup = FMath::Clamp(static_cast<double>(CartProgress), 0.0, 1.0);
    const double CartX = FMath::Lerp(CartHomeX, PickupX, CartAtPickup * (1.0 - StageProgress(9)));
    for (const FGearPiece& Piece : CartPieces)
    {
        Move(FName(Piece.Name), FVector(CartX, TransferY, 0) + Piece.Offset);
    }

    if (HangarStage == 18)
    {
        // The lead attaches the installed drive and all other bay geometry to
        // their respective launch transforms after this final stow.
        for (const TCHAR* Section : {TEXT("BoardingRamp"), TEXT("BoardingJog"), TEXT("BoardingCollar")})
        {
            for (int32 PartNumber = 0; PartNumber < 3; ++PartNumber)
            {
                if (AActor* PartActor = ActorFor(FName(Section, PartNumber)))
                {
                    PartActor->SetActorEnableCollision(false);
                    PartActor->SetActorHiddenInGame(true);
                }
            }
        }
    }
    else
    {
        const double DriveX = FMath::Lerp(FMath::Lerp(CartHomeX, PickupX, CartAtPickup), SeatX, StageProgress(10));
        const double Lift = StageProgress(8);
        const double Hoisting = FMath::Clamp((Lift - .28) / .72, 0.0, 1.0);
        const double DriveZ = 1.0 + 2.5 * Hoisting - 1.2 * StageProgress(11) - .3 * StageProgress(12);
        for (const FGearPiece& Piece : DrivePieces)
        {
            Move(FName(Piece.Name), FVector(DriveX, TransferY, DriveZ) + Piece.Offset);
        }

        const double ParkProgress = StageProgress(14);
        const double TrolleyX = FMath::Lerp(FMath::Lerp(PickupX, SeatX, StageProgress(10)), ParkX, ParkProgress);
        const double Latching = FMath::Clamp(Lift / .28, 0.0, 1.0);
        const double HookZ = FMath::Lerp(FMath::Lerp(7.45, DriveZ + 2.52, Latching), 9.12, ParkProgress);
        Move(TEXT("HoistTrolley"), {TrolleyX, TransferY, 9.85});
        Move(TEXT("HoistHook"), {TrolleyX, TransferY, HookZ});
        Move(TEXT("HoistCable"), {TrolleyX, TransferY, (9.72 + HookZ) * .5});
        if (AActor* Cable = ActorFor(TEXT("HoistCable")))
        {
            FVector Scale = Cable->GetActorScale3D();
            Scale.Z = 9.72 - HookZ;
            Cable->SetActorScale3D(Scale);
        }
        const double BeamTip = TrolleyX - 1;
        Move(TEXT("HoistBeam"), {(BeamRootX + BeamTip) * .5, TransferY, BeamHeight});
        if (AActor* Beam = ActorFor(TEXT("HoistBeam")))
        {
            FVector Scale = Beam->GetActorScale3D();
            Scale.Y = BeamRootX - BeamTip;
            Beam->SetActorScale3D(Scale);
        }

        const double Clamping = StageProgress(13);
        for (int32 Pair = 0; Pair < 2; ++Pair)
        {
            const double Side = Pair == 0 ? -1.0 : 1.0;
            Move(FName(TEXT("Clamp"), Pair + 1),
                {SeatX, TransferY + Side * (1.95 - .36 * Clamping), 2.20});
            if (AActor* Lamp = ActorFor(FName(TEXT("ClampOpen"), Pair + 1)))
            {
                Lamp->SetActorHiddenInGame(Clamping >= 1);
            }
            if (AActor* Lamp = ActorFor(FName(TEXT("ClampShut"), Pair + 1)))
            {
                Lamp->SetActorHiddenInGame(Clamping < 1);
            }
        }
    }

    const double Released = StageProgress(16);
    Move(TEXT("BoardingLock"), {-7.19, 68, .61 - 1.30 * Released});
    if (AActor* Lamp = ActorFor(TEXT("BoardingLamp")))
    {
        Lamp->SetActorHiddenInGame(Released < 1 || HangarStage == 18);
    }
    for (int32 Mooring = 0; Mooring < 2; ++Mooring)
    {
        const double X = Mooring == 0 ? -59 : -32;
        const double Y = Mooring == 0 ? 54 : 111;
        Move(FName(TEXT("MooringPin"), Mooring + 1), {X, Y, .85 - .70 * Released});
        if (AActor* Lamp = ActorFor(FName(TEXT("MooringLamp"), Mooring + 1)))
        {
            Lamp->SetActorHiddenInGame(Released < 1);
        }
    }
}
