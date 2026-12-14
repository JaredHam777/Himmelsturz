using UnrealBuildTool;
public class HimmelTarget : TargetRules
{
    public HimmelTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.Latest;
        IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
        ExtraModuleNames.Add("Himmel");
    }
}
