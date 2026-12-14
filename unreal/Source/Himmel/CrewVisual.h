#pragma once

#include "CoreMinimal.h"

class AActor;
class UMaterialInterface;
class USceneComponent;
struct FCrewModel;

class FCrewVisual
{
public:
    void Create(AActor& Owner, int32 Variant, UMaterialInterface* Cloth, UMaterialInterface* EyeMaterial);
    void Animate(float Time, float Stride, float Windup, float Recovery, float SinceHit);
    void BeginFall(bool bCritical);
    void Fall(float Progress);

private:
    const FCrewModel* Model = nullptr;
    TArray<TWeakObjectPtr<USceneComponent>> Joints;
    TWeakObjectPtr<USceneComponent> Eyes;
    TArray<FTransform> FallOrigin;
    bool bCriticalFall = false;
};
