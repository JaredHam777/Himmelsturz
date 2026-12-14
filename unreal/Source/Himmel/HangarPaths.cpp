#include "ShipRun.h"
#include "Engine/World.h"
#include "CollisionShape.h"
#include "Kismet/GameplayStatics.h"

namespace
{
    constexpr double Cell = 200;
    FIntPoint Bucket(const FVector& P)
    {
        return {FMath::FloorToInt32(P.X/Cell),FMath::FloorToInt32(P.Y/Cell)};
    }
}

bool AShipRun::CanTraverse(const FVector& From,const FVector& To,bool SampleFloor) const
{
    FCollisionQueryParams Query(SCENE_QUERY_STAT(CrewClearance),false);
    Query.AddIgnoredActor(UGameplayStatics::GetPlayerPawn(this,0));
    const FVector Chest(0,0,94);
    if(GetWorld()->SweepTestByChannel(From+Chest,To+Chest,FQuat::Identity,ECC_Visibility,
        FCollisionShape::MakeCapsule(24,60),Query)) return false;
    if(!SampleFloor) return true;
    const int32 Count=FMath::Max(1,FMath::CeilToInt(FVector::Dist2D(From,To)/90.));
    for(int32 I=1;I<=Count;++I)
    {
        const FVector P=FMath::Lerp(From,To,double(I)/Count);
        FHitResult Hit;
        if(!GetWorld()->LineTraceSingleByChannel(Hit,P+FVector(0,0,34),P-FVector(0,0,40),ECC_Visibility,Query)
            || Hit.ImpactNormal.Z<.65) return false;
    }
    return true;
}

void AShipRun::BuildHangarPaths()
{
    const double Started=FPlatformTime::Seconds();
    // Refresh only the area affected by an interaction. Rebuilding all
    // three floors during a bridge crossing would stall the game thread.
    const bool Initial=FloorCells.IsEmpty();
    auto Changed=[&](const FVector& P)
    {
        if(Initial) return true;
        const double X=P.Y/100-45, Y=82-P.X/100;
        if(P.Z>350)
        {
            if(HangarStage==2) return (FMath::Abs(X-50)<4 && FMath::Abs(Y-111)<6) ||
                (FMath::Abs(X-87.5)<6 && FMath::Abs(Y-120)<4);
            if(HangarStage==3 || HangarStage==4) return Y>32 && Y<88 &&
                (FMath::Abs(X-62.5)<6 || FMath::Abs(X-112.5)<6);
            if(HangarStage==6 || HangarStage==7) return (FMath::Abs(X-150)<4 && FMath::Abs(Y-93)<6) ||
                (FMath::Abs(X-137.5)<6 && FMath::Abs(Y-120)<4);
        }
        return FMath::Abs(P.Z+800)<20 && X>-35 && X<18 && Y>81 && Y<95;
    };
    if(Initial)
    {
        Path.Reset();
        SpawnSites.Reset();
    }
    else
    {
        SpawnSites.RemoveAll([&](int32 Id){return Changed(Path[Id].Point);});
        for(auto It=FloorCells.CreateIterator();It;++It)
        {
            const int32 Id=It.Value();
            if(!Changed(Path[Id].Point)) continue;
            for(int32 Next:Path[Id].Neighbors) Path[Next].Neighbors.RemoveSingleSwap(Id);
            Path[Id].Neighbors.Reset();
            It.RemoveCurrent();
        }
    }
    RouteNext.Reset();
    RouteGoal=INDEX_NONE;
    for(FCrew& Enemy:Crew) Enemy.RepathAt=0;
    FCollisionQueryParams Query(SCENE_QUERY_STAT(BayFloor),false);
    Query.AddIgnoredActor(UGameplayStatics::GetPlayerPawn(this,0));
    auto Add=[&](FVector P,bool Spawn)
    {
        const int32 Id=Path.Add({P,{}});
        FloorCells.Add(Bucket(P),Id);
        if(Spawn) SpawnSites.Add(Id);
        return Id;
    };
    auto Link=[&](int32 A,int32 B)
    {
        Path[A].Neighbors.Add(B);
        Path[B].Neighbors.Add(A);
    };
    // Use the same ramp endpoints as the collision boxes. A shaft has only
    // one walkable surface between its two landings.
    for(int32 X=-88;X<200;X+=2)
    for(int32 Y=-10;Y<160;Y+=2)
    for(double Level:{-7.,0.,12.})
    {
        if((X<0 && Level!=0) || (X>=0 && Y>=132) || (Y<0 && Level!=12)) continue;
        FVector P=H(X+.5,Y+1.,Level);
        if(!Changed(P)) continue;
        bool Ramp=false;
        for(const FSlope& S:Slopes)
        {
            if(FMath::Abs(P.Y-S.Start.Y)>S.HalfWidth) continue;
            const double T=(P.X-S.Start.X)/(S.End.X-S.Start.X);
            if(T<0 || T>1) continue;
            if(P.Z==S.End.Z) { P.Z=-1e6; break; }
            if(P.Z==S.Start.Z) { P.Z=FMath::Lerp(S.Start.Z,S.End.Z,T); Ramp=true; }
        }
        if(P.Z<-2000) continue;
        FHitResult Hit;
        if(!GetWorld()->LineTraceSingleByChannel(Hit,P+FVector(0,0,18),P-FVector(0,0,18),ECC_Visibility,Query)
            || Hit.ImpactNormal.Z<.65) continue;
        P.Z=Hit.ImpactPoint.Z;
        if(GetWorld()->OverlapBlockingTestByChannel(P+FVector(0,0,94),FQuat::Identity,ECC_Visibility,
            FCollisionShape::MakeCapsule(26,60),Query)) continue;
        const int32 Id=Add(P,!Ramp && !(Level==12 && Y>=36 && Y<84 && X>=50 && X<150));
        const FIntPoint K=Bucket(P);
        for(FIntPoint D:{FIntPoint(1,0),FIntPoint(-1,-1),FIntPoint(0,-1),FIntPoint(1,-1),
                         FIntPoint(-1,0),FIntPoint(1,1),FIntPoint(0,1),FIntPoint(-1,1)})
            for(auto It=FloorCells.CreateConstKeyIterator(K+D);It;++It)
            {
                const FVector Q=Path[It.Value()].Point;
                if(FMath::Abs(Q.Z-P.Z)>145 || !CanTraverse(P,Q,false)) continue;
                Link(Id,It.Value());
            }
    }
    // Anchor each change of incline explicitly. A straight sweep between
    // grid centres can otherwise clip the top of a steep landing.
    if(Initial) for(const FSlope& S:Slopes)
    {
        for(const FVector P:{S.Start,S.End})
        {
            const int32 Id=Add(P,false);
            const FIntPoint K=Bucket(P);
            for(int32 I=-1;I<=1;++I)
            for(int32 J=-1;J<=1;++J)
                for(auto It=FloorCells.CreateConstKeyIterator(K+FIntPoint(I,J));It;++It)
                {
                    const FVector Q=Path[It.Value()].Point;
                    if(Id!=It.Value() && FVector::Dist(P,Q)<260 && CanTraverse(P,Q)) Link(Id,It.Value());
                }
        }
    }
    if(HangarStage>=17)
    {
        int32 Prev=NearestNode(H(-6,68));
        FVector Start=H(-6,68);
        for(FVector End:{H(-7,68),H(-20.75,68,8.08),H(-22,68,8.08),H(-22,72,8.08),H(-45,72,8.08),H(-45,43,8)})
        {
            const int32 Count=FMath::CeilToInt(FVector::Distance(Start,End)/Cell);
            for(int32 I=1;I<=Count;++I)
            {
                const int32 Next=Add(FMath::Lerp(Start,End,double(I)/Count),false);
                if(Prev!=INDEX_NONE) Link(Prev,Next);
                Prev=Next;
            }
            Start=End;
        }
    }
    UE_LOG(LogTemp,Display,TEXT("BAY GRID %d cells %.1f ms"),FloorCells.Num(),1000*(FPlatformTime::Seconds()-Started));
}

FVector AShipRun::PursuitTarget(FCrew& Enemy,const FVector& PlayerFeet,int32 Root)
{
    const FVector Start=Enemy.Feet;
    if(Clock<Enemy.RepathAt && FVector::Dist2D(Start,Enemy.SteeringGoal)>34)
        return Enemy.SteeringGoal;
    Enemy.RepathAt=Clock+.20f;
    if(FVector::Dist2D(Start,PlayerFeet)<4200 && CanTraverse(Start,PlayerFeet))
        return Enemy.SteeringGoal=PlayerFeet;
    FVector Best=Start;
    // Follow the shared shortest path, skipping as many corners as a body
    // can clear while remaining supported. Never jump to a different deck.
    int32 Node=Root;
    for(int32 Hop=0;Hop<12 && RouteNext.IsValidIndex(Node);++Hop)
    {
        const FVector P=Path[Node].Point;
        if(CanTraverse(Start,P)) Best=P;
        else if(Hop>1) break;
        if(RouteNext[Node]==Node) break;
        Node=RouteNext[Node];
    }
    return Enemy.SteeringGoal=Best;
}
