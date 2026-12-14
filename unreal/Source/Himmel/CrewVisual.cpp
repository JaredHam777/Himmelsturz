#include "CrewVisual.h"

#include "Components/SceneComponent.h"
#include "GameFramework/Actor.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "ProceduralMeshComponent.h"
#include "Serialization/MemoryReader.h"

namespace
{
    constexpr int32 LoopClips = 4;
    constexpr int32 FallClips = 2;
    constexpr float SamplesPerSecond = 24;
    constexpr float FlinchDuration = .24f;

    enum class ECrewClip : uint8 { Idle, Walk, Load, Reach, Fall, CriticalFall, Flinch };

    struct FCrewSection
    {
        int32 Parent = INDEX_NONE;
        bool bEyes = false;
        TArray<FVector> Vertices;
        TArray<int32> Triangles;
        TArray<FVector> Normals;
        TArray<FVector2D> UV;
        TArray<FLinearColor> Colors;
    };
}

struct FCrewModel
{
    TArray<FCrewSection> Sections;
    TArray<FTransform> Poses;
    int32 LoopFrames = 0;
    int32 FallFrames = 0;
    int32 FlinchFrames = 0;
    float HeightScale = 1;

    FTransform Sample(ECrewClip Clip, float Time, int32 Joint) const
    {
        const int32 Index = static_cast<int32>(Clip);
        int32 Offset;
        int32 Count;
        if (Index < LoopClips)
        {
            Offset = Index * LoopFrames;
            Count = LoopFrames;
        }
        else if (Index < LoopClips + FallClips)
        {
            Offset = LoopClips * LoopFrames + (Index - LoopClips) * FallFrames;
            Count = FallFrames;
        }
        else
        {
            Offset = LoopClips * LoopFrames + FallClips * FallFrames;
            Count = FlinchFrames;
        }
        const bool bLoop = Index < LoopClips;
        const float Frame = bLoop ? FMath::Fmod(Time * SamplesPerSecond, float(Count))
            : FMath::Clamp(Time, 0.f, 1.f) * (Count - 1);
        const int32 Before = FMath::FloorToInt(Frame);
        const int32 After = bLoop ? (Before + 1) % Count : FMath::Min(Before + 1, Count - 1);
        const int32 PoseSize = Sections.Num() + 1;
        FTransform Result;
        Result.Blend(Poses[(Offset + Before) * PoseSize + Joint], Poses[(Offset + After) * PoseSize + Joint], Frame - Before);
        return Result;
    }
};

namespace
{
    TUniquePtr<FCrewModel> ReadCrew(int32 Variant)
    {
        const FString Filename = FPaths::ProjectContentDir() / TEXT("CrewSource") /
            FString::Printf(TEXT("Crew%d.bin"), Variant);
        TArray<uint8> Bytes;
        if (!FFileHelper::LoadFileToArray(Bytes, *Filename) || Bytes.Num() < 24)
            return nullptr;
        FMemoryReader File(Bytes, true);
        uint32 Magic = 0;
        int32 Count = 0;
        TUniquePtr<FCrewModel> Model = MakeUnique<FCrewModel>();
        File << Magic << Count << Model->LoopFrames << Model->FallFrames << Model->FlinchFrames << Model->HeightScale;
        if (Magic != 0x31575243 || Count < 1 || Count > 32 ||
            Model->LoopFrames < 2 || Model->LoopFrames > 1024 ||
            Model->FallFrames < 2 || Model->FallFrames > 1024 ||
            Model->FlinchFrames < 2 || Model->FlinchFrames > 1024 ||
            !FMath::IsFinite(Model->HeightScale) || Model->HeightScale <= 0)
            return nullptr;

        Model->Sections.SetNum(Count);
        for (int32 Index = 0; Index < Count; ++Index)
        {
            FCrewSection& Section = Model->Sections[Index];
            int32 VertexCount = 0;
            int32 IndexCount = 0;
            uint32 Type = 0;
            File << Section.Parent << Type << VertexCount << IndexCount;
            if (File.IsError() || Section.Parent < INDEX_NONE || Section.Parent >= Index || Type > 1 ||
                VertexCount < 1 || VertexCount > 65536 || IndexCount < 3 || IndexCount % 3 != 0 ||
                File.TotalSize() - File.Tell() < int64(VertexCount) * 44 + int64(IndexCount) * 4)
                return nullptr;
            Section.bEyes = Type == 1;
            Section.Vertices.Reserve(VertexCount);
            Section.Normals.Reserve(VertexCount);
            Section.UV.Reserve(VertexCount);
            Section.Colors.Reserve(VertexCount);
            for (int32 Vertex = 0; Vertex < VertexCount; ++Vertex)
            {
                float X, Y, Z, NX, NY, NZ, U, V, R, G, B;
                File << X << Y << Z << NX << NY << NZ << U << V << R << G << B;
                Section.Vertices.Emplace(X, Y, Z);
                Section.Normals.Emplace(NX, NY, NZ);
                Section.UV.Emplace(U, V);
                Section.Colors.Emplace(R, G, B, 1);
            }
            Section.Triangles.SetNumUninitialized(IndexCount);
            for (int32& Vertex : Section.Triangles)
            {
                File << Vertex;
                if (Vertex < 0 || Vertex >= VertexCount)
                    return nullptr;
            }
        }

        const int32 PoseCount = (Count + 1) *
            (LoopClips * Model->LoopFrames + FallClips * Model->FallFrames + Model->FlinchFrames);
        if (File.TotalSize() - File.Tell() != int64(PoseCount) * 28)
            return nullptr;
        Model->Poses.Reserve(PoseCount);
        for (int32 Pose = 0; Pose < PoseCount; ++Pose)
        {
            float X, Y, Z, QX, QY, QZ, QW;
            File << X << Y << Z << QX << QY << QZ << QW;
            Model->Poses.Emplace(FQuat(QX, QY, QZ, QW).GetNormalized(), FVector(X, Y, Z));
        }
        return File.IsError() ? nullptr : MoveTemp(Model);
    }
}

void FCrewVisual::Create(AActor& Owner, int32 Variant, UMaterialInterface* Cloth, UMaterialInterface* EyeMaterial)
{
    static TUniquePtr<FCrewModel> Models[3];
    static bool Attempted[3] = {};
    Variant %= UE_ARRAY_COUNT(Models);
    if (!Attempted[Variant])
    {
        Attempted[Variant] = true;
        Models[Variant] = ReadCrew(Variant);
        if (!Models[Variant])
            UE_LOG(LogTemp, Error, TEXT("Unable to load baked crew variant %d from Content/CrewSource"), Variant);
    }
    Model = Models[Variant].Get();
    if (!Model)
        return;

    Owner.GetRootComponent()->SetRelativeScale3D(FVector(1, 1, Model->HeightScale));
    USceneComponent* Rig = NewObject<USceneComponent>(&Owner, TEXT("CrewRig"));
    Rig->SetupAttachment(Owner.GetRootComponent());
    Rig->SetMobility(EComponentMobility::Movable);
    Owner.AddInstanceComponent(Rig);
    Rig->RegisterComponent();
    Joints.Add(Rig);
    for (const FCrewSection& Section : Model->Sections)
    {
        UProceduralMeshComponent* Mesh = NewObject<UProceduralMeshComponent>(&Owner);
        Mesh->SetupAttachment(Joints[Section.Parent + 1].Get());
        Mesh->SetMobility(EComponentMobility::Movable);
        Mesh->SetCollisionEnabled(ECollisionEnabled::NoCollision);
        Mesh->SetGenerateOverlapEvents(false);
        Mesh->SetCastShadow(!Section.bEyes);
        Owner.AddInstanceComponent(Mesh);
        Mesh->CreateMeshSection_LinearColor(0, Section.Vertices, Section.Triangles, Section.Normals,
            Section.UV, Section.Colors, TArray<FProcMeshTangent>(), false, false);
        Mesh->SetMaterial(0, Section.bEyes ? EyeMaterial : Cloth);
        Mesh->RegisterComponent();
        Joints.Add(Mesh);
        if (Section.bEyes)
            Eyes = Mesh;
    }
}

void FCrewVisual::Animate(float Time, float Stride, float Windup, float Recovery, float SinceHit)
{
    if (!Model)
        return;
    const float Reach = FMath::Max(Recovery, FMath::SmoothStep(.46f, 1.f, Windup));
    const float Load = FMath::SmoothStep(0.f, .46f, Windup);
    for (int32 Index = 0; Index < Joints.Num(); ++Index)
    {
        USceneComponent* Joint = Joints[Index].Get();
        if (!Joint)
            continue;
        FTransform Pose = Model->Sample(ECrewClip::Idle, Time, Index);
        if (Stride > 0)
            Pose.BlendWith(Model->Sample(ECrewClip::Walk, Time, Index), Stride);
        if (Load > 0)
            Pose.BlendWith(Model->Sample(ECrewClip::Load, Time, Index), Load);
        if (Reach > 0)
            Pose.BlendWith(Model->Sample(ECrewClip::Reach, Time, Index), Reach);
        if (SinceHit < FlinchDuration)
        {
            const FQuat Recoil = Model->Sample(ECrewClip::Flinch, SinceHit / FlinchDuration, Index).GetRotation();
            Pose.SetRotation((Recoil * Pose.GetRotation()).GetNormalized());
        }
        Joint->SetRelativeTransform(Pose);
    }
}

void FCrewVisual::BeginFall(bool bCritical)
{
    bCriticalFall = bCritical;
    FallOrigin.Reset(Joints.Num());
    for (const TWeakObjectPtr<USceneComponent>& Joint : Joints)
        FallOrigin.Add(Joint.IsValid() ? Joint->GetRelativeTransform() : FTransform::Identity);
}

void FCrewVisual::Fall(float Progress)
{
    if (!Model)
        return;
    const ECrewClip Clip = bCriticalFall ? ECrewClip::CriticalFall : ECrewClip::Fall;
    const float Blend = FMath::SmoothStep(0.f, .22f, Progress);
    for (int32 Index = 0; Index < Joints.Num(); ++Index)
    {
        if (USceneComponent* Joint = Joints[Index].Get())
        {
            FTransform Pose;
            Pose.Blend(FallOrigin[Index], Model->Sample(Clip, Progress, Index), Blend);
            Joint->SetRelativeTransform(Pose);
        }
    }
    if (USceneComponent* EyeMesh = Eyes.Get())
        EyeMesh->SetVisibility(Progress < (bCriticalFall ? .08f : .24f));
}
