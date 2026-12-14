#include "ShipRun.h"
#include "Components/PointLightComponent.h"
#include "Engine/PointLight.h"
#include "Engine/World.h"
#include "Math/RotationMatrix.h"

void AShipRun::BuildHangarLayout()
{
    Slopes.Reset();
    const FLinearColor Rock(0.095f, 0.12f, 0.16f);
    const FLinearColor Steel(0.18f, 0.25f, 0.30f);
    const FLinearColor Deck(0.23f, 0.31f, 0.36f);
    const FLinearColor Service(0.16f, 0.22f, 0.24f);
    const FLinearColor Rail(0.48f, 0.56f, 0.56f);
    const FLinearColor Ice(0.26f, 0.68f, 0.84f);
    const FLinearColor Gold(0.88f, 0.51f, 0.15f);
    const FLinearColor Lilac(0.59f, 0.46f, 0.86f);
    struct FRect { double X0, Y0, X1, Y1; };
    struct FStair { double X, Y0, Y1, Z0, Z1; const TCHAR* Name; };
    constexpr double HalfWidth = 2.5;
    const FStair Stairs[] = {
        {10, 5, 29, 0, 12, TEXT("W / RECEIVING")},
        {17, 5, 23, -7, 0, TEXT("W / SERVICE")},
        {190, 5, 29, 0, 12, TEXT("E / EAST STAIR")},
        {183, 5, 23, -7, 0, TEXT("E / SERVICE")},
        {10, 98, 116, 0, 12, TEXT("S / LOCKER GALLERY")},
        {33, 90, 108, -7, 0, TEXT("S / DRAIN STAIR")},
        {190, 90, 114, 0, 12, TEXT("L / TEST GALLERY")},
        {183, 90, 108, -7, 0, TEXT("L / LIFT PIT")},
        {140, 53, 71, -7, 0, TEXT("H / MAINTENANCE")}
    };

    auto Floor = [&](const FRect Bounds, double Z, FLinearColor Color)
    {
        TArray<FRect> Pieces{Bounds};
        for (const FStair& Stair : Stairs)
        {
            if (Stair.Z1 != Z)
                continue;
            TArray<FRect> Next;
            for (const FRect& Piece : Pieces)
            {
                const double X0 = FMath::Max(Piece.X0, Stair.X - HalfWidth);
                const double Y0 = FMath::Max(Piece.Y0, Stair.Y0);
                const double X1 = FMath::Min(Piece.X1, Stair.X + HalfWidth);
                const double Y1 = FMath::Min(Piece.Y1, Stair.Y1);
                if (X0 >= X1 || Y0 >= Y1)
                {
                    Next.Add(Piece);
                    continue;
                }
                if (Piece.X0 < X0)
                    Next.Add({Piece.X0, Piece.Y0, X0, Piece.Y1});
                if (X1 < Piece.X1)
                    Next.Add({X1, Piece.Y0, Piece.X1, Piece.Y1});
                if (Piece.Y0 < Y0)
                    Next.Add({X0, Piece.Y0, X1, Y0});
                if (Y1 < Piece.Y1)
                    Next.Add({X0, Y1, X1, Piece.Y1});
            }
            Pieces = MoveTemp(Next);
        }
        for (const FRect& Piece : Pieces)
            Block((Piece.X0 + Piece.X1) / 2, (Piece.Y0 + Piece.Y1) / 2, Z - 0.3,
                Piece.X1 - Piece.X0, Piece.Y1 - Piece.Y0, 0.6, Color);
    };
    // Openings are ordered pairs of center and width along the wall.
    auto Wall = [&](bool bAlongX, double Fixed, double Start, double End, double Z, double Height,
        FLinearColor Color, const TArray<FVector2D>& Openings, double Thickness = 0.55, double OpeningHeight = 3.5)
    {
        auto WallPiece = [&](double A, double B, double Bottom, double SegmentHeight)
        {
            if (A >= B || SegmentHeight <= 0)
                return;
            const double Mid = (A + B) / 2;
            Block(bAlongX ? Mid : Fixed, bAlongX ? Fixed : Mid, Bottom + SegmentHeight / 2,
                bAlongX ? B - A : Thickness, bAlongX ? Thickness : B - A, SegmentHeight, Color);
        };
        double Cursor = Start;
        for (const FVector2D& Opening : Openings)
        {
            const double Left = Opening.X - Opening.Y / 2;
            const double Right = Opening.X + Opening.Y / 2;
            WallPiece(Cursor, Left, Z, Height);
            WallPiece(Left, Right, Z + OpeningHeight, Height - OpeningHeight);
            Cursor = Right;
        }
        WallPiece(Cursor, End, Z, Height);
    };

    Floor({-90, 0, 0, 160}, 0, Deck);
    Floor({0, 0, 200, 120}, 0, Deck);
    Floor({0, 0, 200, 120}, -7, Service);
    Floor({0, 0, 200, 36}, 12, Deck);
    Floor({0, 36, 50, 84}, 12, Deck);
    Floor({150, 36, 200, 84}, 12, Deck);
    Floor({0, 84, 200, 132}, 12, Deck);
    Floor({12, -10, 85, 0}, 12, Deck);

    // The bay facade starts above the flight envelope.
    Block(-45, 80, 54, 90, 160, 4, Rock);
    Block(-45, -1, 58, 90, 5, 6, Rock);
    Block(-92.5, 80, 26, 5, 160, 52, Rock);
    Block(-45, 162.5, 26, 90, 5, 52, Rock);
    Block(2, 140, 26, 4, 40, 52, Rock);
    Block(1,60,39.5,2,120,25,Rock);
    Block(100, 61, 27, 200, 142, 4, Rock);
    Block(202.5, 66, 10, 5, 132, 35, Rock);
    // End within the slab so the wall cap cannot compete with the gallery floor.
    Wall(true, 0, 0, 200, -7, 18.7, Rock, {});
    Wall(true, 0, 0, 200, 12, 13, Rock, {{25, 6}, {65, 6}});
    Wall(true, 120, 0, 200, -7, 18.7, Rock, {});
    Wall(true, 132, 0, 200, 11.7, 15.3, Rock, {});
    Wall(false, 0, 0, 120, -7, 6.7, Rock, {});
    Wall(false, 0, 0, 120, 0, 11.7, Steel, {{24, 6}, {64, 6}, {87, 11}, {98.5, 5}, {104, 6}}, 0.55, 4.2);
    Wall(false, 0, 0, 132, 11.7, 15.3, Rock, {});
    Block(0,98.5,2.1,.18,5,4.2,Ice)->SetActorHiddenInGame(true);
    Block(0, 98.5, 0.38, 0.55, 5, 0.76, Steel);

    for (const double Z : {0.0, -7.0})
    {
        const double Height = Z == 0 ? 11.7 : 6.7;
        for (const double X : {50.0, 100.0, 150.0})
        {
            Wall(false, X, 0, 36, Z, Height, Steel, {{12, 6}});
            Wall(false, X, 84, 120, Z, Height, Steel, {{102, 6}});
        }
        Wall(false, 50, 36, 84, Z, Height, Steel, {{60, 6}});
        Wall(false, 150, 36, 84, Z, Height, Steel, {{60, 6}});
        Wall(true, 36, 0, 200, Z, Height, Steel, {{25, 6}, {75, 6}, {125, 6}, {175, 6}});
        Wall(true, 84, Z == 0 ? 19 : 0, 200, Z, Height, Steel, {{25, 6}, {75, 6}, {125, 6}, {175, 6}});
    }
    // The transfer rail passes through the machine shop's southeast recess.
    Wall(true, 96, 0, 19, 0, 11.7, Steel, {{5.5, 6.5}});
    Block(5.5, 96, 0.38, 6.5, 0.55, 0.76, Steel);
    Block(5.5,96,1.75,6.5,.2,3.5,Ice)->SetActorHiddenInGame(true);
    Block(5.5,96,3.45,6.5,.24,.12,Gold,false);
    Wall(false, 19, 84, 96, 0, 11.7, Steel, {});
    for (const double X : {50.0, 100.0, 150.0})
        Wall(false, X, 0, 36, 12, 4.8, Steel, {{25, 6}});
    for (const double Y : {36.0, 84.0})
    {
        Wall(true, Y, 0, 50, 12, 4.8, Steel, {{25, 6}});
        Wall(true, Y, 150, 200, 12, 4.8, Steel, {{175, 6}});
        for (const auto& Ends : {FVector2D(50,59.5),FVector2D(65.5,109.5),FVector2D(115.5,150)})
        {
            const double X=(Ends.X+Ends.Y)*.5;
            Block(X,Y,12.8,Ends.Y-Ends.X,.22,1.6,Rail)->SetActorHiddenInGame(true);
            for(double Height:{12.1,12.65,13.12}) Block(X,Y,Height,Ends.Y-Ends.X,.12,.12,Gold,false);
            for(double Post=Ends.X;Post<Ends.Y;Post+=3.5) Block(Post,Y,12.56,.14,.14,1.12,Rail,false);
        }
    }
    Wall(false, 50, 36, 84, 12, 1.55, Rail, {}, 0.32);
    Wall(false, 150, 36, 84, 12, 1.55, Rail, {}, 0.32);
    Wall(true, -10, 12, 85, 12, 1.45, Rail, {}, 0.30);
    Wall(false, 12, -10, 0, 12, 1.45, Rail, {}, 0.30);
    Wall(false, 85, -10, 0, 12, 1.45, Rail, {}, 0.30);

    Wall(false, 50, 84, 120, 12, 13, Steel, {{111, 6}});
    Wall(false, 75, 84, 120, 12, 13, Steel, {{93, 6}, {111, 6}});
    Wall(false, 100, 84, 120, 12, 13, Steel, {});
    Wall(false, 125, 84, 120, 12, 13, Steel, {{93, 6}, {111, 6}});
    Wall(false, 150, 84, 120, 12, 13, Steel, {{93, 6}});
    Wall(true, 102, 50, 150, 12, 13, Steel, {{62.5, 6}, {87.5, 6}, {112.5, 6}, {137.5, 6}});
    Wall(true, 120, 0, 200, 12, 13, Steel, {{25, 6}, {87.5, 6}, {137.5, 6}, {175, 6}});
    StaffDoors[0] = Block(50, 111, 13.75, 0.55, 6.04, 3.50, Gold);
    StaffDoors[1] = Block(87.5, 120, 13.75, 6.04, 0.55, 3.50, Gold);
    StaffDoors[2] = Block(150, 93, 13.75, 0.55, 6.04, 3.50, Lilac);
    StaffDoors[3] = Block(137.5, 120, 13.75, 6.04, 0.55, 3.50, Lilac);

    for (const FStair& Stair : Stairs)
    {
        const FVector Start = H(Stair.X, Stair.Y0, Stair.Z0);
        const FVector End = H(Stair.X, Stair.Y1, Stair.Z1);
        Slopes.Add({Start,End,HalfWidth*100});
        const FRotator Rotation = FRotationMatrix::MakeFromXZ(End - Start, FVector::UpVector).Rotator();
        constexpr double Thickness = 0.38;
        if (AActor* Ramp = Block(Stair.X, (Stair.Y0 + Stair.Y1) / 2, (Stair.Z0 + Stair.Z1) / 2,
            2 * HalfWidth, FVector::Distance(Start, End) / 100, Thickness, Deck))
        {
            const FVector Normal = Rotation.RotateVector(FVector::UpVector);
            Ramp->SetActorLocationAndRotation((Start + End) / 2 - Normal * (Thickness * 50), Rotation);
        }
        for (const double Side : {-1.0, 1.0})
            Wall(false, Stair.X + Side * (HalfWidth + 0.2), Stair.Y0, Stair.Y1,
                Stair.Z0, Stair.Z1 - Stair.Z0 + 1.55, Steel, {}, 0.4);
        Wall(true, Stair.Y0, Stair.X - HalfWidth, Stair.X + HalfWidth, Stair.Z1, 1.55, Rail, {}, 0.32);
        // Keep the vertical closure behind the crest and below the landing slab.
        Wall(true, Stair.Y1 + .2, Stair.X - HalfWidth, Stair.X + HalfWidth, Stair.Z0, Stair.Z1 - Stair.Z0 - .3, Steel, {}, 0.4);
        Sign(Stair.X, Stair.Y0 - 0.6, Stair.Z0 + 2.6, Stair.Name, 63);
        Sign(Stair.X, Stair.Y1 + 0.6, Stair.Z1 + 2.6, Stair.Name, 63);
    }
    for (const double Z : {-7.0, 0.0, 12.0})
    {
        Block(180, 110, Z + 0.02, 2.8, 2.8, 0.04, Ice, false);
        Sign(180, 110, Z + 2.5, TEXT("L / CARGO LIFT"), 60);
    }

    Block(-10, 95, .015, .32, 38, .03, Ice, false);
    Block(-7, 76, .015, 6, .32, .03, Ice, false);
    Block(-4, 67, .015, .32, 18, .03, Ice, false);
    Block(-7, 58, .015, 6, .32, .03, Ice, false);
    Block(-10, 41, .015, .32, 34, .03, Ice, false);
    Block(-3, 24, 0.015, 14, 0.32, 0.03, Ice, false);
    Block(42, 12, 0.015, 56, 0.32, 0.03, Ice, false);
    Block(100, 126, 12.015, 194, 0.30, 0.03, Ice, false);
    Block(25, 60, 12.015, 0.30, 47, 0.03, Ice, false);
    Block(175, 60, 12.015, 0.30, 47, 0.03, Ice, false);

    auto Lamp = [&](double X, double Y, double Z, float Range, float Intensity, FLinearColor Color)
    {
        FActorSpawnParameters Parameters;
        Parameters.Owner = this;
        if (APointLight* Light = GetWorld()->SpawnActor<APointLight>(H(X, Y, Z), FRotator::ZeroRotator, Parameters))
        {
            BayActors.Add(Light);
            UPointLightComponent* Component = Light->PointLightComponent;
            Component->SetMobility(EComponentMobility::Movable);
            Component->SetCastShadows(false);
            Component->SetLightColor(Color);
            Component->SetAttenuationRadius(Range);
            Component->SetIntensity(Intensity*3);
        }
    };
    for(double X:{62.5,87.5,112.5})
        for(double Y:{30.,60.,84.})
            Lamp(X,Y,20,3700,18500,FLinearColor(.85f,.78f,.64f));
    Lamp(-23,91,6,2300,3600,Gold);
    Lamp(10,89,5,1300,1800,Ice);
    const TCHAR* Names[][11] = {
        {TEXT("WEST STAIR"), TEXT("CABLE ROOM"), TEXT("SWITCHGEAR"), TEXT("EAST STAIR"), TEXT("PUMP ROOM"),
         TEXT("SERVICE TRENCH"), TEXT("EXHAUST ROOM"), TEXT("DRAIN STAIR"), TEXT("STORES"), TEXT("BALANCER"), TEXT("LIFT PIT")},
        {TEXT("RECEIVING"), TEXT("AIRLOCK"), TEXT("DISPATCH"), TEXT("EAST STAIR"), TEXT("MACHINE SHOP"),
         TEXT("ASSEMBLY COURT"), TEXT("ENGINE SHOP"), TEXT("WEST STAIR"), TEXT("PARTS STORE"), TEXT("CALIBRATION"), TEXT("TEST CELL")},
        {TEXT("WEST STAIR"), TEXT("DOCK OVERLOOK"), TEXT("BRIDGE BOOTH"), TEXT("EAST STAIR"), TEXT("WEST RIM"),
         nullptr, TEXT("EAST RIM"), TEXT("LOCKER GALLERY"), nullptr, nullptr, TEXT("TEST GALLERY")}
    };
    const FVector2D Centers[] = {
        {25, 18}, {75, 18}, {125, 18}, {175, 18}, {25, 60}, {100, 60}, {175, 60},
        {25, 105}, {75, 108}, {125, 108}, {175, 105}
    };
    for (int32 Level = 0; Level < 3; ++Level)
    {
        const double Z = Level == 0 ? -7 : Level == 1 ? 0 : 12;
        for (int32 Index = 0; Index < UE_ARRAY_COUNT(Centers); ++Index)
        {
            if (const TCHAR* Name = Names[Level][Index])
            {
                const FVector2D Center = Centers[Index];
                Sign(Center.X, Center.Y, Z + 2.5, Name, 104);
                Lamp(Center.X, Center.Y, Z + 5.7, 3550, 9500, FLinearColor(0.72f, 0.86f, 1.0f));
            }
        }
    }
    const TCHAR* AnnexNames[] = {
        TEXT("RIGGING LOCK"), TEXT("HARNESS ROOM"), TEXT("TEST LOCK"), TEXT("INSTRUMENT LAB"),
        TEXT("LOAD RECORDS"), TEXT("CABLE LOFT"), TEXT("CALIBRATION ROOM"), TEXT("TEST ARCHIVE")
    };
    for (int32 Index = 0; Index < UE_ARRAY_COUNT(AnnexNames); ++Index)
    {
        const double X = 62.5 + (Index % 4) * 25;
        const double Y = Index < 4 ? 93 : 111;
        Sign(X, Y - 2.5, 14.8, AnnexNames[Index], 66);
        Lamp(X, Y, 17.2, 1200, 3500, Index % 4 < 2 ? FLinearColor(1.0f, 0.76f, 0.51f) : FLinearColor(0.77f, 0.81f, 1.0f));
    }
    Sign(48, -5, 14.7, TEXT("MOORING TERRACE"), 80);
    Sign(100, 126, 14.7, TEXT("REAR BYPASS"), 80);

    Sign(-7, 29, 2.6, TEXT("RECEIVING / W"), 72);
    for (const double Y : {24.0, 62.0, 100.0, 138.0})
    {
        Lamp(-7, Y, 6, 4500, 12500, FLinearColor(1.0f, 0.81f, 0.58f));
        Lamp(-74, Y, 21, 6500, 42000, FLinearColor(0.59f, 0.76f, 1.0f));
    }
}
